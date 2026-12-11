package state

import (
	"path/filepath"
	"strconv"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"smarthome-edge/internal/db"
)

type capturedEvent struct {
	Type string
	Data interface{}
}

func newTestStateManager(t *testing.T) (*StateManager, func()) {
	t.Helper()
	dbPath := filepath.Join(t.TempDir(), "test_edge.db")
	database, err := db.Open(dbPath)
	if err != nil {
		t.Fatalf("failed to open temp test db: %v", err)
	}
	sm := NewStateManager(database)
	cleanup := func() {
		_ = database.Close()
	}
	return sm, cleanup
}

func makeBreaker(online bool, sw bool, volt float64, faultBit string, alarm bool, outageNotice bool) BreakerData {
	faults := map[string]bool{
		"leakage_alarm":       false,
		"overcurrent_alarm":   false,
		"overvoltage_alarm":   false,
		"undervoltage_alarm":  false,
		"credit_alarm":        false,
		"high_temp_alarm":     false,
		"unbalance_alarm":     false,
		"phase_loss_alarm":    false,
		"reverse_phase_alarm": false,
		"overpower_alarm":     false,
		"overload_alarm":      false,
		"relay_failure_alarm": false,
	}
	if faultBit != "" {
		faults[faultBit] = true
	}
	return BreakerData{
		Config: BreakerConfigInfo{
			DeviceName: "Main Circuit Breaker",
			DeviceID:   "30487D-TEST",
			IPAddress:  "192.168.1.99",
		},
		Reading: BreakerReading{
			Online:    online,
			Source:    "test",
			Timestamp: time.Now().Format(time.RFC3339),
			Decoded: BreakerDecoded{
				SwitchState:       sw,
				VoltageV:          volt,
				CurrentA:          2.5,
				PowerW:            volt * 2.5,
				LeakageThresholdMA: 30,
				HighTempThresholdC: 70,
				OvervoltageThreshold: 265,
				Faults:            faults,
				HasAlarm:          alarm,
				OutagePowerNotice: outageNotice,
			},
		},
	}
}

func collectEvents(ch <-chan capturedEvent, timeout time.Duration) []capturedEvent {
	var out []capturedEvent
	deadline := time.After(timeout)
	for {
		select {
		case ev := <-ch:
			out = append(out, ev)
		case <-deadline:
			return out
		}
	}
}

func TestListenerAddRemoveDoesNotLeak(t *testing.T) {
	sm, cleanup := newTestStateManager(t)
	defer cleanup()

	var count1 atomic.Int32
	var count2 atomic.Int32

	id1 := sm.AddListener(func(eventType string, data interface{}) {
		count1.Add(1)
	})
	id2 := sm.AddListener(func(eventType string, data interface{}) {
		count2.Add(1)
	})
	if id1 == 0 || id2 == 0 || id1 == id2 {
		t.Fatalf("expected unique non-zero listener IDs, got %d and %d", id1, id2)
	}

	sm.RemoveListener(id1)
	sm.emit("ping_test", map[string]string{"ok": "1"})
	time.Sleep(40 * time.Millisecond)

	if count1.Load() != 0 {
		t.Fatalf("removed listener id1 still invoked %d times", count1.Load())
	}
	if count2.Load() != 1 {
		t.Fatalf("active listener id2 expected 1 call, got %d", count2.Load())
	}
	sm.RemoveListener(id2)
}

