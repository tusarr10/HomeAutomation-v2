package httpapi

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"smarthome-edge/internal/db"
	"smarthome-edge/internal/state"
)

type triggerEngineState struct {
	mu              sync.Mutex
	started         bool
	stopCh          chan struct{}
	lastClockMinKey string
	lastRelayStates map[string]bool
	lastRuleFired   map[int]int64
}

// enqueueOrExecuteAction executes an automation/scene action immediately when delay_sec == 0,
// or persists a scheduled pending task on the relay server when delay_sec > 0.
func (rt *Router) dispatchAutomationActions(sourceType string, sourceID int, sourceName string, actions []interface{}) (immediateCount int, scheduledCount int) {
	nowUnix := time.Now().Unix()

	for _, rawAct := range actions {
		actMap, ok := rawAct.(map[string]interface{})
		if !ok {
			continue
		}

		delaySec := parseActionDelaySeconds(actMap)
		nodeID, _ := actMap["node_id"].(string)
		if nodeID == "" {
			nodeID, _ = actMap["nodeId"].(string)
		}

		chID := parseIntAny(actMap["channel_id"])
		if chID == 0 {
			chID = parseIntAny(actMap["channelId"])
		}

		targetState, hasState := parseTargetBoolState(actMap)
		if !hasState {
			continue
		}

		roomName, _ := actMap["room"].(string)

		// Room-wide target -> expand to each actuator channel in that room when delayed, or broadcast immediately
		if roomName != "" && nodeID == "" {
			if delaySec <= 0 {
				cmds := rt.sm.BroadcastRelays(targetState, roomName)
				immediateCount += len(cmds)
				continue
			}
			for _, n := range rt.sm.GetAllNodes() {
				for _, ch := range n.Channels {
					if strings.EqualFold(strings.TrimSpace(ch.Room), strings.TrimSpace(roomName)) {
						chNum := ch.ChannelID
						if chNum == 0 {
							chNum = ch.ID
						}
						if _, err := rt.createTaskRecord(sourceName, sourceType, sourceID, n.NodeID, chNum, ch.Name, targetState, nowUnix+int64(delaySec), delaySec, 2, 15, true); err == nil {
							scheduledCount++
						}
					}
				}
			}
			continue
		}

		if nodeID == "" || chID <= 0 {
			continue
		}

		if delaySec <= 0 {
			if _, err := rt.sm.SetChannelState(nodeID, chID, targetState); err == nil {
				immediateCount++
			}
			continue
		}

		chName := rt.lookupRelayDisplayName(nodeID, chID)
		if _, err := rt.createTaskRecord(sourceName, sourceType, sourceID, nodeID, chID, chName, targetState, nowUnix+int64(delaySec), delaySec, 2, 15, true); err == nil {
			scheduledCount++
		}
	}

	return immediateCount, scheduledCount
}

func parseActionDelaySeconds(m map[string]interface{}) int {
	if v := parseIntAny(m["delay_sec"]); v > 0 {
		return v
	}
	if v := parseIntAny(m["delaySec"]); v > 0 {
		return v
	}
	if v := parseIntAny(m["delay_seconds"]); v > 0 {
		return v
	}
	hrs := parseIntAny(m["delay_hours"])
	mins := parseIntAny(m["delay_minutes"])
	if hrs > 0 || mins > 0 {
		return hrs*3600 + mins*60
	}
	return 0
}

func parseIntAny(v interface{}) int {
	switch val := v.(type) {
	case float64:
		return int(val)
	case int:
		return val
	case int64:
		return int(val)
	case string:
		n, _ := strconv.Atoi(strings.TrimSpace(val))
		return n
	default:
		return 0
	}
}

func parseFloatAny(v interface{}) (float64, bool) {
	switch val := v.(type) {
	case float64:
		return val, true
	case int:
		return float64(val), true
	case int64:
		return float64(val), true
	case string:
		f, err := strconv.ParseFloat(strings.TrimSpace(val), 64)
		return f, err == nil
	default:
		return 0, false
	}
}

func parseTargetBoolState(actMap map[string]interface{}) (bool, bool) {
	if v, ok := actMap["state"].(bool); ok {
		return v, true
	}
	if v, ok := actMap["state"].(float64); ok {
		return v > 0, true
	}
	if actStr, ok := actMap["action"].(string); ok {
		low := strings.ToLower(strings.TrimSpace(actStr))
		if strings.Contains(low, "off") || low == "false" || low == "0" {
			return false, true
		}
		if strings.Contains(low, "on") || low == "true" || low == "1" {
			return true, true
		}
	}
	return false, false
}

func (rt *Router) lookupRelayDisplayName(nodeID string, chID int) string {
	if node, ok := rt.sm.GetNode(nodeID); ok && node != nil {
		for _, c := range node.Channels {
			cNum := c.ChannelID
			if cNum == 0 {
				cNum = c.ID
			}
			if cNum == chID && strings.TrimSpace(c.Name) != "" {
				return c.Name
			}
		}
	}
	return fmt.Sprintf("Relay %d", chID)
}

