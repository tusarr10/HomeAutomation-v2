package db

import (
	"database/sql"
	"fmt"
	"math"
	"strconv"
	"time"
)

type SolarSettings struct {
	CapacityKWp  float64 `json:"solar_capacity_kwp"`
	ImportTariff float64 `json:"tariff_rate"`
	ExportTariff float64 `json:"solar_export_tariff"`
	SystemCost   float64 `json:"solar_system_cost"`
	PeakSunHours float64 `json:"solar_peak_sun_hours"`
	DerateFactor float64 `json:"solar_derate_factor"`
	FixedCharge  float64 `json:"solar_fixed_charge"`
	TaxPct       float64 `json:"solar_tax_pct"`
	Currency     string  `json:"currency"`
}

type SolarHistorySlot struct {
	TimeSlot        string  `json:"time_slot"`
	Label           string  `json:"label"`
	AvgACPowerW     float64 `json:"avg_ac_power_w"`
	PeakACPowerW    float64 `json:"peak_ac_power_w"`
	AvgPVPowerW     float64 `json:"avg_pv_power_w"`
	AvgGridVoltageV float64 `json:"avg_grid_voltage_v"`
	DailyEnergyKWh  float64 `json:"daily_energy_kwh"`
}

type SolarDailyCompareRow struct {
	Date             string  `json:"date"`
	Inv1KWh          float64 `json:"inv1_kwh"`
	Inv1PeakW        float64 `json:"inv1_peak_w"`
	Inv2KWh          float64 `json:"inv2_kwh"`
	Inv2PeakW        float64 `json:"inv2_peak_w"`
	CombinedSolarKWh float64 `json:"combined_solar_kwh"`
	CombinedPeakW    float64 `json:"combined_peak_w"`
	ConsumptionKWh   float64 `json:"consumption_kwh"`
	SelfConsumedKWh  float64 `json:"self_consumed_kwh"`
	ExportedKWh      float64 `json:"exported_kwh"`
	GridImportKWh    float64 `json:"grid_import_kwh"`
	BillWithoutSolar float64 `json:"bill_without_solar"`
	NetBillWithSolar float64 `json:"net_bill_with_solar"`
	SavingsAmount    float64 `json:"savings_amount"`
}

type SolarHourlyCompareRow struct {
	TimeSlot         string  `json:"time_slot"`
	Label            string  `json:"label"`
	Inv1KWh          float64 `json:"inv1_kwh"`
	Inv1AvgW         float64 `json:"inv1_avg_w"`
	Inv1PeakW        float64 `json:"inv1_peak_w"`
	Inv2KWh          float64 `json:"inv2_kwh"`
	Inv2AvgW         float64 `json:"inv2_avg_w"`
	Inv2PeakW        float64 `json:"inv2_peak_w"`
	CombinedSolarKWh float64 `json:"combined_solar_kwh"`
	CombinedAvgW     float64 `json:"combined_avg_w"`
	CombinedPeakW    float64 `json:"combined_peak_w"`
	ConsumptionKWh   float64 `json:"consumption_kwh"`
	SelfConsumedKWh  float64 `json:"self_consumed_kwh"`
	ExportedKWh      float64 `json:"exported_kwh"`
	GridImportKWh    float64 `json:"grid_import_kwh"`
	BillWithoutSolar float64 `json:"bill_without_solar"`
	NetBillWithSolar float64 `json:"net_bill_with_solar"`
	SavingsAmount    float64 `json:"savings_amount"`
}

