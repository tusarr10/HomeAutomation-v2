package syncer

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
	"sync"
	"time"

	"smarthome-edge/internal/config"
	"smarthome-edge/internal/db"
	"smarthome-edge/internal/queue"
	"smarthome-edge/internal/solar"
	"smarthome-edge/internal/state"
	"smarthome-edge/internal/tuya"
)

type CentralSyncer struct {
	mu               sync.RWMutex
	cfg              *config.Config
	sm               *state.StateManager
	spool            *queue.EventSpool
	cachePath        string
	configPath       string
	httpClient       *http.Client
	isCentralAlive   bool
	lastPingEpoch    int64
	tuyaClient       *tuya.Client
	solarmanClient   *solar.SolarmanClient
	goodweClient     *solar.GoodWeClient
	solarPollMu      sync.Mutex
	solarFailCounts  map[string]int
	database         *db.DB
	breakerFailCount int
}

func (s *CentralSyncer) SetDB(d *db.DB) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.database = d
}

func (s *CentralSyncer) SetConfigPath(path string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.configPath = path
}

func NewCentralSyncer(cfg *config.Config, sm *state.StateManager, spool *queue.EventSpool, cachePath string) *CentralSyncer {
	var tc *tuya.Client
	if cfg.Breaker.DirectIP != "" && cfg.Breaker.DeviceID != "" && cfg.Breaker.LocalKey != "" {
		tc = tuya.NewClient(cfg.Breaker.DirectIP, cfg.Breaker.DeviceID, cfg.Breaker.LocalKey)
		log.Printf("[Central Syncer] Initialized Native Tuya v3.5 Direct Socket Client for %s (%s)", cfg.Breaker.DirectIP, cfg.Breaker.DeviceID)
	}

	var smc *solar.SolarmanClient
	if cfg.Solar.Solarman.Enabled && cfg.Solar.Solarman.IP != "" {
		smc = solar.NewSolarmanClient(
			cfg.Solar.Solarman.IP,
			cfg.Solar.Solarman.Port,
			cfg.Solar.Solarman.Serial,
			cfg.Solar.Solarman.Slave,
			cfg.Solar.Solarman.HTTPUser,
			cfg.Solar.Solarman.HTTPPass,
		)
		log.Printf("[Central Syncer] Initialized Solarman V5 Client for Sofar (%s:%d, SN %d)", cfg.Solar.Solarman.IP, cfg.Solar.Solarman.Port, cfg.Solar.Solarman.Serial)
	}

	var gwc *solar.GoodWeClient
	if cfg.Solar.GoodWe.Enabled && cfg.Solar.GoodWe.IP != "" {
		gwc = solar.NewGoodWeClient(cfg.Solar.GoodWe.IP, cfg.Solar.GoodWe.Port, cfg.Solar.GoodWe.Unit)
		log.Printf("[Central Syncer] Initialized GoodWe Modbus TCP Client (%s:%d, Unit %d)", cfg.Solar.GoodWe.IP, cfg.Solar.GoodWe.Port, cfg.Solar.GoodWe.Unit)
	}

	return &CentralSyncer{
		cfg:       cfg,
		sm:        sm,
		spool:     spool,
		cachePath: cachePath,
		httpClient: &http.Client{
			Timeout: time.Duration(cfg.Central.TimeoutMS) * time.Millisecond,
			Transport: &http.Transport{
				MaxIdleConns:        10,
				MaxIdleConnsPerHost: 4,
				IdleConnTimeout:     30 * time.Second,
			},
		},
		tuyaClient:      tc,
		solarmanClient:  smc,
		goodweClient:    gwc,
		solarFailCounts: map[string]int{"solarman_sofar": 0, "goodwe_solargo": 0},
	}
}

func (s *CentralSyncer) Start() {
	if s.cfg.Central.Enabled {
		go s.healthCheckLoop()
		go func() {
			time.Sleep(2 * time.Second)
			if s.IsCentralOnline() {
				s.PullCentralConfig()
			}
		}()
	}
	if s.cfg.Breaker.Enabled {
		go s.breakerPollLoop()
	}
	if s.cfg.Solar.Enabled {
		go s.solarPollLoop()
	}
}