func formatDurationShort(sec int) string {
	if sec < 60 {
		return fmt.Sprintf("%ds", sec)
	}
	hrs := sec / 3600
	mins := (sec % 3600) / 60
	rem := sec % 60
	if hrs > 0 && mins > 0 {
		return fmt.Sprintf("%dh %dm", hrs, mins)
	}
	if hrs > 0 {
		return fmt.Sprintf("%dh", hrs)
	}
	if rem > 0 && mins < 5 {
		return fmt.Sprintf("%dm %ds", mins, rem)
	}
	return fmt.Sprintf("%dm", mins)
}

func (rt *Router) createTaskRecord(
	titlePrefix, sourceType string, sourceID int,
	nodeID string, chID int, chName string,
	targetState bool, executeAt int64, delaySec int,
	maxAttempts int, retryDelaySec int, notifyOnFail bool,
) (*db.ScheduledTaskRecord, error) {
	if rt.database == nil {
		return nil, fmt.Errorf("database unavailable")
	}
	stateWord := "OFF"
	if targetState {
		stateWord = "ON"
	}
	if strings.TrimSpace(chName) == "" {
		chName = rt.lookupRelayDisplayName(nodeID, chID)
	}
	title := fmt.Sprintf("%s -> %s", chName, stateWord)
	if strings.TrimSpace(titlePrefix) != "" && !strings.EqualFold(titlePrefix, chName) {
		title = fmt.Sprintf("%s: %s", titlePrefix, title)
	}

	// Deduplicate identical active automation task so repeated triggers refresh timer cleanly
	if sourceType == "AUTOMATION" && sourceID > 0 {
		if existing, err := rt.database.FindActiveTaskForTarget(sourceType, sourceID, nodeID, chID, targetState); err == nil && existing != nil {
			existing.ExecuteAt = executeAt
			existing.Attempt = 0
			existing.Status = "PENDING"
			existing.LastError = ""
			_ = rt.database.UpdateScheduledTask(existing)
			rt.sm.EmitLiveEvent("task_update", map[string]interface{}{"action": "updated", "task": existing})
			return existing, nil
		}
	}

	rec := &db.ScheduledTaskRecord{
		Title:         title,
		SourceType:    sourceType,
		SourceID:      sourceID,
		NodeID:        nodeID,
		ChannelID:     chID,
		TargetState:   targetState,
		ExecuteAt:     executeAt,
		DelaySeconds:  delaySec,
		Attempt:       0,
		MaxAttempts:   maxAttempts,
		RetryDelaySec: retryDelaySec,
		Status:        "PENDING",
		NotifyOnFail:  notifyOnFail,
	}
	if _, err := rt.database.CreateScheduledTask(rec); err != nil {
		return nil, err
	}

	rt.sm.EmitLiveEvent("task_update", map[string]interface{}{"action": "created", "task": rec})
	return rec, nil
}

// deliverTaskToNode verifies node connectivity / HTTP delivery before marking a task succeeded.
func (rt *Router) deliverTaskToNode(nodeID string, channelID int, targetState bool) error {
	if rt.taskRelaySender != nil {
		return rt.taskRelaySender(nodeID, channelID, targetState)
	}

	node, ok := rt.sm.GetNode(nodeID)
	if !ok || node == nil {
		return fmt.Errorf("node %s not registered", nodeID)
	}

	ip := strings.TrimSpace(node.IP)
	if ip != "" && ip != "127.0.0.1" && ip != "0.0.0.0" {
		u, p := node.GetCredentials()
		if u == "" {
			u = "admin"
		}
		if p == "" {
			p = "admin"
		}
		payload, err := json.Marshal(map[string]interface{}{
			"id":     channelID,
			"state":  targetState,
			"action": "setState",
		})
		if err != nil {
			return err
		}
		client := rt.pollHTTP
		if client == nil {
			client = &http.Client{Timeout: 2500 * time.Millisecond}
		}
		url := fmt.Sprintf("http://%s/api/gpio/state", ip)
		req, reqErr := http.NewRequest(http.MethodPost, url, bytes.NewReader(payload))
		if reqErr != nil {
			return reqErr
		}
		req.Header.Set("Content-Type", "application/json")
		req.SetBasicAuth(u, p)

		resp, postErr := client.Do(req)
		if postErr != nil {
			return fmt.Errorf("node %s (%s) unreachable: %w", nodeID, ip, postErr)
		}
		_ = resp.Body.Close()
		if resp.StatusCode >= 400 {
			return fmt.Errorf("node %s returned HTTP %d", nodeID, resp.StatusCode)
		}

		// Sync local state, spool & central server
		if _, err := rt.sm.SetChannelState(nodeID, channelID, targetState); err != nil {
			return err
		}
		if rt.syncer != nil {
			rt.syncer.ForwardRelayCommand(nodeID, channelID, "setState", targetState)
		}
		return nil
	}

	// Headless / TCP-only node fallback: require live online heartbeat
	if !node.IsOnline {
		return fmt.Errorf("node %s is offline", nodeID)
	}
	if _, err := rt.sm.SetChannelState(nodeID, channelID, targetState); err != nil {
		return err
	}
	if rt.syncer != nil {
		rt.syncer.ForwardRelayCommand(nodeID, channelID, "setState", targetState)
	}
	return nil
}

