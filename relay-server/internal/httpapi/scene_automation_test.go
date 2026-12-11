package httpapi

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"

	"smarthome-edge/internal/db"
	"smarthome-edge/internal/state"
)

func TestMergeRoomLayout_PreservesOtherKeysWithoutNullClobber(t *testing.T) {
	database, err := db.Open(filepath.Join(t.TempDir(), "layout_test.db"))
	if err != nil {
		t.Fatalf("open test db: %v", err)
	}
	defer database.Close()

	homeRec, err := database.CreateHome("Test Home", "", "UTC", "")
	if err != nil {
		t.Fatalf("create home: %v", err)
	}
	roomRec, err := database.CreateRoom(homeRec.ID, "Bedroom", "First", "bed")
	if err != nil {
		t.Fatalf("create room: %v", err)
	}

	// First save scenes
	_, err = database.MergeRoomLayout(roomRec.ID, map[string]any{
		"scenes": []map[string]any{
			{"id": "sc1", "name": "Sleep Mode"},
		},
	}, "")
	if err != nil {
		t.Fatalf("first merge layout: %v", err)
	}

	// Second save metric (x, y, z) 3D layout + view + dimensions - MUST preserve scenes!
	merged, err := database.MergeRoomLayout(roomRec.ID, map[string]any{
		"view": "3d",
		"dimensions": map[string]any{
			"width": 5.0, "depth": 4.0, "height": 2.8,
		},
		"appliances": map[string]any{
			"NODE-1:1": map[string]any{"nodeId": "NODE-1", "channelId": 1, "x": 0.5, "y": 2.4, "z": 0.5},
			"relay_2":  map[string]any{"x": 2.0, "y": 2.4, "z": 1.5},
		},
	}, "")
	if err != nil {
		t.Fatalf("second merge layout: %v", err)
	}

	var parsed map[string]interface{}
	if err := json.Unmarshal([]byte(merged), &parsed); err != nil {
		t.Fatalf("unmarshal merged layout: %v", err)
	}
	if parsed["view"] != "3d" {
		t.Fatalf("expected view='3d', got %v", parsed["view"])
	}
	if _, hasDims := parsed["dimensions"]; !hasDims {
		t.Fatalf("expected dimensions saved, got %s", merged)
	}
	if _, hasScenes := parsed["scenes"]; !hasScenes {
		t.Fatalf("expected scenes preserved after appliances merge, got %s", merged)
	}
	if _, hasAppliances := parsed["appliances"]; !hasAppliances {
		t.Fatalf("expected appliances saved, got %s", merged)
	}
}

func TestSaveAndTriggerAutomation_ExecutesTargetRelays(t *testing.T) {
	database, err := db.Open(filepath.Join(t.TempDir(), "auto_test.db"))
	if err != nil {
		t.Fatalf("open test db: %v", err)
	}
	defer database.Close()

	sm := state.NewStateManager(database)
	raw := []byte(`{"nodeId":"NODE-TEST","nodeName":"Bedroom Board","ip":"127.0.0.1","channels":[{"id":1,"pin":13,"name":"Fan 1","state":false},{"id":2,"pin":14,"name":"Bulb","state":true}]}`)
	if _, err := sm.IngestRawTelemetry(raw, "127.0.0.1", "TCP"); err != nil {
		t.Fatalf("seed node telemetry: %v", err)
	}

	rt := &Router{
		sm:       sm,
		database: database,
	}

	// 1. Save a Scene automation rule
	reqBody := `{
		"name": "Sleep Mode",
		"description": "Fan ON, Bulb OFF",
		"trigger_type": "SCENE",
		"actions": [
			{"node_id": "NODE-TEST", "channel_id": 1, "state": true},
			{"node_id": "NODE-TEST", "channel_id": 2, "state": false}
		]
	}`
	req := httptest.NewRequest(http.MethodPost, "/api/v1/automations", bytes.NewBufferString(reqBody))
	rec := httptest.NewRecorder()
	rt.handleSaveAutomation(rec, req, 0)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 saving automation, got %d: %s", rec.Code, rec.Body.String())
	}

	var saveResp struct {
		Success bool `json:"success"`
		ID      int  `json:"id"`
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &saveResp)
	if !saveResp.Success || saveResp.ID <= 0 {
		t.Fatalf("unexpected save response: %s", rec.Body.String())
	}

	// 2. Trigger the Scene and check execution count & queued commands/states
	trigRec := httptest.NewRecorder()
	rt.handleTriggerAutomation(trigRec, "1", "web_ui")
	if trigRec.Code != http.StatusOK {
		t.Fatalf("expected 200 triggering automation, got %d: %s", trigRec.Code, trigRec.Body.String())
	}

	var trigResp struct {
		Success  bool `json:"success"`
		Executed int  `json:"executed"`
	}
	_ = json.Unmarshal(trigRec.Body.Bytes(), &trigResp)
	if !trigResp.Success || trigResp.Executed != 2 {
		t.Fatalf("expected 2 actions executed, got %s", trigRec.Body.String())
	}

	saved, err := database.GetAutomationByID(saveResp.ID)
	if err != nil {
		t.Fatalf("fetch saved automation: %v", err)
	}
	if saved.ExecutionCount != 1 {
		t.Fatalf("expected execution_count=1, got %d", saved.ExecutionCount)
	}
}
