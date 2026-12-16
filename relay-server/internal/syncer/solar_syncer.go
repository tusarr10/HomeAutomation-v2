package syncer

import (
	"fmt"
	"log"
	"net"
	"sort"
	"strings"
	"sync"
	"time"

	"smarthome-edge/internal/config"
	"smarthome-edge/internal/solar"
)

func (s *CentralSyncer) solarPollLoop() {
	interval := time.Duration(s.cfg.Solar.PollIntervalSeconds) * time.Second
	if interval < 2*time.Second {
		interval = 4 * time.Second
	}

	s.PollSolarOnce()
	ticker := time.NewTicker(interval)
	defer ticker.Stop()

	for range ticker.C {
		s.PollSolarOnce()
	}
}

func (s *CentralSyncer) PollSolarOnce() *solar.SolarPlantSnapshot {
	s.solarPollMu.Lock()
	defer s.solarPollMu.Unlock()

	s.mu.RLock()
	smc := s.solarmanClient
	gwc := s.goodweClient
	dbRef := s.database
	s.mu.RUnlock()

	prevSnap := s.sm.GetSolar(false)
	results := make(map[string]*solar.InverterSnapshot, 2)

	type invTarget struct {
		key  string
		name string
		poll func() (*solar.InverterSnapshot, error)
	}
	targets := []invTarget{
		{
			key:  "solarman_sofar",
			name: "Sofar Solar (Solarman Smart)",
			poll: func() (*solar.InverterSnapshot, error) {
				if smc == nil {
					return nil, nil
				}
				return smc.Poll()
			},
		},
		{
			key:  "goodwe_solargo",
			name: "GoodWe GW3000-XS (SolarGo)",
			poll: func() (*solar.InverterSnapshot, error) {
				if gwc == nil {
					return nil, nil
				}
				return gwc.Poll()
			},
		},
	}

	for _, tgt := range targets {
		res, err := tgt.poll()
		if res == nil && err == nil {
			results[tgt.key] = &solar.InverterSnapshot{
				ID:        tgt.key,
				Name:      tgt.name,
				Online:    false,
				Stale:     false,
				Error:     "Disabled in config",
				Timestamp: time.Now().Format("2006-01-02T15:04:05"),
			}
			continue
		}

		if err == nil && res != nil {
			s.mu.Lock()
			s.solarFailCounts[tgt.key] = 0
			s.mu.Unlock()
			results[tgt.key] = res

			if dbRef != nil {
				_ = dbRef.RecordSolarSnapshot(
					tgt.key,
					true,
					toMetricFloat(res.Metrics, "ac_power_w"),
					toMetricFloat(res.Metrics, "pv_power_w"),
					toMetricFloat(res.Metrics, "grid_voltage_v"),
					toMetricFloat(res.Metrics, "grid_frequency_hz"),
					toMetricFloat(res.Metrics, "daily_energy_kwh"),
					toMetricFloat(res.Metrics, "total_energy_kwh"),
					toMetricFloat(res.Metrics, "temp_inverter_c"),
					len(res.Status.Faults),
					len(res.Status.Warnings),
				)
			}
			continue
		}

		s.mu.Lock()
		s.solarFailCounts[tgt.key]++
		streak := s.solarFailCounts[tgt.key]
		s.mu.Unlock()

		log.Printf("[Solar Poller] Poll failed for %s (streak=%d): %v", tgt.key, streak, err)

		var prev *solar.InverterSnapshot
		if prevSnap != nil && prevSnap.Inverters != nil {
			prev = prevSnap.Inverters[tgt.key]
		}
		if prev != nil && prev.Online && streak < 3 {
			cp := *prev
			cp.Stale = true
			cp.LastError = err.Error()
			results[tgt.key] = &cp
		} else {
			cp := solar.InverterSnapshot{
				ID:        tgt.key,
				Name:      tgt.name,
				Online:    false,
				Stale:     false,
				Error:     err.Error(),
				Timestamp: time.Now().Format("2006-01-02T15:04:05"),
			}
			if prev != nil {
				cp.Connection = prev.Connection
				cp.Device = prev.Device
			}
			results[tgt.key] = &cp
		}
	}

	return s.sm.UpdateSolar(results)
}

func (s *CentralSyncer) GetSolarConfig() config.SolarConfig {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.cfg.Solar
}