// ExecuteScheduledTask runs a single scheduled task, automatically scheduling 1 retry on first failure,
// and firing an ERROR notification if delivery fails again on retry.
func (rt *Router) ExecuteScheduledTask(t *db.ScheduledTaskRecord, nowUnix int64) {
	if t == nil || rt.database == nil {
		return
	}
	if nowUnix <= 0 {
		nowUnix = time.Now().Unix()
	}

	t.Attempt++
	err := rt.deliverTaskToNode(t.NodeID, t.ChannelID, t.TargetState)
	nowStr := time.Now().UTC().Format(time.RFC3339)

	stateWord := "OFF"
	if t.TargetState {
		stateWord = "ON"
	}

	if err == nil {
		t.Status = "COMPLETED"
		t.LastError = ""
		t.CompletedAt = nowStr
		_ = rt.database.UpdateScheduledTask(t)
		rt.database.PruneOldScheduledTasks(60)

		rt.database.LogSystemEvent(t.NodeID, "TASK_COMPLETED", "INFO",
			fmt.Sprintf("Scheduled task '%s' executed (CH%d -> %s on attempt %d)", t.Title, t.ChannelID, stateWord, t.Attempt))
		rt.sm.EmitLiveEvent("task_update", map[string]interface{}{"action": "completed", "task": t})
		return
	}

	t.LastError = err.Error()
	if t.Attempt < t.MaxAttempts {
		retrySec := t.RetryDelaySec
		if retrySec <= 0 {
			retrySec = 15
		}
		t.Status = "RETRYING"
		t.ExecuteAt = nowUnix + int64(retrySec)
		_ = rt.database.UpdateScheduledTask(t)

		rt.database.LogSystemEvent(t.NodeID, "TASK_RETRYING", "WARNING",
			fmt.Sprintf("Task '%s' failed (%s) — retrying in %ds (attempt %d/%d)", t.Title, t.LastError, retrySec, t.Attempt, t.MaxAttempts))
		rt.sm.EmitLiveEvent("task_update", map[string]interface{}{"action": "retrying", "task": t})
		return
	}

	// Retry also failed -> mark FAILED and push notification to Web + Android
	t.Status = "FAILED"
	t.CompletedAt = nowStr
	_ = rt.database.UpdateScheduledTask(t)
	rt.database.PruneOldScheduledTasks(60)

	rt.database.LogSystemEvent(t.NodeID, "TASK_FAILED", "ERROR",
		fmt.Sprintf("Scheduled task '%s' failed after %d attempts: %s", t.Title, t.Attempt, t.LastError))

	if t.NotifyOnFail {
		title := fmt.Sprintf("Task Failed: %s", t.Title)
		msg := fmt.Sprintf("Could not switch %s CH%d %s after %d attempts: %s", t.NodeID, t.ChannelID, stateWord, t.Attempt, t.LastError)
		meta := map[string]interface{}{
			"eventType":  "task_failed",
			"task_id":    t.ID,
			"node_id":    t.NodeID,
			"channel_id": t.ChannelID,
			"target":     stateWord,
			"attempts":   t.Attempt,
			"error":      t.LastError,
		}
		rt.sm.AddNotificationWithMeta(title, msg, "ERROR", "TASK_FAILED", meta)
		if rt.spool != nil {
			_, _ = rt.spool.Push("TASK_FAILED", t.NodeID, meta)
		}
	}

	rt.sm.EmitLiveEvent("task_update", map[string]interface{}{"action": "failed", "task": t})
}

// ProcessDueTasks executes all tasks due at nowUnix. Exported for deterministic unit testing.
func (rt *Router) ProcessDueTasks(nowUnix int64) int {
	if rt.database == nil {
		return 0
	}
	due, err := rt.database.GetDueScheduledTasks(nowUnix)
	if err != nil || len(due) == 0 {
		return 0
	}
	for i := range due {
		task := due[i]
		rt.ExecuteScheduledTask(&task, nowUnix)
	}
	return len(due)
}

