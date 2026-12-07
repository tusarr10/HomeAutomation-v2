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
	"smarthome-edge/internal/state"
	"smarthome-edge/internal/tuya"
)

type CentralSyncer struct {
	mu               sync.RWMutex
	cfg              *config.Config
	sm               *state.StateManager
	spool            *queue.EventSpool
	cachePath        string
	httpClient       *http.Client
	isCentralAlive   bool
	lastPingEpoch    int64
	activePortalURL  string
	tuyaClient       *tuya.Client
	database         *db.DB
	breakerFailCount int
}

func (s *CentralSyncer) SetDB(d *db.DB) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.database = d
}

func NewCentralSyncer(cfg *config.Config, sm *state.StateManager, spool *queue.EventSpool, cachePath string) *CentralSyncer {
	portalURL := cfg.Breaker.PortalURL
	if portalURL == "" {
		portalURL = "http://192.168.1.10:8085"
	}

	var tc *tuya.Client
	if cfg.Breaker.DirectIP != "" && cfg.Breaker.DeviceID != "" && cfg.Breaker.LocalKey != "" {
		tc = tuya.NewClient(cfg.Breaker.DirectIP, cfg.Breaker.DeviceID, cfg.Breaker.LocalKey)
		log.Printf("[Central Syncer] Initialized Native Tuya v3.5 Direct Socket Client for %s (%s)", cfg.Breaker.DirectIP, cfg.Breaker.DeviceID)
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
		activePortalURL: portalURL,
		tuyaClient:      tc,
	}
}

func (s *CentralSyncer) getActivePortalURL() string {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.activePortalURL
}

func (s *CentralSyncer) setActivePortalURL(url string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.activePortalURL = url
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

	snapshot := map[string]interface{}{
		"eventType": "edge_snapshot",
		"timestamp": time.Now().Format("2006-01-02 15:04:05"),
		"nodes":     nodesList,
		"breaker":   breaker,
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

	// SECONDARY FALLBACK: HTTP Portal / Central Server
	currentPortal := s.getActivePortalURL()
	candidates := []string{
		currentPortal,
		s.cfg.Breaker.PortalURL,
		"http://192.168.1.10:8085",
		"http://127.0.0.1:8085",
		"http://192.168.1.2:8085",
	}

	var rawData []byte
	var successfulURL string

	for _, cand := range candidates {
		if cand == "" {
			continue
		}
		endpoint := fmt.Sprintf("%s/api/status", strings.TrimRight(cand, "/"))
		resp, err := s.httpClient.Get(endpoint)
		if err == nil && resp.StatusCode == http.StatusOK {
			body, readErr := io.ReadAll(resp.Body)
			_ = resp.Body.Close()
			if readErr == nil && len(body) > 0 {
				rawData = body
				successfulURL = cand
				break
			}
		}
		if resp != nil {
			_ = resp.Body.Close()
		}
	}

	if rawData == nil {
		// Also try Central Server if online
		if s.cfg.Central.Enabled && s.IsCentralOnline() {
			endpoint := fmt.Sprintf("%s/api/v1/breaker/status", strings.TrimRight(s.cfg.Central.URL, "/"))
			resp, err := s.httpClient.Get(endpoint)
			if err == nil && resp.StatusCode == http.StatusOK {
				body, readErr := io.ReadAll(resp.Body)
				_ = resp.Body.Close()
				if readErr == nil && len(body) > 0 {
					rawData = body
				}
			}
			if resp != nil {
				_ = resp.Body.Close()
			}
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

	if successfulURL != "" && successfulURL != currentPortal {
		s.setActivePortalURL(successfulURL)
		log.Printf("[Central Syncer] Connected to Circuit Breaker Portal at %s", successfulURL)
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
		log.Printf("[Central Syncer] Direct Tuya SetDP(%s) error: %v (falling back to portal)", dp, err)
	}

	// FALLBACK: HTTP Portal
	portalURL := s.getActivePortalURL()
	endpoint := fmt.Sprintf("%s/api/control", strings.TrimRight(portalURL, "/"))

	payload := map[string]interface{}{
		"dp":    dp,
		"value": val,
	}

	b, _ := json.Marshal(payload)
	resp, err := s.httpClient.Post(endpoint, "application/json", bytes.NewReader(b))
	if err != nil {
		return fmt.Errorf("failed to control breaker via direct socket or portal: %w", err)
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

	return fmt.Errorf("breaker portal returned status %d", resp.StatusCode)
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
	case int64:
		return float64(val), true
	}
	return 0, false
}