func (s *CentralSyncer) SaveSolarConfig(next config.SolarConfig) config.SolarConfig {
	s.mu.Lock()
	next.Solarman.IP = strings.TrimSpace(next.Solarman.IP)
	next.GoodWe.IP = strings.TrimSpace(next.GoodWe.IP)
	if next.PollIntervalSeconds < 2 {
		next.PollIntervalSeconds = 4
	}
	if next.Solarman.Port <= 0 {
		next.Solarman.Port = 8899
	}
	if next.Solarman.Slave <= 0 {
		next.Solarman.Slave = 1
	}
	if next.GoodWe.Port <= 0 {
		next.GoodWe.Port = 502
	}
	if next.GoodWe.Unit <= 0 {
		next.GoodWe.Unit = 247
	}
	s.cfg.Solar = next
	s.solarFailCounts["solarman_sofar"] = 0
	s.solarFailCounts["goodwe_solargo"] = 0
	cfgPath := s.configPath
	cfgCopy := *s.cfg

	if next.Solarman.Enabled && next.Solarman.IP != "" {
		if s.solarmanClient == nil {
			s.solarmanClient = solar.NewSolarmanClient(
				next.Solarman.IP, next.Solarman.Port, next.Solarman.Serial,
				next.Solarman.Slave, next.Solarman.HTTPUser, next.Solarman.HTTPPass,
			)
		} else {
			s.solarmanClient.UpdateConfig(
				next.Solarman.IP, next.Solarman.Port, next.Solarman.Serial,
				next.Solarman.Slave, next.Solarman.HTTPUser, next.Solarman.HTTPPass,
			)
		}
	} else {
		s.solarmanClient = nil
	}

	if next.GoodWe.Enabled && next.GoodWe.IP != "" {
		if s.goodweClient == nil {
			s.goodweClient = solar.NewGoodWeClient(next.GoodWe.IP, next.GoodWe.Port, next.GoodWe.Unit)
		} else {
			s.goodweClient.UpdateConfig(next.GoodWe.IP, next.GoodWe.Port, next.GoodWe.Unit)
		}
	} else {
		s.goodweClient = nil
	}
	s.mu.Unlock()

	if cfgPath != "" {
		if err := config.SaveConfig(cfgPath, &cfgCopy); err != nil {
			log.Printf("[Solar Config] Failed to persist config.json at %s: %v", cfgPath, err)
		} else {
			log.Printf("[Solar Config] Persisted updated inverter IP config to %s", cfgPath)
		}
	}

	go s.PollSolarOnce()
	return next
}

// SolarScanCandidate represents a discovered inverter endpoint on the LAN.
type SolarScanCandidate struct {
	IP       string `json:"ip"`
	Port     int    `json:"port"`
	Verified bool   `json:"verified"`
	Model    string `json:"model,omitempty"`
	Serial   string `json:"serial_number,omitempty"`
}

// ScanSolarLAN scans local /24 subnets for Solarman (8899) and GoodWe Modbus TCP (502).
func (s *CentralSyncer) ScanSolarLAN() map[string]interface{} {
	cfg := s.GetSolarConfig()
	smPort := cfg.Solarman.Port
	if smPort <= 0 {
		smPort = 8899
	}
	gwPort := cfg.GoodWe.Port
	if gwPort <= 0 {
		gwPort = 502
	}
	gwUnit := cfg.GoodWe.Unit
	if gwUnit <= 0 {
		gwUnit = 247
	}

	prefixSet := make(map[string]struct{})
	addIPPrefix := func(rawIP string) {
		ip := net.ParseIP(strings.TrimSpace(rawIP)).To4()
		if ip == nil || ip.IsLoopback() {
			return
		}
		prefixSet[fmt.Sprintf("%d.%d.%d", ip[0], ip[1], ip[2])] = struct{}{}
	}
	addIPPrefix(cfg.Solarman.IP)
	addIPPrefix(cfg.GoodWe.IP)
	if ifaces, err := net.InterfaceAddrs(); err == nil {
		for _, a := range ifaces {
			if ipNet, ok := a.(*net.IPNet); ok {
				addIPPrefix(ipNet.IP.String())
			}
		}
	}

	var prefixes []string
	for p := range prefixSet {
		prefixes = append(prefixes, p)
	}
	sort.Strings(prefixes)
	if len(prefixes) > 2 {
		prefixes = prefixes[:2]
	}

	var targets []string
	for _, p := range prefixes {
		for host := 1; host <= 254; host++ {
			targets = append(targets, fmt.Sprintf("%s.%d", p, host))
		}
	}

	var (
		wg     sync.WaitGroup
		resMu  sync.Mutex
		jobs   = make(chan string, len(targets))
		smHits []SolarScanCandidate
		gwHits []SolarScanCandidate
	)

	workers := 48
	for w := 0; w < workers; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for ip := range jobs {
				if c, err := net.DialTimeout("tcp", net.JoinHostPort(ip, fmt.Sprintf("%d", smPort)), 450*time.Millisecond); err == nil {
					_ = c.Close()
					resMu.Lock()
					smHits = append(smHits, SolarScanCandidate{
						IP:       ip,
						Port:     smPort,
						Verified: true,
					})
					resMu.Unlock()
				}
				if c, err := net.DialTimeout("tcp", net.JoinHostPort(ip, fmt.Sprintf("%d", gwPort)), 450*time.Millisecond); err == nil {
					_ = c.Close()
					sn, model, ok := solar.ProbeGoodWe(ip, gwPort, gwUnit, 1200*time.Millisecond)
					resMu.Lock()
					gwHits = append(gwHits, SolarScanCandidate{
						IP:       ip,
						Port:     gwPort,
						Verified: ok,
						Model:    model,
						Serial:   sn,
					})
					resMu.Unlock()
				}
			}
		}()
	}

	for _, t := range targets {
		jobs <- t
	}
	close(jobs)
	wg.Wait()

	if smHits == nil {
		smHits = []SolarScanCandidate{}
	}
	if gwHits == nil {
		gwHits = []SolarScanCandidate{}
	}
	scannedSubnets := make([]string, len(prefixes))
	for i, p := range prefixes {
		scannedSubnets[i] = p + ".0/24"
	}

	return map[string]interface{}{
		"success":         true,
		"scanned_subnets": scannedSubnets,
		"candidates": map[string]interface{}{
			"solarman": smHits,
			"goodwe":   gwHits,
		},
	}
}

func toMetricFloat(m map[string]interface{}, key string) float64 {
	if m == nil {
		return 0
	}
	f, _ := toFloat(m[key])
	switch v := m[key].(type) {
	case uint32:
		return float64(v)
	case uint16:
		return float64(v)
	default:
		_ = v
		return f
	}
}