// StartTaskScheduler launches the lightweight background scheduler & trigger evaluator.
func (rt *Router) StartTaskScheduler() {
	rt.trig.mu.Lock()
	if rt.trig.started {
		rt.trig.mu.Unlock()
		return
	}
	rt.trig.started = true
	rt.trig.stopCh = make(chan struct{})
	if rt.trig.lastRelayStates == nil {
		rt.trig.lastRelayStates = make(map[string]bool)
	}
	if rt.trig.lastRuleFired == nil {
		rt.trig.lastRuleFired = make(map[int]int64)
	}
	// Seed initial relay states so startup doesn't false-trigger relay_on rules
	for _, n := range rt.sm.GetAllNodes() {
		for _, ch := range n.Channels {
			chNum := ch.ChannelID
			if chNum == 0 {
				chNum = ch.ID
			}
			rt.trig.lastRelayStates[fmt.Sprintf("%s:%d", n.NodeID, chNum)] = ch.State
		}
	}
	stopCh := rt.trig.stopCh
	rt.trig.mu.Unlock()

	// Hook live relay & sensor events from StateManager
	rt.sm.AddListener(func(eventType string, data interface{}) {
		switch eventType {
		case "relay_state_confirmed":
			if m, ok := data.(map[string]interface{}); ok {
				rt.handleRelayEventTriggers(m)
			}
		case "telemetry_update":
			if m, ok := data.(map[string]interface{}); ok {
				rt.handleSensorEventTriggers(m)
			}
		}
	})

	go func() {
		ticker := time.NewTicker(1 * time.Second)
		defer ticker.Stop()
		log.Println("[Task Scheduler] Started pending-task queue & automation trigger loop (1s interval)")
		for {
			select {
			case <-stopCh:
				return
			case now := <-ticker.C:
				rt.ProcessDueTasks(now.Unix())
				rt.evaluateClockAutomations(now)
			}
		}
	}()
}

// StopTaskScheduler stops the background scheduler goroutine cleanly.
func (rt *Router) StopTaskScheduler() {
	rt.trig.mu.Lock()
	if rt.trig.started && rt.trig.stopCh != nil {
		close(rt.trig.stopCh)
		rt.trig.started = false
	}
	rt.trig.mu.Unlock()
}

func (rt *Router) evaluateClockAutomations(now time.Time) {
	if rt.database == nil {
		return
	}
	minKey := now.Format("2006-01-02 15:04")
	hhmm := now.Format("15:04")

	rt.trig.mu.Lock()
	if rt.trig.lastClockMinKey == minKey {
		rt.trig.mu.Unlock()
		return
	}
	rt.trig.lastClockMinKey = minKey
	rt.trig.mu.Unlock()

	autos, err := rt.database.GetAllAutomations()
	if err != nil {
		return
	}
	nowUnix := now.Unix()
	for _, a := range autos {
		if a.Enabled == 0 {
			continue
		}
		matched, forcedState := matchClockConditions(a.Conditions, now, hhmm)
		if !matched {
			continue
		}
		_ = rt.database.IncrementAutomationExecution(a.ID)
		if forcedState != nil {
			rt.dispatchWindowActionsWithRetry(a.ID, a.Name, a.Actions, *forcedState, nowUnix)
		} else {
			rt.dispatchWindowActionsWithRetryDirect(a.ID, a.Name, a.Actions, nowUnix)
		}
	}
}

func (rt *Router) dispatchWindowActionsWithRetry(ruleID int, ruleName string, actions []interface{}, targetState bool, nowUnix int64) {
	override := make([]interface{}, 0, len(actions))
	for _, rawAct := range actions {
		actMap, ok := rawAct.(map[string]interface{})
		if !ok {
			continue
		}
		cp := make(map[string]interface{}, len(actMap)+1)
		for k, v := range actMap {
			cp[k] = v
		}
		cp["state"] = targetState
		override = append(override, cp)
	}
	rt.dispatchWindowActionsWithRetryDirect(ruleID, ruleName, override, nowUnix)
}

func (rt *Router) dispatchWindowActionsWithRetryDirect(ruleID int, ruleName string, actions []interface{}, nowUnix int64) {
	for _, rawAct := range actions {
		actMap, ok := rawAct.(map[string]interface{})
		if !ok {
			continue
		}
		delaySec := parseActionDelaySeconds(actMap)
		targetState, hasState := parseTargetBoolState(actMap)
		if !hasState {
			continue
		}
		nodeID, _ := actMap["node_id"].(string)
		if nodeID == "" {
			nodeID, _ = actMap["nodeId"].(string)
		}
		chID := parseIntAny(actMap["channel_id"])
		if chID == 0 {
			chID = parseIntAny(actMap["channelId"])
		}
		roomName, _ := actMap["room"].(string)

		runTarget := func(nid string, cid int, cname string) {
			execAt := nowUnix + int64(delaySec)
			rec, err := rt.createTaskRecord(ruleName, "SCHEDULED", ruleID, nid, cid, cname, targetState, execAt, delaySec, 2, 15, true)
			if err == nil && rec != nil && delaySec <= 0 {
				rt.ExecuteScheduledTask(rec, nowUnix)
			}
		}

		if roomName != "" && nodeID == "" {
			for _, n := range rt.sm.GetAllNodes() {
				for _, ch := range n.Channels {
					if strings.EqualFold(strings.TrimSpace(ch.Room), strings.TrimSpace(roomName)) {
						cNum := ch.ChannelID
						if cNum == 0 {
							cNum = ch.ID
						}
						runTarget(n.NodeID, cNum, ch.Name)
					}
				}
			}
			continue
		}
		if nodeID != "" && chID > 0 {
			runTarget(nodeID, chID, rt.lookupRelayDisplayName(nodeID, chID))
		}
	}
}