func (s *CentralSyncer) IsCentralOnline() bool {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.isCentralAlive
}

func (s *CentralSyncer) healthCheckLoop() {
	interval := time.Duration(s.cfg.Central.SyncIntervalSeconds) * time.Second
	if interval < 2*time.Second {
		interval = 5 * time.Second
	}

	ticker := time.NewTicker(interval)
	s.checkHealth()

	tick := 0
	for range ticker.C {
		tick++
		s.checkHealth()
		if s.IsCentralOnline() && tick%3 == 0 {
			s.pushLiveStateSnapshot()
		}
		if s.IsCentralOnline() && tick%12 == 0 {
			_, _, _, _ = s.SyncUsersWithCentral()
		}
	}
}

func (s *CentralSyncer) checkHealth() {
	endpoint := fmt.Sprintf("%s/api/nodes", s.cfg.Central.URL)
	resp, err := s.httpClient.Get(endpoint)

	s.mu.Lock()
	defer s.mu.Unlock()

	s.lastPingEpoch = time.Now().Unix()
	wasAlive := s.isCentralAlive

	if err == nil && resp.StatusCode == http.StatusOK {
		_ = resp.Body.Close()
		s.isCentralAlive = true
		if !wasAlive {
			log.Printf("[Central Syncer] Central Server (%s) is ONLINE. Telemetry streaming active.", s.cfg.Central.URL)
			go s.onCentralReconnected()
		}
	} else {
		if resp != nil {
			_ = resp.Body.Close()
		}
		s.isCentralAlive = false
		if wasAlive {
			log.Printf("[Central Syncer] Central Server (%s) went OFFLINE. Operating in standalone edge mode.", s.cfg.Central.URL)
		}
	}
}

// onCentralReconnected coordinates two-way synchronization when Central Server comes online
func (s *CentralSyncer) onCentralReconnected() {
	log.Printf("[Central Syncer] Central Server reconnected. Starting two-way reconciliation...")
	s.flushOfflineSpool()
	s.pushLiveStateSnapshot()
	s.PullCentralConfig()
}