type UtilityBillRecord struct {
	ID                     int64   `json:"id"`
	BillingPeriod          string  `json:"billing_period"`
	StartDate              string  `json:"start_date"`
	EndDate                string  `json:"end_date"`
	GridImportKWh          float64 `json:"grid_import_kwh"`
	GridExportKWh          float64 `json:"grid_export_kwh"`
	FixedCharges           float64 `json:"fixed_charges"`
	TaxesFees              float64 `json:"taxes_fees"`
	ActualBillAmount       float64 `json:"actual_bill_amount"`
	ImportRate             float64 `json:"import_rate"`
	ExportRate             float64 `json:"export_rate"`
	Notes                  string  `json:"notes"`
	CreatedAt              string  `json:"created_at"`
	RecordedInv1KWh        float64 `json:"recorded_inv1_kwh"`
	RecordedInv2KWh        float64 `json:"recorded_inv2_kwh"`
	RecordedSolarKWh       float64 `json:"recorded_solar_kwh"`
	RecordedConsumptionKWh float64 `json:"recorded_consumption_kwh"`
	EstBillWithoutSolar    float64 `json:"est_bill_without_solar"`
	EstNetBillWithSolar    float64 `json:"est_net_bill_with_solar"`
	EstSavings             float64 `json:"est_savings"`
	VarianceVsActual       float64 `json:"variance_vs_actual"`
}

func (db *DB) GetSolarSettings() SolarSettings {
	db.mu.RLock()
	defer db.mu.RUnlock()

	s := SolarSettings{
		CapacityKWp:  6.0,
		ImportTariff: 0.15,
		ExportTariff: 0.08,
		SystemCost:   4500.0,
		PeakSunHours: 5.0,
		DerateFactor: 0.82,
		FixedCharge:  0.0,
		TaxPct:       0.0,
		Currency:     "$",
	}

	rows, err := db.Query(`SELECT key, value FROM energy_settings`)
	if err != nil {
		return s
	}
	defer rows.Close()

	for rows.Next() {
		var k, v string
		if err := rows.Scan(&k, &v); err != nil {
			continue
		}
		switch k {
		case "tariff_rate":
			if f, err := strconv.ParseFloat(v, 64); err == nil {
				s.ImportTariff = f
			}
		case "currency":
			if v != "" {
				s.Currency = v
			}
		case "solar_capacity_kwp":
			if f, err := strconv.ParseFloat(v, 64); err == nil && f > 0 {
				s.CapacityKWp = f
			}
		case "solar_export_tariff":
			if f, err := strconv.ParseFloat(v, 64); err == nil && f >= 0 {
				s.ExportTariff = f
			}
		case "solar_system_cost":
			if f, err := strconv.ParseFloat(v, 64); err == nil && f >= 0 {
				s.SystemCost = f
			}
		case "solar_peak_sun_hours":
			if f, err := strconv.ParseFloat(v, 64); err == nil && f > 0 {
				s.PeakSunHours = f
			}
		case "solar_derate_factor":
			if f, err := strconv.ParseFloat(v, 64); err == nil && f > 0 && f <= 1.0 {
				s.DerateFactor = f
			}
		case "solar_fixed_charge":
			if f, err := strconv.ParseFloat(v, 64); err == nil && f >= 0 {
				s.FixedCharge = f
			}
		case "solar_tax_pct":
			if f, err := strconv.ParseFloat(v, 64); err == nil && f >= 0 {
				s.TaxPct = f
			}
		}
	}
	return s
}

func (db *DB) UpdateSolarSettings(payload map[string]any) (SolarSettings, error) {
	allowed := map[string]bool{
		"tariff_rate":          true,
		"currency":             true,
		"solar_capacity_kwp":   true,
		"solar_export_tariff":  true,
		"solar_system_cost":    true,
		"solar_peak_sun_hours": true,
		"solar_derate_factor":  true,
		"solar_fixed_charge":   true,
		"solar_tax_pct":        true,
	}
	db.mu.Lock()
	for k, v := range payload {
		if !allowed[k] {
			continue
		}
		_, _ = db.Exec(`
			INSERT INTO energy_settings (key, value, updated_at)
			VALUES (?, ?, datetime('now', 'localtime'))
			ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
		`, k, fmt.Sprintf("%v", v))
	}
	db.mu.Unlock()
	return db.GetSolarSettings(), nil
}