func matchesDayFilter(daysRaw interface{}, checkTime time.Time) bool {
	if daysRaw == nil {
		return true
	}
	var allowed []string
	switch v := daysRaw.(type) {
	case []interface{}:
		for _, item := range v {
			s := strings.ToLower(strings.TrimSpace(fmt.Sprint(item)))
			if s != "" && s != "<nil>" {
				allowed = append(allowed, s)
			}
		}
	case []string:
		for _, item := range v {
			s := strings.ToLower(strings.TrimSpace(item))
			if s != "" {
				allowed = append(allowed, s)
			}
		}
	case string:
		low := strings.ToLower(strings.TrimSpace(v))
		if low == "" || low == "all" || low == "daily" || low == "everyday" {
			return true
		}
		if low == "weekdays" {
			wd := checkTime.Weekday()
			return wd >= time.Monday && wd <= time.Friday
		}
		if low == "weekends" {
			wd := checkTime.Weekday()
			return wd == time.Saturday || wd == time.Sunday
		}
		for _, part := range strings.Split(low, ",") {
			if p := strings.TrimSpace(part); p != "" {
				allowed = append(allowed, p)
			}
		}
	}
	if len(allowed) == 0 {
		return true
	}
	todayShort := strings.ToLower(checkTime.Weekday().String()[:3])
	todayFull := strings.ToLower(checkTime.Weekday().String())
	for _, d := range allowed {
		if d == "all" || d == "daily" || d == "everyday" || d == todayShort || d == todayFull {
			return true
		}
		if d == "weekdays" && checkTime.Weekday() >= time.Monday && checkTime.Weekday() <= time.Friday {
			return true
		}
		if d == "weekends" && (checkTime.Weekday() == time.Saturday || checkTime.Weekday() == time.Sunday) {
			return true
		}
	}
	return false
}

func matchClockConditions(conditions []interface{}, now time.Time, hhmm string) (bool, *bool) {
	for _, raw := range conditions {
		m, ok := raw.(map[string]interface{})
		if !ok {
			continue
		}
		typ := strings.ToLower(strings.TrimSpace(fmt.Sprint(m["type"])))
		if typ == "time_window" || typ == "schedule_window" || typ == "evening_morning" {
			onTime := strings.TrimSpace(fmt.Sprint(m["on_time"]))
			offTime := strings.TrimSpace(fmt.Sprint(m["off_time"]))
			if onTime == "<nil>" {
				onTime = ""
			}
			if offTime == "<nil>" {
				offTime = ""
			}
			if onTime != "" && onTime == hhmm && matchesDayFilter(m["days"], now) {
				b := true
				return true, &b
			}
			if offTime != "" && offTime == hhmm {
				// For overnight schedules (e.g. 18:30 -> 06:30), allow yesterday's day filter to turn it OFF this morning
				checkDate := now
				if onTime != "" && offTime < onTime {
					checkDate = now.Add(-24 * time.Hour)
				}
				if matchesDayFilter(m["days"], checkDate) || matchesDayFilter(m["days"], now) {
					b := false
					return true, &b
				}
			}
			continue
		}

		if typ != "time" && typ != "daily" && typ != "clock" {
			continue
		}
		val := strings.TrimSpace(fmt.Sprint(m["value"]))
		if val == hhmm && matchesDayFilter(m["days"], now) {
			return true, nil
		}
	}
	return false, nil
}