func TestUpdateBreaker_FaultOfflineMainsLossAndRecoveryAlerts(t *testing.T) {
	sm, cleanup := newTestStateManager(t)
	defer cleanup()

	evCh := make(chan capturedEvent, 64)
	lid := sm.AddListener(func(eventType string, data interface{}) {
		evCh <- capturedEvent{Type: eventType, Data: data}
	})
	defer sm.RemoveListener(lid)

	// 1. Initial normal online reading
	sm.UpdateBreaker(makeBreaker(true, true, 232.0, "", false, false))

	// 2. DP 26 fault trigger (overvoltage_alarm + overcurrent_alarm)
	bAlarm := makeBreaker(true, true, 232.0, "overvoltage_alarm", true, false)
	bAlarm.Reading.Decoded.Faults["overcurrent_alarm"] = true
	bAlarm.Reading.Decoded.FaultRaw = (1 << 1) | (1 << 2)
	sm.UpdateBreaker(bAlarm)

	// 3. Recovery from DP 26 fault
	sm.UpdateBreaker(makeBreaker(true, true, 232.0, "", false, false))

	// 4. Breaker goes offline (fault or power loss)
	sm.UpdateBreaker(makeBreaker(false, false, 0, "", false, false))

	// 5. Breaker returns online AND switch remained true when recovered -> power restored alert, NO false switch alert
	sm.UpdateBreaker(makeBreaker(true, true, 234.0, "", false, false))
	for _, n := range sm.GetNotifications() {
		if strings.Contains(n.Title, "Breaker Tripped") || strings.Contains(n.Title, "Breaker Closed") {
			t.Fatalf("unexpected false switch notification across offline gap: %+v", n)
		}
	}

	// 6. Mains voltage drop while reachable (<50V -> power loss) -> restore (>=80V)
	sm.UpdateBreaker(makeBreaker(true, false, 12.0, "", false, false))
	sm.UpdateBreaker(makeBreaker(true, true, 231.0, "", false, false))

	// 7. Warning condition (high voltage >265V + DP126 outage notice)
	sm.UpdateBreaker(makeBreaker(true, true, 268.0, "", false, true))

	events := collectEvents(evCh, 120*time.Millisecond)

	notifs := sm.GetNotifications()
	combined := make([]string, 0, len(notifs))
	for _, n := range notifs {
		combined = append(combined, n.Title+" | "+n.Message)
	}

	mustContainText := func(substr string) {
		t.Helper()
		for _, text := range combined {
			if strings.Contains(text, substr) {
				return
			}
		}
		t.Fatalf("expected notification containing %q; got=%v", substr, combined)
	}

	mustContainText("Circuit Breaker Fault Alarm")
	mustContainText("Breaker Alarms Cleared")
	mustContainText("Breaker Offline")
	mustContainText("Power Restored — Circuit Breaker Online")
	mustContainText("Mains Power Loss Detected")
	mustContainText("Mains Power Restored")
	mustContainText("Power / Breaker Warning")
	mustContainText("High mains voltage detected")
	mustContainText("Power outage notice flag active")

	var sawNotifSSE bool
	for _, ev := range events {
		if ev.Type == "notification" {
			sawNotifSSE = true
		}
	}
	if !sawNotifSSE {
		t.Fatalf("expected notification SSE events to be emitted")
	}
}

func TestNodeOfflineCorrelatedWithBreakerAndOnlineAlert(t *testing.T) {
	sm, cleanup := newTestStateManager(t)
	defer cleanup()

	// Seed a breaker outage first so node offline correlates with mains power outage
	sm.UpdateBreaker(makeBreaker(true, true, 230.0, "", false, false))
	sm.UpdateBreaker(makeBreaker(false, false, 0.0, "", false, false))

	// Ingest a node telemetry packet to register ESP8266 node + relays
	raw := []byte(`{
		"nodeId": "ESP_BED_01",
		"nodeName": "Bedroom Node",
		"uptimeSec": 120,
		"channels": [
			{"id": 0, "channelId": 0, "pin": 12, "name": "Ceiling Light", "state": true},
			{"id": 1, "channelId": 1, "pin": 13, "name": "Ceiling Fan", "state": false}
		],
		"sensors": [{"type": "temperature", "name": "Temp", "value": 24.5, "unit": "C"}]
	}`)
	if _, err := sm.IngestRawTelemetry(raw, "192.168.1.50", "TCP"); err != nil {
		t.Fatalf("IngestRawTelemetry failed: %v", err)
	}

	// Verify GetAllRelays returns typed RelaySummary slice accurately
	relays := sm.GetAllRelays("", "", nil)
	if len(relays) != 2 {
		t.Fatalf("expected 2 RelaySummary rows, got %d", len(relays))
	}

	sm.emitNodeOfflineAlert("ESP_BED_01", "Bedroom Node", "192.168.1.50")
	sm.emitNodeOnlineAlert("ESP_BED_01", "Bedroom Node", "192.168.1.50")

	var foundCorrelatedOffline, foundBackOnline bool
	for _, n := range sm.GetNotifications() {
		if n.Category == "NODE" && n.Severity == "ERROR" && strings.Contains(n.Message, "Bedroom Node") && strings.Contains(n.Message, "Smart Circuit Breaker is also offline") {
			foundCorrelatedOffline = true
		}
		if n.Category == "NODE" && n.Severity == "SUCCESS" && strings.Contains(n.Title, "Node Back Online") && strings.Contains(n.Message, "Bedroom Node") {
			foundBackOnline = true
		}
	}
	if !foundCorrelatedOffline {
		t.Fatalf("expected correlated node+breaker ERROR offline alert; got=%+v", sm.GetNotifications())
	}
	if !foundBackOnline {
		t.Fatalf("expected NODE back online alert; got=%+v", sm.GetNotifications())
	}
}