func (db *DB) RecordSolarSnapshot(inverterID string, online bool, acPowerW, pvPowerW, gridV, gridHz, dailyKWh, totalKWh, tempC float64, faultCount, warningCount int) error {
	if inverterID == "" {
		return nil
	}
	db.mu.Lock()
	defer db.mu.Unlock()

	now := time.Now()
	todayStr := now.Format("2006-01-02")

	// Always maintain permanent daily generation summary per inverter
	if online {
		_, _ = db.Exec(`
			INSERT INTO solar_daily_records (
				date, inverter_id, max_daily_kwh, peak_ac_power_w, peak_pv_power_w,
				avg_ac_power_w, samples_count, total_lifetime_kwh, updated_at
			) VALUES (?, ?, ?, ?, ?, ?, 1, ?, datetime('now', 'localtime'))
			ON CONFLICT(date, inverter_id) DO UPDATE SET
				max_daily_kwh = MAX(solar_daily_records.max_daily_kwh, excluded.max_daily_kwh),
				peak_ac_power_w = MAX(solar_daily_records.peak_ac_power_w, excluded.peak_ac_power_w),
				peak_pv_power_w = MAX(solar_daily_records.peak_pv_power_w, excluded.peak_pv_power_w),
				avg_ac_power_w = ((solar_daily_records.avg_ac_power_w * solar_daily_records.samples_count) + excluded.avg_ac_power_w) / (solar_daily_records.samples_count + 1),
				samples_count = solar_daily_records.samples_count + 1,
				total_lifetime_kwh = MAX(solar_daily_records.total_lifetime_kwh, excluded.total_lifetime_kwh),
				updated_at = datetime('now', 'localtime')
		`, todayStr, inverterID, dailyKWh, acPowerW, pvPowerW, acPowerW, totalKWh)
	}

	var prevPower, prevDaily float64
	var prevTs string
	err := db.QueryRow(`
		SELECT ac_power_w, daily_energy_kwh, timestamp
		FROM solar_history
		WHERE inverter_id = ?
		ORDER BY id DESC LIMIT 1
	`, inverterID).Scan(&prevPower, &prevDaily, &prevTs)

	deltaKWh := 0.0
	if err == nil {
		if pt, perr := time.ParseInLocation("2006-01-02 15:04:05", prevTs, time.Local); perr == nil {
			elapsed := now.Sub(pt).Seconds()
			if elapsed < 20 && math.Abs(acPowerW-prevPower) < 50 {
				return nil
			}
			if elapsed > 0 {
				effElapsed := elapsed
				if effElapsed > 300 {
					effElapsed = 300
				}
				avgP := (math.Max(0, acPowerW) + math.Max(0, prevPower)) / 2.0
				if avgP > 0 {
					deltaKWh = mathRound((avgP*effElapsed)/3600000.0, 5)
				}
				// Offline gap recovery on same calendar day
				if elapsed > 300 && pt.Format("2006-01-02") == todayStr && dailyKWh > prevDaily {
					meterDelta := dailyKWh - prevDaily
					if meterDelta > 0 && meterDelta < 50 {
						deltaKWh = mathRound(meterDelta, 4)
					}
				}
			}
		}
	}

	onlineInt := 0
	if online {
		onlineInt = 1
	}
	_, err = db.Exec(`
		INSERT INTO solar_history (
			timestamp, inverter_id, online, ac_power_w, pv_power_w, grid_voltage_v,
			grid_frequency_hz, daily_energy_kwh, total_energy_kwh, delta_energy_kwh, temp_inverter_c,
			fault_count, warning_count
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`, now.Format("2006-01-02 15:04:05"), inverterID, onlineInt, acPowerW, pvPowerW, gridV, gridHz, dailyKWh, totalKWh, deltaKWh, tempC, faultCount, warningCount)
	return err
}

