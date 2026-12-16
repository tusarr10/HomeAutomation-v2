package state

import (
	"fmt"
	"math"
	"strings"
	"time"

	"smarthome-edge/internal/solar"
)

func metricFloat(m map[string]interface{}, key string) float64 {
	if m == nil {
		return 0
	}
	v, ok := m[key]
	if !ok || v == nil {
		return 0
	}
	switch n := v.(type) {
	case float64:
		return n
	case float32:
		return float64(n)
	case int:
		return float64(n)
	case int32:
		return float64(n)
	case int64:
		return float64(n)
	case uint32:
		return float64(n)
	case uint16:
		return float64(n)
	}
	return 0
}

func metricFloatPtr(m map[string]interface{}, key string) *float64 {
	if m == nil {
		return nil
	}
	v, ok := m[key]
	if !ok || v == nil {
		return nil
	}
	f := metricFloat(m, key)
	return &f
}

func cloneInverterSnapshot(src *solar.InverterSnapshot, includeRaw bool) *solar.InverterSnapshot {
	if src == nil {
		return nil
	}
	cp := *src
	cp.Status.Faults = append([]string(nil), src.Status.Faults...)
	cp.Status.Warnings = append([]string(nil), src.Status.Warnings...)
	if src.Status.FaultRegisters != nil {
		fr := make(map[string]interface{}, len(src.Status.FaultRegisters))
		for k, v := range src.Status.FaultRegisters {
			fr[k] = v
		}
		cp.Status.FaultRegisters = fr
	}
	if src.Metrics != nil {
		m := make(map[string]interface{}, len(src.Metrics))
		for k, v := range src.Metrics {
			m[k] = v
		}
		cp.Metrics = m
	}
	if includeRaw && src.RawRegisters != nil {
		raw := make(map[string]uint16, len(src.RawRegisters))
		for k, v := range src.RawRegisters {
			raw[k] = v
		}
		cp.RawRegisters = raw
	} else {
		cp.RawRegisters = nil
	}
	return &cp
}

