package httpapi

import (
	"encoding/json"
	"math"
	"net/http"
	"strconv"
	"strings"

	"smarthome-edge/internal/db"
	"smarthome-edge/internal/solar"
)

func (rt *Router) handleSolarRoutes(w http.ResponseWriter, r *http.Request, path string) bool {
	// Normalize /api/v1/mobile/solar* -> /api/v1/solar*
	if path == "/api/v1/mobile/solar" && r.Method == http.MethodGet {
		snap := rt.sm.GetSolar(false)
		if snap == nil || snap.UpdatedAt == "" {
			snap = rt.syncer.PollSolarOnce()
		}
		var hourlyRows []db.SolarHourlyCompareRow
		var dailyRows []db.SolarDailyCompareRow
		var bills []db.UtilityBillRecord
		var settings db.SolarSettings
		if rt.database != nil {
			hourlyRows, settings = rt.database.GetSolarHourly24h()
			dailyRows, _ = rt.database.GetSolarDailyComparison(7)
			bills = rt.database.ListUtilityBills()
		}
		calc := rt.computeSolarCalculation(nil)
		sendJSON(w, http.StatusOK, map[string]interface{}{
			"success":    true,
			"updated_at": snap.UpdatedAt,
			"plant":      snap.Plant,
			"inverters":  snap.Inverters,
			"history":    snap.History,
			"hourly_24h": hourlyRows,
			"daily_7d":   dailyRows,
			"settings":   settings,
			"calculate":  calc,
			"bills":      bills,
		})
		return true
	}
	if strings.HasPrefix(path, "/api/v1/mobile/solar/") {
		path = "/api/v1/solar/" + strings.TrimPrefix(path, "/api/v1/mobile/solar/")
	}

	if (path == "/api/v1/solar/live" || path == "/api/solar/live") && r.Method == http.MethodGet {
		refresh := r.URL.Query().Get("refresh") == "true"
		var snap *solar.SolarPlantSnapshot
		if refresh {
			snap = rt.syncer.PollSolarOnce()
		} else {
			snap = rt.sm.GetSolar(false)
			if snap == nil || snap.UpdatedAt == "" {
				snap = rt.syncer.PollSolarOnce()
			}
		}
		sendJSON(w, http.StatusOK, map[string]interface{}{
			"success":    true,
			"updated_at": snap.UpdatedAt,
			"plant":      snap.Plant,
			"inverters":  snap.Inverters,
			"history":    snap.History,
		})
		return true
	}

	if (path == "/api/v1/solar/raw" || path == "/api/solar/raw") && r.Method == http.MethodGet {
		snap := rt.sm.GetSolar(true)
		smOnline := false
		gwOnline := false
		var smRaw, gwRaw map[string]uint16
		updatedAt := ""
		if snap != nil {
			updatedAt = snap.UpdatedAt
			if inv := snap.Inverters["solarman_sofar"]; inv != nil {
				smOnline = inv.Online
				smRaw = inv.RawRegisters
			}
			if inv := snap.Inverters["goodwe_solargo"]; inv != nil {
				gwOnline = inv.Online
				gwRaw = inv.RawRegisters
			}
		}
		if smRaw == nil {
			smRaw = map[string]uint16{}
		}
		if gwRaw == nil {
			gwRaw = map[string]uint16{}
		}
		sendJSON(w, http.StatusOK, map[string]interface{}{
			"success":    true,
			"updated_at": updatedAt,
			"solarman_sofar": map[string]interface{}{
				"online":        smOnline,
				"raw_registers": smRaw,
			},
			"goodwe_solargo": map[string]interface{}{
				"online":        gwOnline,
				"raw_registers": gwRaw,
			},
		})
		return true
	}

	if (path == "/api/v1/solar/refresh" || path == "/api/solar/refresh") && r.Method == http.MethodPost {
		snap := rt.syncer.PollSolarOnce()
		sendJSON(w, http.StatusOK, map[string]interface{}{
			"success":    true,
			"updated_at": snap.UpdatedAt,
			"plant":      snap.Plant,
			"inverters":  snap.Inverters,
			"history":    snap.History,
		})
		return true
	}

	if (path == "/api/v1/solar/history" || path == "/api/solar/history") && r.Method == http.MethodGet {
		rangeParam := r.URL.Query().Get("range")
		if rangeParam == "" {
			rangeParam = "24h"
		}
		invID := r.URL.Query().Get("inverter_id")
		history := make([]db.SolarHistorySlot, 0)
		if rt.database != nil {
			history = rt.database.GetSolarHistory(rangeParam, invID)
		}
		sendJSON(w, http.StatusOK, map[string]interface{}{
			"success":     true,
			"range":       rangeParam,
			"inverter_id": invID,
			"history":     history,
		})
		return true
	}

	if (path == "/api/v1/solar/calculate" || path == "/api/solar/calculate") && (r.Method == http.MethodGet || r.Method == http.MethodPost) {
		var body map[string]interface{}
		if r.Method == http.MethodPost {
			_ = json.NewDecoder(r.Body).Decode(&body)
		}
		res := rt.computeSolarCalculation(body)
		sendJSON(w, http.StatusOK, res)
		return true
	}

	if (path == "/api/v1/solar/config" || path == "/api/solar/config") && r.Method == http.MethodGet {
		cfg := rt.syncer.GetSolarConfig()
		// Redact HTTP password in GET response
		cfg.Solarman.HTTPPass = ""
		sendJSON(w, http.StatusOK, map[string]interface{}{
			"success": true,
			"config":  cfg,
		})
		return true
	}

	if (path == "/api/v1/solar/config" || path == "/api/solar/config") && r.Method == http.MethodPost {
		next := rt.syncer.GetSolarConfig()
		prevPass := next.Solarman.HTTPPass
		if err := json.NewDecoder(r.Body).Decode(&next); err != nil {
			sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "Invalid solar config JSON"})
			return true
		}
		if next.Solarman.HTTPPass == "" {
			next.Solarman.HTTPPass = prevPass
		}
		next.Solarman.IP = strings.TrimSpace(next.Solarman.IP)
		next.GoodWe.IP = strings.TrimSpace(next.GoodWe.IP)
		if (next.Solarman.Enabled && next.Solarman.IP == "") || (next.GoodWe.Enabled && next.GoodWe.IP == "") {
			sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "Inverter IP cannot be empty when enabled"})
			return true
		}
		saved := rt.syncer.SaveSolarConfig(next)
		saved.Solarman.HTTPPass = ""
		sendJSON(w, http.StatusOK, map[string]interface{}{
			"success": true,
			"config":  saved,
		})
		return true
	}

	if (path == "/api/v1/solar/scan" || path == "/api/solar/scan") && r.Method == http.MethodPost {
		res := rt.syncer.ScanSolarLAN()
		sendJSON(w, http.StatusOK, res)
		return true
	}

	if (path == "/api/v1/solar/hourly" || path == "/api/solar/hourly") && r.Method == http.MethodGet {
		var rows []db.SolarHourlyCompareRow
		var settings db.SolarSettings
		if rt.database != nil {
			rows, settings = rt.database.GetSolarHourly24h()
		}
		var totInv1, totInv2, totCombined, totCons, totBillNo, totBillYes, totSav, peakKWh float64
		peakLabel := "—"
		for _, rw := range rows {
			totInv1 += rw.Inv1KWh
			totInv2 += rw.Inv2KWh
			totCombined += rw.CombinedSolarKWh
			totCons += rw.ConsumptionKWh
			totBillNo += rw.BillWithoutSolar
			totBillYes += rw.NetBillWithSolar
			totSav += rw.SavingsAmount
			if rw.CombinedSolarKWh > peakKWh {
				peakKWh = rw.CombinedSolarKWh
				peakLabel = rw.Label
			}
		}
		sendJSON(w, http.StatusOK, map[string]interface{}{
			"success":  true,
			"settings": settings,
			"hours":    rows,
			"totals": map[string]interface{}{
				"inv1_kwh":            math.Round(totInv1*1000) / 1000,
				"inv2_kwh":            math.Round(totInv2*1000) / 1000,
				"combined_solar_kwh":  math.Round(totCombined*1000) / 1000,
				"consumption_kwh":     math.Round(totCons*1000) / 1000,
				"bill_without_solar":  math.Round(totBillNo*100) / 100,
				"net_bill_with_solar": math.Round(totBillYes*100) / 100,
				"savings_amount":      math.Round(totSav*100) / 100,
				"peak_hour_label":     peakLabel,
				"peak_solar_kwh":      math.Round(peakKWh*1000) / 1000,
			},
		})
		return true
	}

	if (path == "/api/v1/solar/daily" || path == "/api/solar/daily") && r.Method == http.MethodGet {
		days, _ := strconv.Atoi(r.URL.Query().Get("days"))
		if days <= 0 {
			days = 30
		}
		var rows []db.SolarDailyCompareRow
		var settings db.SolarSettings
		if rt.database != nil {
			rows, settings = rt.database.GetSolarDailyComparison(days)
		}
		var totInv1, totInv2, totCombined, totCons, totBillNo, totBillYes, totSav float64
		for _, rw := range rows {
			totInv1 += rw.Inv1KWh
			totInv2 += rw.Inv2KWh
			totCombined += rw.CombinedSolarKWh
			totCons += rw.ConsumptionKWh
			totBillNo += rw.BillWithoutSolar
			totBillYes += rw.NetBillWithSolar
			totSav += rw.SavingsAmount
		}
		sendJSON(w, http.StatusOK, map[string]interface{}{
			"success":  true,
			"days":     days,
			"settings": settings,
			"rows":     rows,
			"totals": map[string]interface{}{
				"inv1_kwh":           math.Round(totInv1*100) / 100,
				"inv2_kwh":           math.Round(totInv2*100) / 100,
				"combined_solar_kwh": math.Round(totCombined*100) / 100,
				"consumption_kwh":    math.Round(totCons*100) / 100,
				"bill_without_solar": math.Round(totBillNo*100) / 100,
				"net_bill_with_solar": math.Round(totBillYes*100) / 100,
				"savings_amount":     math.Round(totSav*100) / 100,
			},
		})
		return true
	}

	if (path == "/api/v1/solar/bills" || path == "/api/solar/bills") && r.Method == http.MethodGet {
		bills := make([]db.UtilityBillRecord, 0)
		if rt.database != nil {
			bills = rt.database.ListUtilityBills()
		}
		sendJSON(w, http.StatusOK, map[string]interface{}{
			"success": true,
			"bills":   bills,
		})
		return true
	}

	if (path == "/api/v1/solar/bills" || path == "/api/solar/bills") && r.Method == http.MethodPost {
		var bill db.UtilityBillRecord
		if err := json.NewDecoder(r.Body).Decode(&bill); err != nil {
			sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "Invalid bill JSON"})
			return true
		}
		if bill.StartDate == "" || bill.EndDate == "" {
			sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "start_date and end_date are required"})
			return true
		}
		if rt.database == nil {
			sendJSON(w, http.StatusServiceUnavailable, map[string]interface{}{"success": false, "error": "Database unavailable"})
			return true
		}
		id, err := rt.database.CreateUtilityBill(bill)
		if err != nil {
			sendJSON(w, http.StatusInternalServerError, map[string]interface{}{"success": false, "error": err.Error()})
			return true
		}
		sendJSON(w, http.StatusOK, map[string]interface{}{"success": true, "id": id, "bills": rt.database.ListUtilityBills()})
		return true
	}

	if (strings.HasPrefix(path, "/api/v1/solar/bills/") || strings.HasPrefix(path, "/api/solar/bills/")) && r.Method == http.MethodDelete {
		parts := strings.Split(strings.Trim(path, "/"), "/")
		id, _ := strconv.ParseInt(parts[len(parts)-1], 10, 64)
		if id <= 0 || rt.database == nil {
			sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "Invalid bill ID"})
			return true
		}
		if err := rt.database.DeleteUtilityBill(id); err != nil {
			sendJSON(w, http.StatusInternalServerError, map[string]interface{}{"success": false, "error": err.Error()})
			return true
		}
		sendJSON(w, http.StatusOK, map[string]interface{}{"success": true, "bills": rt.database.ListUtilityBills()})
		return true
	}

	return false
}