func (db *DB) GetSolarHistory(rangeStr string, inverterID string) []SolarHistorySlot {
	db.mu.RLock()
	defer db.mu.RUnlock()

	now := time.Now()
	groupExpr := `strftime('%Y-%m-%d %H:00', timestamp)`
	labelExpr := `strftime('%H:00', timestamp)`
	sinceStr := now.Add(-24 * time.Hour).Format("2006-01-02 15:04:05")

	if rangeStr == "7d" || rangeStr == "30d" {
		days := 7
		if rangeStr == "30d" {
			days = 30
		}
		groupExpr = `date(timestamp)`
		labelExpr = `strftime('%m/%d', timestamp)`
		sinceStr = now.AddDate(0, 0, -days).Format("2006-01-02 00:00:00")
	}

	var rows *sql.Rows
	var err error
	if inverterID != "" && inverterID != "all" {
		q := fmt.Sprintf(`
			SELECT %s AS slot,
			       %s AS lbl,
			       ROUND(AVG(ac_power_w), 1) AS avg_ac,
			       ROUND(MAX(ac_power_w), 1) AS peak_ac,
			       ROUND(AVG(pv_power_w), 1) AS avg_pv,
			       ROUND(AVG(grid_voltage_v), 1) AS avg_v,
			       ROUND(MAX(daily_energy_kwh), 2) AS daily_kwh
			FROM solar_history
			WHERE inverter_id = ? AND timestamp >= ?
			GROUP BY slot ORDER BY slot ASC
		`, groupExpr, labelExpr)
		rows, err = db.Query(q, inverterID, sinceStr)
	} else {
		q := fmt.Sprintf(`
			SELECT slot,
			       lbl,
			       ROUND(SUM(avg_ac), 1) AS avg_ac,
			       ROUND(SUM(peak_ac), 1) AS peak_ac,
			       ROUND(SUM(avg_pv), 1) AS avg_pv,
			       ROUND(AVG(avg_v), 1) AS avg_v,
			       ROUND(SUM(daily_kwh), 2) AS daily_kwh
			FROM (
				SELECT %s AS slot,
				       %s AS lbl,
				       inverter_id,
				       AVG(ac_power_w) AS avg_ac,
				       MAX(ac_power_w) AS peak_ac,
				       AVG(pv_power_w) AS avg_pv,
				       AVG(NULLIF(grid_voltage_v, 0)) AS avg_v,
				       MAX(daily_energy_kwh) AS daily_kwh
				FROM solar_history
				WHERE timestamp >= ?
				GROUP BY slot, inverter_id
			)
			GROUP BY slot ORDER BY slot ASC
		`, groupExpr, labelExpr)
		rows, err = db.Query(q, sinceStr)
	}

	slots := make([]SolarHistorySlot, 0)
	if err != nil {
		return slots
	}
	defer rows.Close()

	for rows.Next() {
		var s SolarHistorySlot
		var avgV sql.NullFloat64
		if err := rows.Scan(&s.TimeSlot, &s.Label, &s.AvgACPowerW, &s.PeakACPowerW, &s.AvgPVPowerW, &avgV, &s.DailyEnergyKWh); err == nil {
			if avgV.Valid {
				s.AvgGridVoltageV = avgV.Float64
			}
			slots = append(slots, s)
		}
	}
	return slots
}

