package httpapi

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"

	"smarthome-edge/internal/db"
	"smarthome-edge/internal/state"
)

func TestPinSyncFromHardwareAndPushToNode(t *testing.T) {
	database, err := db.Open(filepath.Join(t.TempDir(), "test_edge.db"))
	if err != nil {
		t.Fatalf("open test db: %v", err)
	}
	defer database.Close()

	nodeID := "NODE-1C8F57F4247F"

	var lastUpdatePayload map[string]interface{}
	var lastDeletePayload map[string]interface{}

	nodeSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/api/gpio":
			if r.Method == http.MethodGet {
				_ = json.NewEncoder(w).Encode([]map[string]interface{}{
					{
						"id":        8,
						"pin":       13,
						"name":      "TV",
						"room":      "Tv",
						"function":  "Relay",
						"activeLow": false,
						"enabled":   true,
						"state":     false,
					},
				})
				return
			}
		case "/api/status":
			_ = json.NewEncoder(w).Encode(map[string]interface{}{
				"deviceName":      "SmartHome-ESP8266-4MB",
				"firmwareVersion": "1.8.0",
				"uptimeSec":       120,
				"freeHeap":        21000,
				"rssi":            -68,
			})
			return
		case "/api/gpio/update":
			_ = json.NewDecoder(r.Body).Decode(&lastUpdatePayload)
			_ = json.NewEncoder(w).Encode(map[string]interface{}{"success": true})
			return
		case "/api/gpio/delete":
			_ = json.NewDecoder(r.Body).Decode(&lastDeletePayload)
			_ = json.NewEncoder(w).Encode(map[string]interface{}{"success": true})
			return
		}
		http.NotFound(w, r)
	}))
	defer nodeSrv.Close()

	nodeHostPort := strings.TrimPrefix(nodeSrv.URL, "http://")

	// Seed SQLite with stale pin name "D7" + custom server room "TV Room"
	if err := database.UpsertNode(&db.NodeRecord{
		NodeID:   nodeID,
		Name:     "SmartHome-ESP8266-4MB",
		IPAddress: nodeHostPort,
		IsOnline: true,
		Status:   "Online",
	}); err != nil {
		t.Fatalf("seed node: %v", err)
	}
	if err := database.UpsertRelay(&db.RelayRecord{
		NodeID:    nodeID,
		ChannelID: 8,
		Pin:       13,
		Name:      "D7",
		Room:      "TV Room",
		Function:  "Light",
		ActiveLow: 1,
		Enabled:   1,
	}); err != nil {
		t.Fatalf("seed relay: %v", err)
	}

	sm := state.NewStateManager(database)
	rt := &Router{
		sm:       sm,
		database: database,
	}

	// 1. PollSingleNode / Sync Pins must overwrite stale "D7"/"Light" with "TV"/"Relay"
	//    and update active_low=0 while preserving server-assigned room "TV Room".
	err = rt.PollSingleNode(&state.Node{
		NodeID:   nodeID,
		NodeName: "SmartHome-ESP8266-4MB",
		IP:       nodeHostPort,
		IsOnline: true,
	})
	if err != nil {
		t.Fatalf("PollSingleNode failed: %v", err)
	}

	relay, err := database.GetRelay(nodeID, 8)
	if err != nil {
		t.Fatalf("GetRelay after sync failed: %v", err)
	}
	if relay.Name != "TV" {
		t.Fatalf("expected synced DB relay name 'TV', got %q", relay.Name)
	}
	if relay.Function != "Relay" {
		t.Fatalf("expected synced DB relay function 'Relay', got %q", relay.Function)
	}
	if relay.Room != "TV Room" {
		t.Fatalf("expected server-assigned room 'TV Room' preserved, got %q", relay.Room)
	}
	if relay.ActiveLow != 0 {
		t.Fatalf("expected active_low=0 synced from hardware, got %d", relay.ActiveLow)
	}

	memNode, ok := sm.GetNode(nodeID)
	if !ok || len(memNode.Channels) != 1 || memNode.Channels[0].Name != "TV" {
		t.Fatalf("expected in-memory channel updated to 'TV', got %+v", memNode)
	}

	// 2. Editing pin name via advanced-config must persist to DB, memory, and push /api/gpio/update to node
	body := []byte(`{"name":"Living TV","room":"TV Room","pin":13,"function":"Switch","active_low":false}`)
	updated, syncErr, err := rt.applyRelayConfigAndPush(nodeID, 8, body)
	if err != nil {
		t.Fatalf("applyRelayConfigAndPush failed: %v", err)
	}
	if syncErr != nil {
		t.Fatalf("expected push to node to succeed, got %v", syncErr)
	}
	if updated == nil || updated.Name != "Living TV" || updated.Function != "Switch" {
		t.Fatalf("unexpected updated relay record: %+v", updated)
	}
	if lastUpdatePayload == nil || lastUpdatePayload["name"] != "Living TV" || lastUpdatePayload["function"] != "Switch" {
		t.Fatalf("expected /api/gpio/update payload with new name, got %+v", lastUpdatePayload)
	}

	// 3. Deleting relay must also trigger /api/gpio/delete on node
	sm.DeleteRelay(nodeID, 8)
	if err := rt.syncPinToNode(nodeID, 8); err != nil {
		t.Fatalf("expected syncPinToNode delete to succeed, got %v", err)
	}
	if lastDeletePayload == nil || lastDeletePayload["id"] != float64(8) {
		t.Fatalf("expected /api/gpio/delete payload for channel 8, got %+v", lastDeletePayload)
	}
}