// PullCentralConfig bootstraps master device definitions, homes, rooms and automations from Central Server
func (s *CentralSyncer) PullCentralConfig() {
	if !s.cfg.Central.Enabled || !s.IsCentralOnline() {
		return
	}

	log.Printf("[Central Syncer] Pulling master device & room configurations from Central Server (%s)...", s.cfg.Central.URL)

	// 1. Fetch nodes: GET /api/nodes (fallback to /api/v1/nodes)
	nodesURL := fmt.Sprintf("%s/api/nodes", s.cfg.Central.URL)
	resp, err := s.httpClient.Get(nodesURL)
	if err != nil || resp.StatusCode != http.StatusOK {
		if resp != nil {
			_ = resp.Body.Close()
		}
		nodesURL = fmt.Sprintf("%s/api/v1/nodes", s.cfg.Central.URL)
		resp, err = s.httpClient.Get(nodesURL)
	}

	if err == nil && resp.StatusCode == http.StatusOK {
		bodyBytes, _ := io.ReadAll(resp.Body)
		_ = resp.Body.Close()

		var bodyObj struct {
			Nodes []map[string]interface{} `json:"nodes"`
		}
		if json.Unmarshal(bodyBytes, &bodyObj) == nil && len(bodyObj.Nodes) > 0 {
			s.sm.MergeCentralNodes(bodyObj.Nodes)
			log.Printf("[Central Syncer] Merged %d node configurations from Central Server (/api/nodes).", len(bodyObj.Nodes))
		} else {
			var directNodes []map[string]interface{}
			if json.Unmarshal(bodyBytes, &directNodes) == nil && len(directNodes) > 0 {
				s.sm.MergeCentralNodes(directNodes)
				log.Printf("[Central Syncer] Merged %d node configurations from Central Server (/api/v1/nodes).", len(directNodes))
			}
		}
	}

	// 2. Fetch homes: GET /api/v1/homes
	homesURL := fmt.Sprintf("%s/api/v1/homes", s.cfg.Central.URL)
	var fetchedHomes []state.Home
	var fetchedRooms []state.Room

	if resp, err := s.httpClient.Get(homesURL); err == nil && resp.StatusCode == http.StatusOK {
		var rawHomes []struct {
			ID      string `json:"id"`
			Name    string `json:"name"`
			Address string `json:"address"`
		}
		if err := json.NewDecoder(resp.Body).Decode(&rawHomes); err == nil {
			for _, h := range rawHomes {
				homeID := h.ID
				if homeID == "" {
					homeID = "home-primary"
				}
				fetchedHomes = append(fetchedHomes, state.Home{
					ID:      homeID,
					Name:    h.Name,
					Address: h.Address,
				})

				// Fetch rooms for this home: GET /api/v1/homes/:homeId/rooms
				roomsURL := fmt.Sprintf("%s/api/v1/homes/%s/rooms", s.cfg.Central.URL, homeID)
				if rResp, rErr := s.httpClient.Get(roomsURL); rErr == nil && rResp.StatusCode == http.StatusOK {
					var rawRooms []struct {
						ID   string `json:"id"`
						Name string `json:"name"`
						Icon string `json:"icon"`
					}
					if err := json.NewDecoder(rResp.Body).Decode(&rawRooms); err == nil {
						for _, rm := range rawRooms {
							fetchedRooms = append(fetchedRooms, state.Room{
								ID:     rm.ID,
								HomeID: homeID,
								Name:   rm.Name,
								Icon:   rm.Icon,
							})
						}
					}
					_ = rResp.Body.Close()
				}
			}
			s.sm.SetHomesAndRooms(fetchedHomes, fetchedRooms)
		}
		_ = resp.Body.Close()
	}

	// 3. Fetch automations: GET /api/v1/automations
	autoURL := fmt.Sprintf("%s/api/v1/automations", s.cfg.Central.URL)
	if resp, err := s.httpClient.Get(autoURL); err == nil && resp.StatusCode == http.StatusOK {
		var autos []state.AutomationRule
		if err := json.NewDecoder(resp.Body).Decode(&autos); err == nil && len(autos) > 0 {
			s.sm.SetAutomations(autos)
			log.Printf("[Central Syncer] Synchronized %d automation rules from Central Server.", len(autos))
		}
		_ = resp.Body.Close()
	}

	// 4. Fetch energy settings: GET /api/v1/analytics/energy/summary
	energyURL := fmt.Sprintf("%s/api/v1/analytics/energy/summary", s.cfg.Central.URL)
	if resp, err := s.httpClient.Get(energyURL); err == nil && resp.StatusCode == http.StatusOK {
		var energyRes struct {
			Success bool `json:"success"`
			Summary struct {
				Settings map[string]interface{} `json:"settings"`
			} `json:"summary"`
		}
		if err := json.NewDecoder(resp.Body).Decode(&energyRes); err == nil && energyRes.Success && len(energyRes.Summary.Settings) > 0 {
			s.mu.RLock()
			dbRef := s.database
			s.mu.RUnlock()
			if dbRef != nil {
				_, _ = dbRef.UpdateEnergySettings(energyRes.Summary.Settings)
				log.Printf("[Central Syncer] Synchronized electricity tariff settings from Central Server.")
			}
		}
		_ = resp.Body.Close()
	}

	// 4. Persist updated configuration snapshot to local disk cache
	if s.cachePath != "" {
		if err := s.sm.SaveConfigCache(s.cachePath); err == nil {
			log.Printf("[Central Syncer] Successfully saved configuration cache to %s", s.cachePath)
		} else {
			log.Printf("[Central Syncer] Warning: Failed to save config cache: %v", err)
		}
	}

	// 5. Bidirectional LWW User & RBAC sync with Central Server
	if pushed, deleted, pulled, syncErr := s.SyncUsersWithCentral(); syncErr != nil {
		log.Printf("[Central Syncer] User RBAC sync skipped/failed: %v", syncErr)
	} else if pushed > 0 || deleted > 0 || pulled > 0 {
		log.Printf("[Central Syncer] User RBAC sync complete (central_upserted=%d, central_deleted=%d, local_pulled=%d)", pushed, deleted, pulled)
	}
}