func (rt *Router) handleRelayEventTriggers(m map[string]interface{}) {
	if rt.database == nil {
		return
	}
	nodeID, _ := m["node_id"].(string)
	if nodeID == "" {
		nodeID, _ = m["nodeId"].(string)
	}
	chID := parseIntAny(m["channel_id"])
	if chID == 0 {
		chID = parseIntAny(m["channelId"])
	}
	if nodeID == "" || chID <= 0 {
		return
	}
	newState, hasState := parseTargetBoolState(m)
	if !hasState {
		if ns, ok := m["new_state"].(bool); ok {
			newState = ns
			hasState = true
		}
	}
	if !hasState {
		return
	}

	key := fmt.Sprintf("%s:%d", nodeID, chID)
	rt.trig.mu.Lock()
	prev, existed := rt.trig.lastRelayStates[key]
	rt.trig.lastRelayStates[key] = newState
	rt.trig.mu.Unlock()
	if existed && prev == newState {
		return // No actual edge transition
	}

	autos, err := rt.database.GetAllAutomations()
	if err != nil {
		return
	}
	nowUnix := time.Now().Unix()

	for _, a := range autos {
		if a.Enabled == 0 {
			continue
		}
		if ruleMatchesRelayEvent(a.Conditions, nodeID, chID, newState) {
			rt.trig.mu.Lock()
			lastFired := rt.trig.lastRuleFired[a.ID]
			if nowUnix-lastFired < 2 {
				rt.trig.mu.Unlock()
				continue
			}
			rt.trig.lastRuleFired[a.ID] = nowUnix
			rt.trig.mu.Unlock()

			_ = rt.database.IncrementAutomationExecution(a.ID)
			rt.dispatchAutomationActions("AUTOMATION", a.ID, a.Name, a.Actions)
		}
	}
}

func ruleMatchesRelayEvent(conditions []interface{}, nodeID string, chID int, newState bool) bool {
	for _, raw := range conditions {
		m, ok := raw.(map[string]interface{})
		if !ok {
			continue
		}
		typ := strings.ToLower(strings.TrimSpace(fmt.Sprint(m["type"])))
		if typ != "relay_on" && typ != "relay_off" && typ != "relay_state" {
			continue
		}
		wantState := typ == "relay_on"
		if typ == "relay_state" {
			st, has := parseTargetBoolState(m)
			if !has {
				continue
			}
			wantState = st
		}
		if wantState != newState {
			continue
		}

		cNode := strings.TrimSpace(fmt.Sprint(m["node_id"]))
		if cNode == "" || cNode == "<nil>" {
			val := strings.TrimSpace(fmt.Sprint(m["value"]))
			if strings.Contains(val, ":") {
				parts := strings.SplitN(val, ":", 2)
				cNode = parts[0]
				if parseIntAny(parts[1]) != chID {
					continue
				}
			}
		} else {
			cCh := parseIntAny(m["channel_id"])
			if cCh != chID {
				continue
			}
		}
		if cNode == nodeID {
			return true
		}
	}
	return false
}

func (rt *Router) handleSensorEventTriggers(m map[string]interface{}) {
	if rt.database == nil {
		return
	}
	rawSensors, ok := m["sensors"].([]state.Sensor)
	if !ok || len(rawSensors) == 0 {
		return
	}
	nodeID, _ := m["node_id"].(string)
	autos, err := rt.database.GetAllAutomations()
	if err != nil {
		return
	}
	nowUnix := time.Now().Unix()

	for _, a := range autos {
		if a.Enabled == 0 {
			continue
		}
		if ruleMatchesSensors(a.Conditions, nodeID, rawSensors) {
			rt.trig.mu.Lock()
			lastFired := rt.trig.lastRuleFired[a.ID]
			if nowUnix-lastFired < 30 {
				rt.trig.mu.Unlock()
				continue
			}
			rt.trig.lastRuleFired[a.ID] = nowUnix
			rt.trig.mu.Unlock()

			_ = rt.database.IncrementAutomationExecution(a.ID)
			rt.dispatchAutomationActions("SENSOR", a.ID, a.Name, a.Actions)
		}
	}
}

func ruleMatchesSensors(conditions []interface{}, nodeID string, sensors []state.Sensor) bool {
	for _, raw := range conditions {
		m, ok := raw.(map[string]interface{})
		if !ok {
			continue
		}
		typ := strings.ToLower(strings.TrimSpace(fmt.Sprint(m["type"])))
		if typ != "motion" && typ != "sensor" && typ != "voltage" && typ != "temp" {
			continue
		}
		if condNode := strings.TrimSpace(fmt.Sprint(m["node_id"])); condNode != "" && condNode != "<nil>" && condNode != nodeID {
			continue
		}
		op := strings.ToLower(strings.TrimSpace(fmt.Sprint(m["op"])))
		thresh, hasThresh := parseFloatAny(m["value"])

		for _, s := range sensors {
			stLower := strings.ToLower(s.Type + " " + s.Name)
			if typ == "motion" && (strings.Contains(stLower, "motion") || strings.Contains(stLower, "pir")) {
				if s.Value > 0 {
					return true
				}
				continue
			}
			if !hasThresh {
				continue
			}
			if (typ == "voltage" && !strings.Contains(stLower, "volt")) ||
				(typ == "temp" && !strings.Contains(stLower, "temp")) {
				continue
			}
			if op == "lt" || op == "<" {
				if s.Value < thresh {
					return true
				}
			} else if s.Value > thresh {
				return true
			}
		}
	}
	return false
}