func (db *DB) GetSolarDailyComparison(days int) ([]SolarDailyCompareRow, SolarSettings) {
	if days <= 0 {
		days = 30
	}
	settings := db.GetSolarSettings()

	db.mu.RLock()
	defer db.mu.RUnlock()

	sinceDate := time.Now().AddDate(0, 0, -(days - 1)).Format("2006-01-02")
	byDate := make(map[string]*SolarDailyCompareRow)
	ensureRow := func(d string) *SolarDailyCompareRow {
		if r, ok := byDate[d]; ok {
			return r
		}
		r := &SolarDailyCompareRow{Date: d}
		byDate[d] = r
		return r
	}

	// 1. Read permanent daily solar records for Inv 1 & Inv 2
	sRows, err := db.Query(`
		SELECT date, inverter_id, max_daily_kwh, peak_ac_power_w
		FROM solar_daily_records
		WHERE date >= ?
		ORDER BY date DESC
	`, sinceDate)
	if err == nil {
		defer sRows.Close()
		for sRows.Next() {
			var d, invID string
			var kwh, peakW float64
			if err := sRows.Scan(&d, &invID, &kwh, &peakW); err == nil {
				row := ensureRow(d)
				if invID == "solarman_sofar" {
					row.Inv1KWh = mathRound(kwh, 2)
					row.Inv1PeakW = mathRound(peakW, 0)
				} else if invID == "goodwe_solargo" {
					row.Inv2KWh = mathRound(kwh, 2)
					row.Inv2PeakW = mathRound(peakW, 0)
				}
			}
		}
	}

	// 2. Read daily breaker energy consumption from energy_history
	eRows, err := db.Query(`
		SELECT date(timestamp) as d, ROUND(SUM(delta_energy_kwh), 3) as kwh
		FROM energy_history
		WHERE date(timestamp) >= ?
		GROUP BY d
		ORDER BY d DESC
	`, sinceDate)
	if err == nil {
		defer eRows.Close()
		for eRows.Next() {
			var d string
			var kwh float64
			if err := eRows.Scan(&d, &kwh); err == nil {
				row := ensureRow(d)
				row.ConsumptionKWh = mathRound(kwh, 2)
			}
		}
	}

	// Ensure today is always present
	todayStr := time.Now().Format("2006-01-02")
	ensureRow(todayStr)

	out := make([]SolarDailyCompareRow, 0, len(byDate))
	for _, r := range byDate {
		r.CombinedSolarKWh = mathRound(r.Inv1KWh+r.Inv2KWh, 2)
		r.CombinedPeakW = mathRound(r.Inv1PeakW+r.Inv2PeakW, 0)
		if r.ConsumptionKWh > 0 {
			r.SelfConsumedKWh = mathRound(math.Min(r.CombinedSolarKWh, r.ConsumptionKWh), 2)
			r.ExportedKWh = mathRound(math.Max(0, r.CombinedSolarKWh-r.ConsumptionKWh), 2)
			r.GridImportKWh = mathRound(math.Max(0, r.ConsumptionKWh-r.CombinedSolarKWh), 2)
		} else {
			r.ExportedKWh = r.CombinedSolarKWh
		}
		r.BillWithoutSolar = mathRound(r.ConsumptionKWh*settings.ImportTariff, 2)
		r.NetBillWithSolar = mathRound((r.GridImportKWh*settings.ImportTariff)-(r.ExportedKWh*settings.ExportTariff), 2)
		r.SavingsAmount = mathRound(r.BillWithoutSolar-r.NetBillWithSolar, 2)
		out = append(out, *r)
	}

	// Sort newest date first
	for i := 0; i < len(out); i++ {
		for j := i + 1; j < len(out); j++ {
			if out[j].Date > out[i].Date {
				out[i], out[j] = out[j], out[i]
			}
		}
	}
	return out, settings
}