// SyncUsersWithCentral performs bidirectional Last-Write-Wins user, role, scope, and password-hash sync
// against Central Server (/api/v1/system/sync-users).
func (s *CentralSyncer) SyncUsersWithCentral(deletes ...string) (int, int, int, error) {
	if !s.cfg.Central.Enabled || s.cfg.Central.URL == "" {
		return 0, 0, 0, fmt.Errorf("central sync disabled")
	}
	if !s.IsCentralOnline() {
		return 0, 0, 0, fmt.Errorf("central server offline")
	}

	s.mu.RLock()
	dbRef := s.database
	s.mu.RUnlock()
	if dbRef == nil {
		return 0, 0, 0, fmt.Errorf("database not attached")
	}

	localUsers, err := dbRef.ExportUsersForSync()
	if err != nil {
		return 0, 0, 0, err
	}
	usernames := make([]string, 0, len(localUsers))
	for _, u := range localUsers {
		usernames = append(usernames, u.Username)
	}
	since := dbRef.GetSystemSetting("last_user_sync_at")

	payloadBytes, err := json.Marshal(map[string]interface{}{
		"source":    "relay_edge_broker",
		"users":     localUsers,
		"deletes":   deletes,
		"since":     since,
		"usernames": usernames,
	})
	if err != nil {
		return 0, 0, 0, err
	}

	endpoint := fmt.Sprintf("%s/api/v1/system/sync-users", strings.TrimRight(s.cfg.Central.URL, "/"))
	req, err := http.NewRequest(http.MethodPost, endpoint, bytes.NewReader(payloadBytes))
	if err != nil {
		return 0, 0, 0, err
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return 0, 0, 0, err
	}
	defer resp.Body.Close()

	bodyBytes, err := io.ReadAll(io.LimitReader(resp.Body, 2*1024*1024))
	if err != nil {
		return 0, 0, 0, err
	}
	if resp.StatusCode != http.StatusOK {
		return 0, 0, 0, fmt.Errorf("central sync-users HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(bodyBytes)))
	}

	var parsed struct {
		Success    bool                `json:"success"`
		ServerTime string              `json:"server_time"`
		Upserted   int                 `json:"upserted"`
		Deleted    int                 `json:"deleted"`
		Users      []db.SyncUserRecord `json:"users"`
		Error      string              `json:"error"`
	}
	if err := json.Unmarshal(bodyBytes, &parsed); err != nil {
		return 0, 0, 0, err
	}
	if !parsed.Success {
		return 0, 0, 0, fmt.Errorf("central sync-users failed: %s", parsed.Error)
	}

	pulledLocal, _, upErr := dbRef.UpsertSyncedUsers(parsed.Users, nil)
	if upErr != nil {
		return parsed.Upserted, parsed.Deleted, 0, upErr
	}
	if parsed.ServerTime != "" {
		_ = dbRef.SetSystemSetting("last_user_sync_at", parsed.ServerTime)
	}
	return parsed.Upserted, parsed.Deleted, pulledLocal, nil
}

// flushOfflineSpool replays any offline spooled events to Central Server
func (s *CentralSyncer) flushOfflineSpool() {
	if s.spool == nil || !s.cfg.Central.Enabled || !s.IsCentralOnline() {
		return
	}

	events, err := s.spool.ReadRecent(100)
	if err != nil || len(events) == 0 {
		return
	}

	log.Printf("[Central Syncer] Replaying %d offline events to Central Server...", len(events))
	endpoint := fmt.Sprintf("%s/api/v1/system/sync-events", s.cfg.Central.URL)
	payload, err := json.Marshal(map[string]interface{}{
		"source": "relay_edge_broker",
		"events": events,
	})
	if err == nil {
		req, _ := http.NewRequest("POST", endpoint, bytes.NewReader(payload))
		req.Header.Set("Content-Type", "application/json")
		if resp, err := s.httpClient.Do(req); err == nil && resp != nil {
			_ = resp.Body.Close()
		}
	}
}

// pushLiveStateSnapshot sends the current in-memory status of all nodes and breaker to Central Server
func (s *CentralSyncer) pushLiveStateSnapshot() {
	if !s.cfg.Central.Enabled || !s.IsCentralOnline() {
		return
	}

	smNodes := s.sm.GetAllNodes()
	nodesList := make([]interface{}, 0, len(smNodes))
	for _, n := range smNodes {
		nodesList = append(nodesList, map[string]interface{}{
			"nodeId":    n.NodeID,
			"node_id":   n.NodeID,
			"name":      n.NodeName,
			"ip":        n.IP,
			"isOnline":  n.IsOnline,
			"is_online": n.IsOnline,
			"channels":  n.Channels,
		})
	}

	breaker := s.sm.GetBreaker()
	solarSnap := s.sm.GetSolar(false)

	snapshot := map[string]interface{}{
		"eventType": "edge_snapshot",
		"timestamp": time.Now().Format("2006-01-02 15:04:05"),
		"nodes":     nodesList,
		"breaker":   breaker,
		"solar":     solarSnap,
	}

	payload, err := json.Marshal(snapshot)
	if err == nil {
		endpoint := fmt.Sprintf("%s/api/telemetry", s.cfg.Central.URL)
		req, _ := http.NewRequest("POST", endpoint, bytes.NewReader(payload))
		req.Header.Set("Content-Type", "application/json")
		if resp, err := s.httpClient.Do(req); err == nil && resp != nil {
			_ = resp.Body.Close()
		}
	}
}

// ForwardTelemetry proxies raw node telemetry to the Central Server if online
func (s *CentralSyncer) ForwardTelemetry(raw []byte) {
	if !s.cfg.Central.Enabled || !s.IsCentralOnline() {
		return
	}

	endpoint := fmt.Sprintf("%s/api/telemetry", s.cfg.Central.URL)
	req, err := http.NewRequest("POST", endpoint, bytes.NewReader(raw))
	if err != nil {
		return
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("User-Agent", "SmartHome-Edge-Broker/1.0.0")

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusOK {
		var responseData struct {
			Status   string           `json:"status"`
			Commands []*state.Command `json:"commands"`
		}
		if err := json.NewDecoder(resp.Body).Decode(&responseData); err == nil {
			if len(responseData.Commands) > 0 {
				var targetNodeID struct {
					NodeID string `json:"nodeId"`
				}
				_ = json.Unmarshal(raw, &targetNodeID)
				if targetNodeID.NodeID != "" {
					for _, cmd := range responseData.Commands {
						s.sm.QueueCommand(targetNodeID.NodeID, cmd)
					}
				}
			}
		}
	}
}

// ForwardRelayCommand notifies Central Server when a relay command is triggered on the edge
func (s *CentralSyncer) ForwardRelayCommand(nodeID string, channelID int, action string, targetState bool) {
	if !s.cfg.Central.Enabled || !s.IsCentralOnline() {
		return
	}
	go func() {
		endpoint := fmt.Sprintf("%s/api/v1/relays/%s/%d/command", s.cfg.Central.URL, nodeID, channelID)
		payload, _ := json.Marshal(map[string]interface{}{
			"action": action,
			"state":  targetState,
			"source": "edge_broker",
		})
		req, err := http.NewRequest("POST", endpoint, bytes.NewReader(payload))
		if err == nil {
			req.Header.Set("Content-Type", "application/json")
			resp, postErr := s.httpClient.Do(req)
			if postErr == nil && resp != nil {
				_ = resp.Body.Close()
			}
		}
	}()
}

// ForwardBreakerAction notifies Central Server when a circuit breaker switch event occurs
func (s *CentralSyncer) ForwardBreakerAction(action string, state bool) {
	if !s.cfg.Central.Enabled || !s.IsCentralOnline() {
		return
	}
	go func() {
		endpoint := fmt.Sprintf("%s/api/v1/breaker/toggle", s.cfg.Central.URL)
		payload, _ := json.Marshal(map[string]interface{}{
			"action": action,
			"state":  state,
			"source": "edge_broker",
		})
		req, err := http.NewRequest("POST", endpoint, bytes.NewReader(payload))
		if err == nil {
			req.Header.Set("Content-Type", "application/json")
			resp, postErr := s.httpClient.Do(req)
			if postErr == nil && resp != nil {
				_ = resp.Body.Close()
			}
		}
	}()
}

// Breaker Poller
func (s *CentralSyncer) breakerPollLoop() {
	interval := time.Duration(s.cfg.Breaker.PollIntervalSeconds) * time.Second
	if interval < 1*time.Second {
		interval = 3 * time.Second
	}

	ticker := time.NewTicker(interval)
	s.pollBreaker()

	for range ticker.C {
		s.pollBreaker()
	}
}

func (s *CentralSyncer) pollBreaker() {
	// PRIMARY: Direct native Go TCP socket connection (Tuya protocol v3.5)
	s.mu.RLock()
	tc := s.tuyaClient
	s.mu.RUnlock()

	if tc != nil {
		data, err := tc.QueryStatus()
		if err == nil {
			s.mu.Lock()
			s.breakerFailCount = 0
			s.mu.Unlock()
			s.sm.UpdateBreaker(data)
			return
		}
		// Direct query failed; log and fall through to fallback options
		// log.Printf("[Central Syncer] Direct Tuya socket poll: %v (trying fallback)", err)
	}

	// SECONDARY FALLBACK: Central Server API (:9100)
	var rawData []byte
	if s.cfg.Central.Enabled && s.IsCentralOnline() && s.cfg.Central.URL != "" {
		endpoint := fmt.Sprintf("%s/api/v1/breaker/status", strings.TrimRight(s.cfg.Central.URL, "/"))
		resp, err := s.httpClient.Get(endpoint)
		if err == nil && resp.StatusCode == http.StatusOK {
			body, readErr := io.ReadAll(resp.Body)
			_ = resp.Body.Close()
			if readErr == nil && len(body) > 0 {
				rawData = body
			}
		} else if resp != nil {
			_ = resp.Body.Close()
		}
	}

	if rawData == nil {
		s.mu.Lock()
		s.breakerFailCount++
		fails := s.breakerFailCount
		s.mu.Unlock()

		// After 2 consecutive unreachable polls (~6s), mark breaker offline so fault/power-loss alerts fire.
		if fails >= 2 {
			cur := s.sm.GetBreaker()
			if cur.Reading.Online {
				cur.Reading.Online = false
				cur.Reading.Source = "unreachable"
				cur.Reading.Timestamp = time.Now().Format("2006-01-02 15:04:05")
				s.sm.UpdateBreaker(cur)
			}
		}
		return
	}

	var bd state.BreakerData
	if err := json.Unmarshal(rawData, &bd); err != nil {
		return
	}

	if bd.Config.DeviceID == "" {
		bd.Config.DeviceID = s.cfg.Breaker.NodeID
	}
	if bd.Config.DeviceName == "" {
		bd.Config.DeviceName = "Wi-Fi Smart Circuit Breaker"
	}
	if bd.Config.IPAddress == "" {
		bd.Config.IPAddress = s.cfg.Breaker.DirectIP
	}

	if bd.Reading.Online {
		s.mu.Lock()
		s.breakerFailCount = 0
		s.mu.Unlock()
	}
	s.sm.UpdateBreaker(bd)
}

func (s *CentralSyncer) SetBreakerDP(dp string, val interface{}) error {
	// PRIMARY: Direct native Go TCP socket connection
	s.mu.RLock()
	tc := s.tuyaClient
	s.mu.RUnlock()

	var directErr error
	if tc != nil {
		err := tc.SetDP(dp, val)
		if err == nil {
			cur := s.sm.GetBreaker()
			if cur.Reading.DPS == nil {
				cur.Reading.DPS = make(map[string]interface{})
			}
			cur.Reading.DPS[dp] = val
			applyDecodedDP(&cur, dp, val)
			s.sm.UpdateBreaker(cur)
			return nil
		}
		directErr = err
		log.Printf("[Central Syncer] Direct Tuya SetDP(%s) error: %v", dp, err)
	}

	// SECONDARY FALLBACK: Central Server HTTP API (:9100)
	if !s.cfg.Central.Enabled || !s.IsCentralOnline() || s.cfg.Central.URL == "" {
		if directErr != nil {
			return fmt.Errorf("direct Tuya SetDP(%s) failed: %w", dp, directErr)
		}
		return fmt.Errorf("direct Tuya client not initialized and Central fallback unavailable")
	}

	endpoint := fmt.Sprintf("%s/api/v1/breaker/control", strings.TrimRight(s.cfg.Central.URL, "/"))
	payload := map[string]interface{}{
		"dp":    dp,
		"value": val,
	}

	b, _ := json.Marshal(payload)
	resp, err := s.httpClient.Post(endpoint, "application/json", bytes.NewReader(b))
	if err != nil {
		return fmt.Errorf("failed to control breaker via direct socket (%v) or Central API: %w", directErr, err)
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 200 && resp.StatusCode < 300 {
		cur := s.sm.GetBreaker()
		if cur.Reading.DPS == nil {
			cur.Reading.DPS = make(map[string]interface{})
		}
		cur.Reading.DPS[dp] = val
		applyDecodedDP(&cur, dp, val)
		s.sm.UpdateBreaker(cur)
		return nil
	}

	return fmt.Errorf("central breaker fallback returned status %d", resp.StatusCode)
}

func applyDecodedDP(cur *state.BreakerData, dp string, val interface{}) {
	switch dp {
	case "108":
		if bVal, ok := val.(bool); ok {
			cur.Reading.Decoded.SwitchState = bVal
		}
	case "40":
		if bVal, ok := val.(bool); ok {
			cur.Reading.Decoded.ChildLock = bVal
		}
	case "38":
		if sVal, ok := val.(string); ok {
			cur.Reading.Decoded.PowerOnBehavior = sVal
		}
	case "107":
		if fVal, ok := toFloat(val); ok {
			cur.Reading.Decoded.LeakageCurrentMA = fVal
		}
	case "115":
		if fVal, ok := toFloat(val); ok {
			cur.Reading.Decoded.PowerFactor = float64(int(fVal+0.5)) / 100.0
		}
	case "120":
		if fVal, ok := toFloat(val); ok {
			cur.Reading.Decoded.OvercurrentLimitA = fVal
		}
	case "121":
		if fVal, ok := toFloat(val); ok {
			cur.Reading.Decoded.OvervoltageThreshold = fVal
		}
	case "126":
		if fVal, ok := toFloat(val); ok {
			noticeRaw := int64(fVal)
			cur.Reading.Decoded.NoticeDisplayRaw = noticeRaw
			cur.Reading.Decoded.OutagePowerNotice = (noticeRaw & 1) != 0
		}
	case "132":
		if fVal, ok := toFloat(val); ok {
			cur.Reading.Decoded.LeakageRecoveryDelayS = fVal
		}
	case "127":
		if bVal, ok := val.(bool); ok {
			cur.Reading.Decoded.LeakageMasterEnabled = bVal
		}
	case "129":
		if fVal, ok := toFloat(val); ok {
			cur.Reading.Decoded.OcProtectionDelayS = fVal
			cur.Reading.Decoded.LeakageDelayS = fVal
		}
	case "130":
		if fVal, ok := toFloat(val); ok {
			cur.Reading.Decoded.OcRecoveryDelayS = fVal
		}
	case "131":
		if fVal, ok := toFloat(val); ok {
			cur.Reading.Decoded.OcCount = fVal
		}
	case "119":
		if bVal, ok := val.(bool); ok {
			cur.Reading.Decoded.AutoRecloseEnabled = bVal
		}
	case "118":
		if fVal, ok := toFloat(val); ok {
			cur.Reading.Decoded.AutoRecloseDelayS = fVal
		}
	case "133":
		if fVal, ok := toFloat(val); ok {
			cur.Reading.Decoded.LeakageCount = fVal
			cur.Reading.Decoded.AutoRecloseAttempts = fVal
		}
	}
}

func (s *CentralSyncer) SetBreakerToggle(targetState bool) error {
	return s.SetBreakerDP("108", targetState)
}

func (s *CentralSyncer) SetBreakerSwitch(state bool) error {
	return s.SetBreakerToggle(state)
}

func (s *CentralSyncer) RefreshBreaker() error {
	s.pollBreaker()
	return nil
}

func (s *CentralSyncer) TestBreakerSocket(payload map[string]interface{}) (map[string]interface{}, error) {
	testIP := s.cfg.Breaker.DirectIP
	testID := s.cfg.Breaker.DeviceID
	testKey := s.cfg.Breaker.LocalKey

	if ip, ok := payload["ip"].(string); ok && ip != "" {
		testIP = ip
	}
	if id, ok := payload["device_id"].(string); ok && id != "" {
		testID = id
	} else if id, ok := payload["id"].(string); ok && id != "" {
		testID = id
	}
	if key, ok := payload["local_key"].(string); ok && key != "" {
		testKey = key
	}

	if testIP == "" || testID == "" || testKey == "" {
		return map[string]interface{}{
			"online": false,
			"error":  "Missing IP, Device ID, or Local Key for Tuya direct socket test",
		}, nil
	}

	testClient := tuya.NewClient(testIP, testID, testKey)
	defer testClient.Close()

	res, err := testClient.TestConnection()
	if err != nil {
		return map[string]interface{}{
			"online": false,
			"error":  err.Error(),
		}, nil
	}
	return res, nil
}

func (s *CentralSyncer) SaveBreakerConfig(payload map[string]interface{}) (map[string]interface{}, error) {
	s.mu.Lock()
	if ip, ok := payload["ip"].(string); ok && ip != "" {
		s.cfg.Breaker.DirectIP = ip
	}
	if id, ok := payload["device_id"].(string); ok && id != "" {
		s.cfg.Breaker.DeviceID = id
	} else if id, ok := payload["id"].(string); ok && id != "" {
		s.cfg.Breaker.DeviceID = id
	}
	if key, ok := payload["local_key"].(string); ok && key != "" {
		s.cfg.Breaker.LocalKey = key
	}

	if s.tuyaClient != nil {
		s.tuyaClient.UpdateConfig(s.cfg.Breaker.DirectIP, s.cfg.Breaker.DeviceID, s.cfg.Breaker.LocalKey)
	} else if s.cfg.Breaker.DirectIP != "" && s.cfg.Breaker.DeviceID != "" && s.cfg.Breaker.LocalKey != "" {
		s.tuyaClient = tuya.NewClient(s.cfg.Breaker.DirectIP, s.cfg.Breaker.DeviceID, s.cfg.Breaker.LocalKey)
	}
	s.mu.Unlock()

	go s.pollBreaker()

	return map[string]interface{}{
		"success": true,
		"message": "Direct Tuya breaker config updated successfully",
	}, nil
}

func toFloat(v interface{}) (float64, bool) {
	switch val := v.(type) {
	case float64:
		return val, true
	case int:
		return float64(val), true
	case int32:
		return float64(val), true
	case int64:
		return float64(val), true
	}
	return 0, false
}
