package httpapi

import (
	"bytes"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"
	"time"

	"smarthome-edge/internal/db"
	"smarthome-edge/internal/state"
)

func setupTaskTestRouter(t *testing.T) (*Router, *db.DB, *state.StateManager) {
	t.Helper()
	database, err := db.Open(filepath.Join(t.TempDir(), "tasks_test.db"))
	if err != nil {
		t.Fatalf("open test db: %v", err)
	}
	t.Cleanup(func() { _ = database.Close() })

	sm := state.NewStateManager(database)
	telemetry := []byte(`{
		"nodeId": "NODE-TEST1",
		"nodeName": "Bedroom Board",
		"ip": "192.168.1.31",
		"channels": [
			{"id": 1, "channelId": 1, "pin": 12, "name": "Main Bulb", "room": "Bedroom", "function": "Light", "state": true},
			{"id": 8, "channelId": 8, "pin": 15, "name": "Relay 8", "room": "Bedroom", "function": "Socket", "state": true}
		]
	}`)
	if _, err := sm.IngestRawTelemetry(telemetry, "192.168.1.31", "TCP"); err != nil {
		t.Fatalf("ingest telemetry: %v", err)
	}

	rt := NewRouter(nil, sm, nil, nil, nil, nil, "", database)
	t.Cleanup(func() { rt.StopTaskScheduler() })
	return rt, database, sm
}