// enqueueTimerRuleIfNeeded schedules tasks immediately when a timer rule is saved with delay_sec > 0.
func (rt *Router) enqueueTimerRuleIfNeeded(rec *db.AutomationRecord) int {
	if rec == nil || rec.Enabled == 0 || rt.database == nil {
		return 0
	}
	baseDelay := 0
	for _, raw := range rec.Conditions {
		m, ok := raw.(map[string]interface{})
		if !ok {
			continue
		}
		typ := strings.ToLower(strings.TrimSpace(fmt.Sprint(m["type"])))
		if typ == "timer" {
			if d := parseActionDelaySeconds(m); d > 0 {
				baseDelay = d
				break
			}
			if v := parseIntAny(m["value"]); v > 0 {
				baseDelay = v
				break
			}
		}
	}
	if baseDelay <= 0 {
		return 0
	}
	// Clone actions with combined delay so dispatchAutomationActions persists them as pending tasks
	delayedActions := make([]interface{}, 0, len(rec.Actions))
	for _, rawAct := range rec.Actions {
		actMap, ok := rawAct.(map[string]interface{})
		if !ok {
			continue
		}
		cp := make(map[string]interface{}, len(actMap)+1)
		for k, v := range actMap {
			cp[k] = v
		}
		cp["delay_sec"] = baseDelay + parseActionDelaySeconds(actMap)
		delayedActions = append(delayedActions, cp)
	}
	_, scheduled := rt.dispatchAutomationActions("TIMER", rec.ID, rec.Name, delayedActions)
	return scheduled
}

// HandleTasksAPI handles /api/v1/tasks* REST endpoints.
func (rt *Router) handleTasksRoutes(w http.ResponseWriter, r *http.Request, path string) bool {
	if path == "/api/v1/tasks" && r.Method == http.MethodGet {
		rt.handleGetTasks(w, r)
		return true
	}
	if path == "/api/v1/tasks" && r.Method == http.MethodPost {
		rt.handleCreateTask(w, r)
		return true
	}
	if path == "/api/v1/tasks/clear" && r.Method == http.MethodDelete {
		rt.handleClearTasks(w, r)
		return true
	}
	if strings.HasPrefix(path, "/api/v1/tasks/") && strings.HasSuffix(path, "/run") && r.Method == http.MethodPost {
		parts := strings.Split(strings.Trim(path, "/"), "/")
		if len(parts) >= 4 {
			rt.handleRunTaskNow(w, r, parts[3])
			return true
		}
	}
	if strings.HasPrefix(path, "/api/v1/tasks/") && (r.Method == http.MethodDelete || (strings.HasSuffix(path, "/cancel") && r.Method == http.MethodPost)) {
		parts := strings.Split(strings.Trim(path, "/"), "/")
		if len(parts) >= 4 {
			rt.handleDeleteTask(w, r, parts[3])
			return true
		}
	}
	return false
}

func (rt *Router) handleGetTasks(w http.ResponseWriter, _ *http.Request) {
	tasks := make([]db.ScheduledTaskRecord, 0)
	if rt.database != nil {
		if list, err := rt.database.GetScheduledTasks(120); err == nil && list != nil {
			tasks = list
		}
	}
	pendingCount := 0
	retryingCount := 0
	failedCount := 0
	completedCount := 0
	for _, t := range tasks {
		switch t.Status {
		case "PENDING":
			pendingCount++
		case "RETRYING":
			retryingCount++
		case "FAILED":
			failedCount++
		case "COMPLETED":
			completedCount++
		}
	}
	sendJSON(w, http.StatusOK, map[string]interface{}{
		"success":         true,
		"tasks":           tasks,
		"nowEpoch":        time.Now().Unix(),
		"pending_count":   pendingCount,
		"retrying_count":  retryingCount,
		"failed_count":    failedCount,
		"completed_count": completedCount,
	})
}