func TestRoomDeviceAssignmentEmitsHierarchyAndFleetSSE(t *testing.T) {
	sm, cleanup := newTestStateManager(t)
	defer cleanup()

	raw := []byte(`{"nodeId":"ESP_SYNC_01","nodeName":"Hallway Node","channels":[{"id":0,"pin":5,"name":"Hall Light","state":false}]}`)
	if _, err := sm.IngestRawTelemetry(raw, "192.168.1.60", "TCP"); err != nil {
		t.Fatalf("IngestRawTelemetry failed: %v", err)
	}
	time.Sleep(80 * time.Millisecond) // allow async DB UpsertNode goroutine to persist before AssignNodeToRoom

	evCh := make(chan capturedEvent, 32)
	lid := sm.AddListener(func(eventType string, data interface{}) {
		evCh <- capturedEvent{Type: eventType, Data: data}
	})
	defer sm.RemoveListener(lid)

	home := sm.CreateHome("Test Villa", "Local St")
	if home.Name != "Test Villa" {
		t.Fatalf("unexpected home: %+v", home)
	}

	room, err := sm.CreateRoom(1, "Guest Suite", "Floor 2", "bed")
	if err != nil {
		t.Fatalf("CreateRoom failed: %v", err)
	}

	// Parse numeric room ID and assign node
	roomID, _ := strconv.Atoi(room.ID)
	if _, err := sm.AssignNodeToRoom("ESP_SYNC_01", 1, roomID, room.Name, false); err != nil {
		t.Fatalf("AssignNodeToRoom failed: %v", err)
	}

	node, ok := sm.GetNode("ESP_SYNC_01")
	if !ok || node.Room != "Guest Suite" {
		t.Fatalf("expected node room 'Guest Suite', got ok=%v node=%+v", ok, node)
	}

	events := collectEvents(evCh, 100*time.Millisecond)
	seen := map[string]bool{}
	for _, ev := range events {
		seen[ev.Type] = true
	}
	for _, required := range []string{"home_updated", "room_updated", "node_updated", "fleet_update"} {
		if !seen[required] {
			t.Fatalf("expected SSE event %q after hierarchy/device update; seen=%v", required, seen)
		}
	}
}

func TestIngestRawTelemetry_OfflineToOnlineNoDeadlock(t *testing.T) {
	sm, cleanup := newTestStateManager(t)
	defer cleanup()

	raw1 := []byte(`{"nodeId":"ESP_RECONN_01","nodeName":"Porch Node","channels":[{"id":1,"pin":12,"name":"Porch Light","state":false}]}`)
	if _, err := sm.IngestRawTelemetry(raw1, "192.168.1.88", "TCP"); err != nil {
		t.Fatalf("initial IngestRawTelemetry failed: %v", err)
	}

	// Simulate OfflineWatcher marking the node offline
	sm.mu.Lock()
	sm.nodes["ESP_RECONN_01"].IsOnline = false
	sm.mu.Unlock()

	// Re-ingest telemetry with a state change (!wasOnline && exists): previously deadlocked sm.mu.Lock()
	raw2 := []byte(`{"nodeId":"ESP_RECONN_01","nodeName":"Porch Node","channels":[{"id":1,"pin":12,"name":"Porch Light","state":true}]}`)
	done := make(chan error, 1)
	go func() {
		_, err := sm.IngestRawTelemetry(raw2, "192.168.1.88", "TCP")
		done <- err
	}()

	select {
	case err := <-done:
		if err != nil {
			t.Fatalf("reconnect IngestRawTelemetry failed: %v", err)
		}
	case <-time.After(1 * time.Second):
		t.Fatalf("DEADLOCK detected in IngestRawTelemetry on offline->online node transition")
	}

	// Confirm sm.mu is unlocked cleanly for readers
	_ = sm.GetBreaker()
	_ = sm.GetAllRelays("", "", nil)
	var foundOnline bool
	for _, n := range sm.GetNotifications() {
		if strings.Contains(n.Title, "Node Back Online") && strings.Contains(n.Message, "Porch Node") {
			foundOnline = true
		}
	}
	if !foundOnline {
		t.Fatalf("expected Node Back Online notification after reconnect")
	}
}