func TestScheduledTask_RetryThenSucceedAndRetryThenNotifyFail(t *testing.T) {
	rt, database, sm := setupTaskTestRouter(t)

	// 1. Schedule Relay 8 OFF in 1h 44m via HTTP POST /api/v1/tasks
	body := map[string]interface{}{
		"node_id":         "NODE-TEST1",
		"channel_id":      8,
		"state":           false,
		"delay_hours":     1,
		"delay_minutes":   44,
		"retry_delay_sec": 15,
		"max_attempts":    2,
	}
	raw, _ := json.Marshal(body)
	req := httptest.NewRequest(http.MethodPost, "/api/v1/tasks", bytes.NewReader(raw))
	rec := httptest.NewRecorder()
	rt.handleCreateTask(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("create task expected 200, got %d: %s", rec.Code, rec.Body.String())
	}

	var createResp struct {
		Success bool                   `json:"success"`
		Task    db.ScheduledTaskRecord `json:"task"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &createResp); err != nil {
		t.Fatalf("decode create resp: %v", err)
	}
	if !createResp.Success || createResp.Task.DelaySeconds != 6240 || createResp.Task.Status != "PENDING" {
		t.Fatalf("unexpected created task: %+v", createResp)
	}

	// 2. Case A: Attempt 1 fails -> schedules retry (+15s), Attempt 2 succeeds -> COMPLETED (no error notification)
	calls := 0
	rt.taskRelaySender = func(nodeID string, chID int, target bool) error {
		calls++
		if calls == 1 {
			return errors.New("connection timeout")
		}
		return nil
	}

	dueTime := createResp.Task.ExecuteAt
	if n := rt.ProcessDueTasks(dueTime); n != 1 {
		t.Fatalf("expected 1 due task, got %d", n)
	}
	afterAttempt1, err := database.GetScheduledTaskByID(createResp.Task.ID)
	if err != nil {
		t.Fatalf("get task: %v", err)
	}
	if afterAttempt1.Status != "RETRYING" || afterAttempt1.Attempt != 1 || afterAttempt1.ExecuteAt != dueTime+15 {
		t.Fatalf("expected RETRYING at +15s after first failure, got %+v", afterAttempt1)
	}

	// Too early (dueTime + 10s) -> must NOT retry yet
	if n := rt.ProcessDueTasks(dueTime + 10); n != 0 {
		t.Fatalf("expected 0 due tasks before retry delay expires, got %d", n)
	}

	// Retry due at dueTime + 15s -> succeeds!
	if n := rt.ProcessDueTasks(dueTime + 15); n != 1 {
		t.Fatalf("expected 1 retry task due at +15s, got %d", n)
	}
	afterAttempt2, _ := database.GetScheduledTaskByID(createResp.Task.ID)
	if afterAttempt2.Status != "COMPLETED" || afterAttempt2.Attempt != 2 {
		t.Fatalf("expected COMPLETED after retry, got %+v", afterAttempt2)
	}
	for _, n := range sm.GetNotifications() {
		if n.Category == "TASK_FAILED" {
			t.Fatalf("unexpected failure notification when retry succeeded: %+v", n)
		}
	}

	// 3. Case B: Attempt 1 fails AND Retry fails -> status FAILED + TASK_FAILED ERROR notification pushed
	rt.taskRelaySender = func(nodeID string, chID int, target bool) error {
		return errors.New("node unreachable")
	}
	failTask, err := rt.createTaskRecord("Night Timer", "TIMER", 0, "NODE-TEST1", 8, "Relay 8", false, 1000, 60, 2, 15, true)
	if err != nil {
		t.Fatalf("create second task: %v", err)
	}
	rt.ProcessDueTasks(1000) // Attempt 1 fails -> RETRYING at 1015
	mid, _ := database.GetScheduledTaskByID(failTask.ID)
	if mid.Status != "RETRYING" {
		t.Fatalf("expected RETRYING, got %s", mid.Status)
	}
	rt.ProcessDueTasks(1015) // Attempt 2 fails -> FAILED + Notification
	final, _ := database.GetScheduledTaskByID(failTask.ID)
	if final.Status != "FAILED" || final.Attempt != 2 {
		t.Fatalf("expected FAILED after 2 attempts, got %+v", final)
	}

	foundNotif := false
	for _, n := range sm.GetNotifications() {
		if n.Category == "TASK_FAILED" && n.Severity == "ERROR" {
			foundNotif = true
			break
		}
	}
	if !foundNotif {
		t.Fatalf("expected TASK_FAILED ERROR notification after retry failure, got %+v", sm.GetNotifications())
	}
}

func TestSceneTrigger_DelayedActionAndRelayStateTrigger(t *testing.T) {
	rt, database, _ := setupTaskTestRouter(t)

	// Save a Scene with 1 immediate action (Bulb ON) + 1 delayed action (Relay 8 OFF in 1h 44m = 6240s)
	saveBody := map[string]interface{}{
		"name":         "Movie Timer Scene",
		"trigger_type": "SCENE",
		"actions": []map[string]interface{}{
			{"node_id": "NODE-TEST1", "channel_id": 1, "state": true, "delay_sec": 0},
			{"node_id": "NODE-TEST1", "channel_id": 8, "state": false, "delay_sec": 6240},
		},
		"enabled": true,
	}
	raw, _ := json.Marshal(saveBody)
	req := httptest.NewRequest(http.MethodPost, "/api/v1/automations", bytes.NewReader(raw))
	rec := httptest.NewRecorder()
	rt.handleSaveAutomation(rec, req, 0)
	if rec.Code != http.StatusOK {
		t.Fatalf("save scene failed: %s", rec.Body.String())
	}

	// Trigger scene
	trigRec := httptest.NewRecorder()
	rt.handleTriggerAutomation(trigRec, "1", "web_ui")
	if trigRec.Code != http.StatusOK {
		t.Fatalf("trigger scene failed: %s", trigRec.Body.String())
	}
	var trigResp map[string]interface{}
	_ = json.Unmarshal(trigRec.Body.Bytes(), &trigResp)
	if trigResp["executed"] != float64(1) || trigResp["scheduled"] != float64(1) {
		t.Fatalf("expected 1 immediate + 1 scheduled task, got %+v", trigResp)
	}

	tasks, err := database.GetScheduledTasks(20)
	if err != nil || len(tasks) != 1 {
		t.Fatalf("expected 1 scheduled task in SQLite, got len=%d err=%v", len(tasks), err)
	}
	if tasks[0].ChannelID != 8 || tasks[0].TargetState != false || tasks[0].DelaySeconds != 6240 {
		t.Fatalf("unexpected scheduled task record: %+v", tasks[0])
	}

	// Test relay_on trigger rule ("When Main Bulb turns ON -> Relay 8 OFF in 44 min")
	ruleBody := map[string]interface{}{
		"name":         "Bulb Auto Socket OFF",
		"trigger_type": "RULE",
		"conditions": []map[string]interface{}{
			{"type": "relay_on", "node_id": "NODE-TEST1", "channel_id": 1},
		},
		"actions": []map[string]interface{}{
			{"node_id": "NODE-TEST1", "channel_id": 8, "state": false, "delay_sec": 2640},
		},
		"enabled": true,
	}
	rawRule, _ := json.Marshal(ruleBody)
	reqRule := httptest.NewRequest(http.MethodPost, "/api/v1/automations", bytes.NewReader(rawRule))
	recRule := httptest.NewRecorder()
	rt.handleSaveAutomation(recRule, reqRule, 0)

	rt.StartTaskScheduler()
	// Transition channel 1 OFF -> ON should fire relay_on rule
	rt.handleRelayEventTriggers(map[string]interface{}{"node_id": "NODE-TEST1", "channel_id": 1, "new_state": false})
	rt.handleRelayEventTriggers(map[string]interface{}{"node_id": "NODE-TEST1", "channel_id": 1, "new_state": true})

	time.Sleep(30 * time.Millisecond)
	allTasks, _ := database.GetScheduledTasks(20)
	if len(allTasks) != 2 {
		t.Fatalf("expected second scheduled task from relay_on rule, got %d: %+v", len(allTasks), allTasks)
	}
}

func TestEveningOnMorningOff_TimeWindowScheduleAndRetry(t *testing.T) {
	rt, database, sm := setupTaskTestRouter(t)

	// Configure Porch / Main Bulb: Evening ON at 18:30, Morning OFF at 06:30
	winBody := map[string]interface{}{
		"name":         "Porch Night Schedule",
		"trigger_type": "SCHEDULED",
		"conditions": []map[string]interface{}{
			{
				"type":     "time_window",
				"on_time":  "18:30",
				"off_time": "06:30",
				"days":     []string{"fri"},
			},
		},
		"actions": []map[string]interface{}{
			{"node_id": "NODE-TEST1", "channel_id": 1, "state": true},
		},
		"enabled": true,
	}
	rawWin, _ := json.Marshal(winBody)
	req := httptest.NewRequest(http.MethodPost, "/api/v1/automations", bytes.NewReader(rawWin))
	rec := httptest.NewRecorder()
	rt.handleSaveAutomation(rec, req, 0)
	if rec.Code != http.StatusOK {
		t.Fatalf("save time_window failed: %s", rec.Body.String())
	}

	delivered := make([]bool, 0)
	rt.taskRelaySender = func(nodeID string, chID int, target bool) error {
		delivered = append(delivered, target)
		return nil
	}

	// Friday 18:30 -> Must turn ON (true)
	friEvening := time.Date(2026, 12, 11, 18, 30, 0, 0, time.Local) // Dec 11, 2026 is Friday
	rt.evaluateClockAutomations(friEvening)
	if len(delivered) != 1 || !delivered[0] {
		t.Fatalf("expected Friday 18:30 evening ON delivery [true], got %+v", delivered)
	}

	// Thursday 18:30 -> Day filter excludes Thursday, must NOT trigger
	thuEvening := time.Date(2026, 12, 10, 18, 30, 0, 0, time.Local)
	rt.evaluateClockAutomations(thuEvening)
	if len(delivered) != 1 {
		t.Fatalf("expected Thursday 18:30 not to trigger Friday-only schedule, got %+v", delivered)
	}

	// Saturday 06:30 -> Overnight wrap from Friday 18:30 MUST turn OFF (false)
	satMorning := time.Date(2026, 12, 12, 6, 30, 0, 0, time.Local)
	rt.evaluateClockAutomations(satMorning)
	if len(delivered) != 2 || delivered[1] {
		t.Fatalf("expected Saturday 06:30 morning OFF delivery [true, false], got %+v", delivered)
	}

	// Verify offline failure at Morning OFF creates RETRYING task in SQLite and notifies if retry fails
	rt.taskRelaySender = func(nodeID string, chID int, target bool) error {
		return errors.New("porch node offline")
	}
	// Reset minute guard cleanly to simulate another scheduled morning trigger
	sunMorning := time.Date(2026, 12, 13, 6, 30, 0, 0, time.Local)
	_ = database.ToggleAutomation(1, 0)
	// Test Friday-overnight already tested; save an everyday window for Sunday 06:30 test
	dailyBody := map[string]interface{}{
		"name":         "Daily Night Light",
		"trigger_type": "SCHEDULED",
		"conditions": []map[string]interface{}{
			{"type": "time_window", "on_time": "19:00", "off_time": "06:30"},
		},
		"actions": []map[string]interface{}{
			{"node_id": "NODE-TEST1", "channel_id": 8, "state": true},
		},
		"enabled": true,
	}
	rawDaily, _ := json.Marshal(dailyBody)
	rt.handleSaveAutomation(httptest.NewRecorder(), httptest.NewRequest(http.MethodPost, "/api/v1/automations", bytes.NewReader(rawDaily)), 0)
	rt.evaluateClockAutomations(sunMorning) // Attempt 1 fails -> RETRYING at +15s

	tasks, _ := database.GetScheduledTasks(20)
	var retrying *db.ScheduledTaskRecord
	for i := range tasks {
		if tasks[i].Status == "RETRYING" {
			retrying = &tasks[i]
			break
		}
	}
	if retrying == nil || retrying.TargetState != false {
		t.Fatalf("expected failed morning OFF schedule to enter RETRYING queue, got %+v", tasks)
	}
	rt.ProcessDueTasks(sunMorning.Unix() + 15) // Attempt 2 fails -> TASK_FAILED notification
	foundErr := false
	for _, n := range sm.GetNotifications() {
		if n.Category == "TASK_FAILED" {
			foundErr = true
			break
		}
	}
	if !foundErr {
		t.Fatalf("expected TASK_FAILED alert when morning OFF retry fails")
	}
}