func (rt *Router) handleCreateTask(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Title         string      `json:"title"`
		SourceType    string      `json:"source_type"`
		SourceID      int         `json:"source_id"`
		NodeID        string      `json:"node_id"`
		ChannelID     int         `json:"channel_id"`
		State         interface{} `json:"state"`
		DelaySeconds  int         `json:"delay_seconds"`
		DelaySec      int         `json:"delay_sec"`
		DelayMinutes  int         `json:"delay_minutes"`
		DelayHours    int         `json:"delay_hours"`
		ExecuteAt     int64       `json:"execute_at"`
		ExecuteAtTime string      `json:"execute_at_time"` // optional "HH:MM"
		MaxAttempts   int         `json:"max_attempts"`
		RetryDelaySec int         `json:"retry_delay_sec"`
		NotifyOnFail  *bool       `json:"notify_on_fail"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 32*1024)).Decode(&body); err != nil {
		sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "Invalid JSON body"})
		return
	}
	if body.NodeID == "" || body.ChannelID <= 0 {
		sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "node_id and channel_id are required"})
		return
	}

	targetState := false
	if v, ok := body.State.(bool); ok {
		targetState = v
	} else if v, ok := body.State.(float64); ok {
		targetState = v > 0
	} else if s, ok := body.State.(string); ok {
		low := strings.ToLower(strings.TrimSpace(s))
		targetState = low == "on" || low == "true" || low == "1"
	}

	now := time.Now()
	delaySec := body.DelaySeconds
	if delaySec <= 0 {
		delaySec = body.DelaySec
	}
	if delaySec <= 0 && (body.DelayHours > 0 || body.DelayMinutes > 0) {
		delaySec = body.DelayHours*3600 + body.DelayMinutes*60
	}

	executeAt := body.ExecuteAt
	if executeAt <= 0 && strings.TrimSpace(body.ExecuteAtTime) != "" {
		if parsed, err := time.ParseInLocation("15:04", strings.TrimSpace(body.ExecuteAtTime), time.Local); err == nil {
			cand := time.Date(now.Year(), now.Month(), now.Day(), parsed.Hour(), parsed.Minute(), 0, 0, time.Local)
			if !cand.After(now) {
				cand = cand.Add(24 * time.Hour)
			}
			executeAt = cand.Unix()
			delaySec = int(executeAt - now.Unix())
		}
	}
	if executeAt <= 0 {
		if delaySec <= 0 {
			delaySec = 60
		}
		executeAt = now.Unix() + int64(delaySec)
	}

	maxAtt := body.MaxAttempts
	if maxAtt <= 0 {
		maxAtt = 2
	}
	retrySec := body.RetryDelaySec
	if retrySec <= 0 {
		retrySec = 15
	}
	notifyFail := true
	if body.NotifyOnFail != nil {
		notifyFail = *body.NotifyOnFail
	}
	srcType := body.SourceType
	if srcType == "" {
		srcType = "TIMER"
	}

	chName := rt.lookupRelayDisplayName(body.NodeID, body.ChannelID)
	rec, err := rt.createTaskRecord(body.Title, srcType, body.SourceID, body.NodeID, body.ChannelID, chName, targetState, executeAt, delaySec, maxAtt, retrySec, notifyFail)
	if err != nil {
		sendJSON(w, http.StatusInternalServerError, map[string]interface{}{"success": false, "error": err.Error()})
		return
	}
	sendJSON(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"task":    rec,
		"message": fmt.Sprintf("Scheduled %s for %s", rec.Title, formatDurationShort(delaySec)),
	})
}

func (rt *Router) handleRunTaskNow(w http.ResponseWriter, _ *http.Request, idStr string) {
	id, err := strconv.ParseInt(idStr, 10, 64)
	if err != nil || id <= 0 || rt.database == nil {
		sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "Invalid task ID"})
		return
	}
	t, err := rt.database.GetScheduledTaskByID(id)
	if err != nil || t == nil {
		sendJSON(w, http.StatusNotFound, map[string]interface{}{"success": false, "error": "Task not found"})
		return
	}
	// Reset max attempts headroom if user manually re-runs a previously failed task
	if t.Status == "FAILED" {
		t.Attempt = 0
	}
	rt.ExecuteScheduledTask(t, time.Now().Unix())
	sendJSON(w, http.StatusOK, map[string]interface{}{
		"success": t.Status == "COMPLETED",
		"task":    t,
		"message": fmt.Sprintf("Task %s -> %s", t.Title, t.Status),
	})
}

func (rt *Router) handleDeleteTask(w http.ResponseWriter, _ *http.Request, idStr string) {
	id, err := strconv.ParseInt(idStr, 10, 64)
	if err != nil || id <= 0 || rt.database == nil {
		sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "Invalid task ID"})
		return
	}
	if err := rt.database.DeleteScheduledTask(id); err != nil {
		sendJSON(w, http.StatusInternalServerError, map[string]interface{}{"success": false, "error": err.Error()})
		return
	}
	rt.sm.EmitLiveEvent("task_update", map[string]interface{}{"action": "deleted", "id": id})
	sendJSON(w, http.StatusOK, map[string]interface{}{"success": true})
}

func (rt *Router) handleClearTasks(w http.ResponseWriter, _ *http.Request) {
	if rt.database == nil {
		sendJSON(w, http.StatusOK, map[string]interface{}{"success": true, "deleted": 0})
		return
	}
	n, err := rt.database.ClearFinishedScheduledTasks()
	if err != nil {
		sendJSON(w, http.StatusInternalServerError, map[string]interface{}{"success": false, "error": err.Error()})
		return
	}
	rt.sm.EmitLiveEvent("task_update", map[string]interface{}{"action": "cleared"})
	sendJSON(w, http.StatusOK, map[string]interface{}{"success": true, "deleted": n})
}
