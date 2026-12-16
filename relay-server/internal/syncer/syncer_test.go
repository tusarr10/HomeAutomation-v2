package syncer

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"

	"smarthome-edge/internal/config"
	"smarthome-edge/internal/db"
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

func TestSyncUsersWithCentral_BidirectionalLWW(t *testing.T) {
	database, err := db.Open(filepath.Join(t.TempDir(), "edge.db"))
	if err != nil {
		t.Fatalf("db.Open failed: %v", err)
	}
	defer database.Close()

	_, err = database.CreateUser(db.CreateUserInput{
		Username:  "padmini",
		Password:  "family123",
		FullName:  "Padmini",
		Email:     "padmini@gmail.com",
		RoleNames: []string{"FAMILY_MEMBER"},
	})
	if err != nil {
		t.Fatalf("CreateUser padmini failed: %v", err)
	}

	var pushedCount int
	var sawPadmini bool
	centralHash := db.HashPassword("central123")

	centralServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/v1/system/sync-users" || r.Method != http.MethodPost {
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
		var req struct {
			Users []db.SyncUserRecord `json:"users"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			t.Fatalf("decode request failed: %v", err)
		}
		pushedCount = len(req.Users)
		for _, u := range req.Users {
			if u.Username == "padmini" && strings.Contains(u.PasswordHash, ":") {
				sawPadmini = true
			}
		}
		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"success":     true,
			"server_time": "2026-12-13T16:10:00Z",
			"upserted":    1,
			"deleted":     0,
			"users": []db.SyncUserRecord{
				{
					Username:     "ramesh",
					PasswordHash: centralHash,
					FullName:     "Ramesh",
					Email:        "ramesh@gmail.com",
					IsActive:     true,
					IsSuperuser:  false,
					Roles:        []string{"GUEST"},
					Scopes: []db.SyncUserScope{
						{ScopeType: "ROOM", ScopeIdentifier: "Bedroom", Name: "Bedroom Access"},
					},
					CreatedAt: "2026-12-13T16:09:00Z",
					UpdatedAt: "2026-12-13T16:09:00Z",
				},
			},
		})
	}))
	defer centralServer.Close()

	cfg := config.DefaultConfig()
	cfg.Central.Enabled = true
	cfg.Central.URL = centralServer.URL

	s := NewCentralSyncer(cfg, state.NewStateManager(nil), nil, "")
	s.SetDB(database)
	s.mu.Lock()
	s.isCentralAlive = true
	s.mu.Unlock()

	pushed, deleted, pulled, err := s.SyncUsersWithCentral()
	if err != nil {
		t.Fatalf("SyncUsersWithCentral failed: %v", err)
	}
	if pushedCount < 2 || !sawPadmini {
		t.Fatalf("expected padmini with password hash pushed to Central (count=%d, sawPadmini=%v)", pushedCount, sawPadmini)
	}
	if pushed != 1 || deleted != 0 || pulled != 1 {
		t.Fatalf("unexpected sync counts: pushed=%d deleted=%d pulled=%d", pushed, deleted, pulled)
	}
	if _, authErr := database.AuthenticateUser("ramesh", "central123"); authErr != nil {
		t.Fatalf("expected synced user ramesh to authenticate locally: %v", authErr)
	}
	uRamesh, err := database.GetUserByUsername("ramesh")
	if err != nil || len(uRamesh.Scopes) != 1 || uRamesh.Scopes[0].ScopeIdentifier != "Bedroom" {
		t.Fatalf("expected ROOM scope preserved for synced user, got err=%v user=%+v", err, uRamesh)
	}
	if cursor := database.GetSystemSetting("last_user_sync_at"); cursor != "2026-12-13T16:10:00Z" {
		t.Fatalf("expected last_user_sync_at cursor saved, got %q", cursor)
	}
}