func (sm *StateManager) UpdateSolar(invs map[string]*solar.InverterSnapshot) *solar.SolarPlantSnapshot {
	now := time.Now()
	nowISO := now.Format("2006-01-02T15:04:05")

	smInv := invs["solarman_sofar"]
	gwInv := invs["goodwe_solargo"]

	var smAC, smPV, smDaily, smTotal float64
	var gwAC, gwPV, gwDaily, gwTotal float64
	var smVPtr, gwVPtr *float64

	if smInv != nil && smInv.Online {
		smAC = metricFloat(smInv.Metrics, "ac_power_w")
		smPV = metricFloat(smInv.Metrics, "pv_power_w")
		smDaily = metricFloat(smInv.Metrics, "daily_energy_kwh")
		smTotal = metricFloat(smInv.Metrics, "total_energy_kwh")
		smVPtr = metricFloatPtr(smInv.Metrics, "grid_voltage_v")
	}
	if gwInv != nil && gwInv.Online {
		gwAC = metricFloat(gwInv.Metrics, "ac_power_w")
		gwPV = metricFloat(gwInv.Metrics, "pv_power_w")
		gwDaily = metricFloat(gwInv.Metrics, "daily_energy_kwh")
		gwTotal = metricFloat(gwInv.Metrics, "total_energy_kwh")
		gwVPtr = metricFloatPtr(gwInv.Metrics, "grid_voltage_v")
	}

	totalAC := smAC + gwAC
	totalPV := smPV + gwPV
	effPct := 0.0
	if totalPV > 0 {
		effPct = math.Round((totalAC/totalPV)*1000.0) / 10.0
	}

	allFaults := make([]solar.SolarAlertItem, 0)
	allWarnings := make([]solar.SolarAlertItem, 0)
	onlineCount := 0
	for _, key := range []string{"solarman_sofar", "goodwe_solargo"} {
		inv := invs[key]
		if inv == nil {
			continue
		}
		if inv.Online {
			onlineCount++
		}
		for _, f := range inv.Status.Faults {
			allFaults = append(allFaults, solar.SolarAlertItem{Inverter: inv.Name, Message: f})
		}
		for _, w := range inv.Status.Warnings {
			allWarnings = append(allWarnings, solar.SolarAlertItem{Inverter: inv.Name, Message: w})
		}
	}

	point := solar.SolarHistoryPoint{
		T:      now.Format("15:04:05"),
		SmW:    smAC,
		GwW:    gwAC,
		TotalW: totalAC,
		SmV:    smVPtr,
		GwV:    gwVPtr,
	}

	type transitionAlert struct {
		title    string
		message  string
		severity string
		nodeID   string
		evtType  string
	}
	var alerts []transitionAlert

	sm.mu.Lock()
	if sm.prevSolarOnline == nil {
		sm.prevSolarOnline = make(map[string]bool)
	}
	if sm.prevSolarFaults == nil {
		sm.prevSolarFaults = make(map[string]bool)
	}

	for _, key := range []string{"solarman_sofar", "goodwe_solargo"} {
		inv := invs[key]
		if inv == nil {
			continue
		}
		prevOnline, seenBefore := sm.prevSolarOnline[key]
		if seenBefore && prevOnline != inv.Online {
			if inv.Online {
				alerts = append(alerts, transitionAlert{
					title:    "☀️ Solar Inverter Online",
					message:  fmt.Sprintf("%s is online (%.0f W AC).", inv.Name, metricFloat(inv.Metrics, "ac_power_w")),
					severity: "SUCCESS",
					nodeID:   key,
					evtType:  "SOLAR_ONLINE",
				})
			} else {
				alerts = append(alerts, transitionAlert{
					title:    "🌙 Solar Inverter Offline",
					message:  fmt.Sprintf("%s went offline (%s).", inv.Name, inv.Error),
					severity: "INFO",
					nodeID:   key,
					evtType:  "SOLAR_OFFLINE",
				})
			}
		}
		sm.prevSolarOnline[key] = inv.Online

		hadFault := sm.prevSolarFaults[key]
		hasFault := inv.Online && inv.Status.HasFault
		if hasFault && !hadFault {
			msg := fmt.Sprintf("%s reported fault(s): %s", inv.Name, strings.Join(inv.Status.Faults, ", "))
			alerts = append(alerts, transitionAlert{
				title:    "🚨 Solar Inverter Fault",
				message:  msg,
				severity: "ERROR",
				nodeID:   key,
				evtType:  "SOLAR_FAULT",
			})
		} else if !hasFault && hadFault {
			alerts = append(alerts, transitionAlert{
				title:    "✅ Solar Inverter Fault Cleared",
				message:  fmt.Sprintf("%s faults cleared (%s).", inv.Name, inv.Status.Label),
				severity: "SUCCESS",
				nodeID:   key,
				evtType:  "SOLAR_RECOVERED",
			})
		}
		sm.prevSolarFaults[key] = hasFault
	}

	sm.solarHistory = append(sm.solarHistory, point)
	if len(sm.solarHistory) > 120 {
		sm.solarHistory = sm.solarHistory[len(sm.solarHistory)-120:]
	}
	histCopy := append([]solar.SolarHistoryPoint(nil), sm.solarHistory...)

	fullInvs := make(map[string]*solar.InverterSnapshot, len(invs))
	for k, v := range invs {
		fullInvs[k] = cloneInverterSnapshot(v, true)
	}

	snap := &solar.SolarPlantSnapshot{
		UpdatedAt: nowISO,
		Plant: solar.SolarPlantSummary{
			TotalACPowerW:    totalAC,
			TotalPVPowerW:    totalPV,
			TotalDailyKWh:    math.Round((smDaily+gwDaily)*100) / 100,
			TotalLifetimeKWh: math.Round((smTotal+gwTotal)*10) / 10,
			EfficiencyPct:    effPct,
			OnlineCount:      onlineCount,
			FaultCount:       len(allFaults),
			WarningCount:     len(allWarnings),
			Faults:           allFaults,
			Warnings:         allWarnings,
		},
		Inverters: fullInvs,
		History:   histCopy,
	}
	sm.solar = snap
	sm.mu.Unlock()

	for _, a := range alerts {
		sm.AddNotification(a.title, a.message, a.severity, "SOLAR")
		sm.AddSystemLog(a.severity, a.message, a.nodeID)
		if sm.database != nil {
			sm.database.LogSystemEvent(a.nodeID, a.evtType, a.severity, a.message)
		}
	}

	slim := sm.GetSolar(false)
	sm.emit("solar_update", slim)
	return slim
}

func (sm *StateManager) GetSolar(includeRaw bool) *solar.SolarPlantSnapshot {
	sm.mu.RLock()
	defer sm.mu.RUnlock()
	if sm.solar == nil {
		return nil
	}
	invsCopy := make(map[string]*solar.InverterSnapshot, len(sm.solar.Inverters))
	for k, v := range sm.solar.Inverters {
		invsCopy[k] = cloneInverterSnapshot(v, includeRaw)
	}
	histCopy := append([]solar.SolarHistoryPoint(nil), sm.solar.History...)
	faultsCopy := append([]solar.SolarAlertItem(nil), sm.solar.Plant.Faults...)
	warnsCopy := append([]solar.SolarAlertItem(nil), sm.solar.Plant.Warnings...)
	plantCopy := sm.solar.Plant
	plantCopy.Faults = faultsCopy
	plantCopy.Warnings = warnsCopy
	return &solar.SolarPlantSnapshot{
		UpdatedAt: sm.solar.UpdatedAt,
		Plant:     plantCopy,
		Inverters: invsCopy,
		History:   histCopy,
	}
}