func (rt *Router) computeSolarCalculation(overrides map[string]interface{}) map[string]interface{} {
	settings := db.SolarSettings{
		CapacityKWp:  6.0,
		ImportTariff: 0.15,
		ExportTariff: 0.08,
		SystemCost:   4500.0,
		PeakSunHours: 5.0,
		DerateFactor: 0.82,
		Currency:     "$",
	}
	if rt.database != nil {
		if saveFlag, ok := overrides["save"].(bool); ok && saveFlag {
			settings, _ = rt.database.UpdateSolarSettings(overrides)
		} else {
			settings = rt.database.GetSolarSettings()
		}
	}

	applyFloat := func(key string, dst *float64, minVal float64) {
		if overrides == nil {
			return
		}
		if v, ok := overrides[key].(float64); ok && v >= minVal {
			*dst = v
		}
	}
	applyFloat("solar_capacity_kwp", &settings.CapacityKWp, 0.1)
	applyFloat("tariff_rate", &settings.ImportTariff, 0)
	applyFloat("solar_export_tariff", &settings.ExportTariff, 0)
	applyFloat("solar_system_cost", &settings.SystemCost, 0)
	applyFloat("solar_peak_sun_hours", &settings.PeakSunHours, 0.5)
	applyFloat("solar_derate_factor", &settings.DerateFactor, 0.1)
	if cur, ok := overrides["currency"].(string); ok && cur != "" {
		settings.Currency = cur
	}

	snap := rt.sm.GetSolar(false)
	var solarAC, solarPV, effPct, todaySolarKWh, lifetimeKWh float64
	if snap != nil {
		solarAC = snap.Plant.TotalACPowerW
		solarPV = snap.Plant.TotalPVPowerW
		effPct = snap.Plant.EfficiencyPct
		todaySolarKWh = snap.Plant.TotalDailyKWh
		lifetimeKWh = snap.Plant.TotalLifetimeKWh
	}

	breaker := rt.sm.GetBreaker()
	loadPowerW := 0.0
	if breaker.Reading.Online {
		loadPowerW = breaker.Reading.Decoded.PowerW
	}

	todayLoadKWh := 0.0
	if rt.database != nil {
		eSum := rt.database.GetEnergySummary(rt.cfg.Breaker.NodeID)
		if v, ok := eSum.Today["kwh"].(float64); ok {
			todayLoadKWh = v
		}
	}

	netGridW := math.Round((loadPowerW-solarAC)*10) / 10
	selfConsumedW := math.Min(math.Max(solarAC, 0), math.Max(loadPowerW, 0))
	exportedW := math.Max(0, solarAC-loadPowerW)
	importedW := math.Max(0, loadPowerW-solarAC)

	selfConsumptionPct := 0.0
	if solarAC > 0 {
		selfConsumptionPct = math.Round((selfConsumedW/solarAC)*1000) / 10
	}
	gridIndependencePct := 0.0
	if loadPowerW > 0 {
		gridIndependencePct = math.Round((selfConsumedW/loadPowerW)*1000) / 10
	} else if solarAC > 0 {
		gridIndependencePct = 100.0
	}

	todaySelfKWh := math.Min(todaySolarKWh, todayLoadKWh)
	if todayLoadKWh == 0 {
		todaySelfKWh = todaySolarKWh * 0.7
	}
	todayExportKWh := math.Max(0, todaySolarKWh-todaySelfKWh)
	todaySavings := math.Round((todaySelfKWh*settings.ImportTariff+todayExportKWh*settings.ExportTariff)*100) / 100
	co2TodayKg := math.Round(todaySolarKWh*0.82*100) / 100
	co2LifetimeKg := math.Round(lifetimeKWh*0.82*10) / 10

	estDailyKWh := math.Round(settings.CapacityKWp*settings.PeakSunHours*settings.DerateFactor*100) / 100
	estMonthlyKWh := math.Round(estDailyKWh*30*10) / 10
	estAnnualKWh := math.Round(estDailyKWh*365*10) / 10
	blendedTariff := 0.7*settings.ImportTariff + 0.3*settings.ExportTariff
	estMonthlySavings := math.Round(estMonthlyKWh*blendedTariff*100) / 100
	estAnnualSavings := math.Round(estAnnualKWh*blendedTariff*100) / 100
	paybackYears := 0.0
	roiPct := 0.0
	if estAnnualSavings > 0 && settings.SystemCost > 0 {
		paybackYears = math.Round((settings.SystemCost/estAnnualSavings)*10) / 10
		roiPct = math.Round((estAnnualSavings/settings.SystemCost)*1000) / 10
	}

	return map[string]interface{}{
		"success":  true,
		"settings": settings,
		"live_balance": map[string]interface{}{
			"solar_ac_power_w":          solarAC,
			"solar_pv_power_w":          solarPV,
			"conversion_efficiency_pct": effPct,
			"load_power_w":              loadPowerW,
			"net_grid_power_w":          netGridW,
			"self_consumed_w":           selfConsumedW,
			"exported_w":                exportedW,
			"imported_w":                importedW,
			"self_consumption_pct":      selfConsumptionPct,
			"grid_independence_pct":     gridIndependencePct,
			"today_solar_kwh":           todaySolarKWh,
			"today_load_kwh":            todayLoadKWh,
			"today_self_consumed_kwh":   math.Round(todaySelfKWh*100) / 100,
			"today_exported_kwh":        math.Round(todayExportKWh*100) / 100,
			"today_estimated_savings":   todaySavings,
			"co2_offset_today_kg":       co2TodayKg,
			"co2_offset_lifetime_kg":    co2LifetimeKg,
		},
		"projection": map[string]interface{}{
			"est_daily_kwh":       estDailyKWh,
			"est_monthly_kwh":     estMonthlyKWh,
			"est_annual_kwh":      estAnnualKWh,
			"est_monthly_savings": estMonthlySavings,
			"est_annual_savings":  estAnnualSavings,
			"payback_years":       paybackYears,
			"annual_roi_pct":      roiPct,
		},
	}
}
