package syncer

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"smarthome-edge/internal/config"
	"smarthome-edge/internal/state"
)

func TestPollBreaker_FallsBackToCentralWithout8085(t *testing.T) {
	centralServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/v1/breaker/status" {
			t.Fatalf("unexpected fallback path: %s", r.URL.Path)
		}
		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"reading": map[string]interface{}{
				"online":    true,
				"source":    "central_test",
				"timestamp": "2026-12-09 20:54:00",
				"decoded": map[string]interface{}{
					"switch_state": true,
					"voltage_v":    231.5,
				},
			},
		})
	}))
	defer centralServer.Close()

	cfg := config.DefaultConfig()
	cfg.Breaker.DirectIP = "" // Disable direct Tuya socket to force fallback path
	cfg.Central.Enabled = true
	cfg.Central.URL = centralServer.URL

	sm := state.NewStateManager(nil)
	s := NewCentralSyncer(cfg, sm, nil, "")
	s.mu.Lock()
	s.isCentralAlive = true
	s.mu.Unlock()

	s.pollBreaker()

	got := sm.GetBreaker()
	if !got.Reading.Online {
		t.Fatalf("expected breaker online via Central fallback, got offline (source=%q)", got.Reading.Source)
	}
	if got.Reading.Source != "central_test" {
		t.Fatalf("expected source 'central_test', got %q", got.Reading.Source)
	}
	if got.Reading.Decoded.VoltageV != 231.5 {
		t.Fatalf("expected voltage 231.5, got %v", got.Reading.Decoded.VoltageV)
	}
}

func TestSetBreakerDP_FallsBackToCentralControlWithout8085(t *testing.T) {
	var calledPath string
	var gotPayload map[string]interface{}

	centralServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calledPath = r.URL.Path
		if err := json.NewDecoder(r.Body).Decode(&gotPayload); err != nil {
			t.Fatalf("decode control payload: %v", err)
		}
		_ = json.NewEncoder(w).Encode(map[string]interface{}{"success": true})
	}))
	defer centralServer.Close()

	cfg := config.DefaultConfig()
	cfg.Breaker.DirectIP = ""
	cfg.Central.Enabled = true
	cfg.Central.URL = centralServer.URL

	sm := state.NewStateManager(nil)
	s := NewCentralSyncer(cfg, sm, nil, "")
	s.mu.Lock()
	s.isCentralAlive = true
	s.mu.Unlock()

	if err := s.SetBreakerDP("108", false); err != nil {
		t.Fatalf("expected Central control fallback to succeed, got %v", err)
	}
	if calledPath != "/api/v1/breaker/control" {
		t.Fatalf("expected /api/v1/breaker/control, got %q", calledPath)
	}
	if gotPayload["dp"] != "108" || gotPayload["value"] != false {
		t.Fatalf("unexpected payload forwarded to Central: %+v", gotPayload)
	}
}

func TestSetBreakerDP_FailsCleanlyWhenCentralOfflineAndNoDirectClient(t *testing.T) {
	cfg := config.DefaultConfig()
	cfg.Breaker.DirectIP = ""
	cfg.Central.Enabled = false

	sm := state.NewStateManager(nil)
	s := NewCentralSyncer(cfg, sm, nil, "")

	err := s.SetBreakerDP("108", true)
	if err == nil {
		t.Fatal("expected error when direct client and Central fallback are unavailable")
	}
	if strings.Contains(err.Error(), "8085") || strings.Contains(err.Error(), "portal") {
		t.Fatalf("error should not reference legacy port 8085 portal: %v", err)
	}
}