func (db *DB) GetSolarHourly24h() ([]SolarHourlyCompareRow, SolarSettings) {
	settings := db.GetSolarSettings()
	db.mu.RLock()
	defer db.mu.RUnlock()

	now := time.Now()
	sinceStr := now.Add(-24 * time.Hour).Format("2006-01-02 00:00:00")
	bySlot := make(map[string]*SolarHourlyCompareRow)

	for i := 23; i >= 0; i-- {
		t := now.Add(-time.Duration(i) * time.Hour)
		slot := t.Format("2006-01-02 15:00")
		bySlot[slot] = &SolarHourlyCompareRow{
			TimeSlot: slot,
			Label:    t.Format("15:00"),
		}
	}

	sRows, err := db.Query(`
		SELECT strftime('%Y-%m-%d %H:00', timestamp) AS slot,
		       inverter_id,
		       COALESCE(SUM(delta_energy_kwh), 0) AS sum_delta,
		       COALESCE(MAX(daily_energy_kwh) - MIN(daily_energy_kwh), 0) AS meter_delta,
		       COALESCE(AVG(ac_power_w), 0) AS avg_w,
		       COALESCE(MAX(ac_power_w), 0) AS peak_w
		FROM solar_history
		WHERE timestamp >= ?
		GROUP BY slot, inverter_id
	`, sinceStr)
	if err == nil {
		defer sRows.Close()
		for sRows.Next() {
			var slot, invID string
			var sumDelta, meterDelta, avgW, peakW float64
			if err := sRows.Scan(&slot, &invID, &sumDelta, &meterDelta, &avgW, &peakW); err == nil {
				row, ok := bySlot[slot]
				if !ok {
					continue
				}
				kwh := sumDelta
				if kwh <= 0 && meterDelta > 0 {
					kwh = meterDelta
				}
				if invID == "solarman_sofar" {
					row.Inv1KWh = mathRound(kwh, 3)
					row.Inv1AvgW = mathRound(avgW, 1)
					row.Inv1PeakW = mathRound(peakW, 0)
				} else if invID == "goodwe_solargo" {
					row.Inv2KWh = mathRound(kwh, 3)
					row.Inv2AvgW = mathRound(avgW, 1)
					row.Inv2PeakW = mathRound(peakW, 0)
				}
			}
		}
	}

	eRows, err := db.Query(`
		SELECT strftime('%Y-%m-%d %H:00', timestamp) AS slot,
		       COALESCE(SUM(delta_energy_kwh), 0) AS kwh
		FROM energy_history
		WHERE timestamp >= ?
		GROUP BY slot
	`, sinceStr)
	if err == nil {
		defer eRows.Close()
		for eRows.Next() {
			var slot string
			var kwh float64
			if err := eRows.Scan(&slot, &kwh); err == nil {
				if row, ok := bySlot[slot]; ok {
					row.ConsumptionKWh = mathRound(kwh, 3)
				}
			}
		}
	}

	out := make([]SolarHourlyCompareRow, 0, 24)
	for i := 23; i >= 0; i-- {
		slot := now.Add(-time.Duration(i) * time.Hour).Format("2006-01-02 15:00")
		r := bySlot[slot]
		r.CombinedSolarKWh = mathRound(r.Inv1KWh+r.Inv2KWh, 3)
		r.CombinedAvgW = mathRound(r.Inv1AvgW+r.Inv2AvgW, 1)
		r.CombinedPeakW = mathRound(r.Inv1PeakW+r.Inv2PeakW, 0)
		if r.ConsumptionKWh > 0 {
			r.SelfConsumedKWh = mathRound(math.Min(r.CombinedSolarKWh, r.ConsumptionKWh), 3)
			r.ExportedKWh = mathRound(math.Max(0, r.CombinedSolarKWh-r.ConsumptionKWh), 3)
			r.GridImportKWh = mathRound(math.Max(0, r.ConsumptionKWh-r.CombinedSolarKWh), 3)
		} else {
			r.ExportedKWh = r.CombinedSolarKWh
		}
		r.BillWithoutSolar = mathRound(r.ConsumptionKWh*settings.ImportTariff, 2)
		r.NetBillWithSolar = mathRound((r.GridImportKWh*settings.ImportTariff)-(r.ExportedKWh*settings.ExportTariff), 2)
		r.SavingsAmount = mathRound(r.BillWithoutSolar-r.NetBillWithSolar, 2)
		out = append(out, *r)
	}
	return out, settings
}

func (db *DB) CreateUtilityBill(b UtilityBillRecord) (int64, error) {
	db.mu.Lock()
	defer db.mu.Unlock()
	res, err := db.Exec(`
		INSERT INTO utility_bills (
			billing_period, start_date, end_date, grid_import_kwh, grid_export_kwh,
			fixed_charges, taxes_fees, actual_bill_amount, import_rate, export_rate, notes
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`, b.BillingPeriod, b.StartDate, b.EndDate, b.GridImportKWh, b.GridExportKWh,
		b.FixedCharges, b.TaxesFees, b.ActualBillAmount, b.ImportRate, b.ExportRate, b.Notes)
	if err != nil {
		return 0, err
	}
	return res.LastInsertId()
}

func (db *DB) DeleteUtilityBill(id int64) error {
	db.mu.Lock()
	defer db.mu.Unlock()
	_, err := db.Exec(`DELETE FROM utility_bills WHERE id = ?`, id)
	return err
}

func (db *DB) ListUtilityBills() []UtilityBillRecord {
	settings := db.GetSolarSettings()
	db.mu.RLock()
	defer db.mu.RUnlock()

	rows, err := db.Query(`
		SELECT id, billing_period, start_date, end_date, grid_import_kwh, grid_export_kwh,
		       fixed_charges, taxes_fees, actual_bill_amount, import_rate, export_rate,
		       notes, created_at
		FROM utility_bills
		ORDER BY start_date DESC, id DESC
	`)
	out := make([]UtilityBillRecord, 0)
	if err != nil {
		return out
	}
	defer rows.Close()

	for rows.Next() {
		var b UtilityBillRecord
		if err := rows.Scan(
			&b.ID, &b.BillingPeriod, &b.StartDate, &b.EndDate, &b.GridImportKWh, &b.GridExportKWh,
			&b.FixedCharges, &b.TaxesFees, &b.ActualBillAmount, &b.ImportRate, &b.ExportRate,
			&b.Notes, &b.CreatedAt,
		); err != nil {
			continue
		}

		// Compute recorded system solar & consumption across start_date..end_date
		_ = db.QueryRow(`
			SELECT COALESCE(SUM(CASE WHEN inverter_id = 'solarman_sofar' THEN max_daily_kwh ELSE 0 END), 0),
			       COALESCE(SUM(CASE WHEN inverter_id = 'goodwe_solargo' THEN max_daily_kwh ELSE 0 END), 0)
			FROM solar_daily_records
			WHERE date >= ? AND date <= ?
		`, b.StartDate, b.EndDate).Scan(&b.RecordedInv1KWh, &b.RecordedInv2KWh)

		_ = db.QueryRow(`
			SELECT COALESCE(SUM(delta_energy_kwh), 0)
			FROM energy_history
			WHERE date(timestamp) >= ? AND date(timestamp) <= ?
		`, b.StartDate, b.EndDate).Scan(&b.RecordedConsumptionKWh)

		b.RecordedInv1KWh = mathRound(b.RecordedInv1KWh, 2)
		b.RecordedInv2KWh = mathRound(b.RecordedInv2KWh, 2)
		b.RecordedSolarKWh = mathRound(b.RecordedInv1KWh+b.RecordedInv2KWh, 2)
		b.RecordedConsumptionKWh = mathRound(b.RecordedConsumptionKWh, 2)

		impRate := b.ImportRate
		if impRate <= 0 {
			impRate = settings.ImportTariff
		}
		expRate := b.ExportRate
		if expRate <= 0 {
			expRate = settings.ExportTariff
		}

		selfKWh := math.Min(b.RecordedSolarKWh, b.RecordedConsumptionKWh)
		expKWh := math.Max(0, b.RecordedSolarKWh-b.RecordedConsumptionKWh)
		impKWh := math.Max(0, b.RecordedConsumptionKWh-b.RecordedSolarKWh)
		if b.RecordedConsumptionKWh == 0 && b.GridImportKWh > 0 {
			impKWh = b.GridImportKWh
			expKWh = b.GridExportKWh
			selfKWh = math.Max(0, b.RecordedSolarKWh-expKWh)
		}
		_ = selfKWh

		b.EstBillWithoutSolar = mathRound((b.RecordedConsumptionKWh*impRate)+b.FixedCharges+b.TaxesFees, 2)
		b.EstNetBillWithSolar = mathRound((impKWh*impRate)-(expKWh*expRate)+b.FixedCharges+b.TaxesFees, 2)
		b.EstSavings = mathRound(b.EstBillWithoutSolar-b.EstNetBillWithSolar, 2)
		b.VarianceVsActual = mathRound(b.ActualBillAmount-b.EstNetBillWithSolar, 2)
		out = append(out, b)
	}
	return out
}
