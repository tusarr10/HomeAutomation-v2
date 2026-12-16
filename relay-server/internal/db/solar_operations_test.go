package db

import (
	"path/filepath"
	"testing"
)

func TestSolarDailyComparisonAndUtilityBills(t *testing.T) {
	tmpDB := filepath.Join(t.TempDir(), "test_solar.db")
	d, err := Open(tmpDB)
	if err != nil {
		t.Fatalf("Open DB failed: %v", err)
	}
	defer d.Close()

	// Seed tariff settings
	if _, err := d.UpdateSolarSettings(map[string]any{
		"tariff_rate":         4.0,
		"solar_export_tariff": 2.0,
		"currency":            "₹",
	}); err != nil {
		t.Fatalf("UpdateSolarSettings failed: %v", err)
	}

	// Record Inverter 1 & Inverter 2 snapshots
	if err := d.RecordSolarSnapshot("solarman_sofar", true, 2200, 2350, 232, 50.0, 10.5, 4300, 40, 0, 0); err != nil {
		t.Fatalf("RecordSolarSnapshot inv1 failed: %v", err)
	}
	if err := d.RecordSolarSnapshot("goodwe_solargo", true, 1800, 1900, 231, 50.0, 8.5, 1250, 38, 0, 0); err != nil {
		t.Fatalf("RecordSolarSnapshot inv2 failed: %v", err)
	}

	// Verify daily comparison aggregates Inv 1, Inv 2, and Combined
	rows, settings := d.GetSolarDailyComparison(7)
	if settings.Currency != "₹" || settings.ImportTariff != 4.0 {
		t.Fatalf("unexpected settings: %+v", settings)
	}
	if len(rows) == 0 {
		t.Fatalf("expected at least today's row")
	}
	today := rows[0]
	if today.Inv1KWh != 10.5 || today.Inv2KWh != 8.5 || today.CombinedSolarKWh != 19.0 {
		t.Fatalf("unexpected today solar breakdown: %+v", today)
	}

	// Write and verify utility bill comparison
	billID, err := d.CreateUtilityBill(UtilityBillRecord{
		BillingPeriod:    "Dec 2026",
		StartDate:        today.Date,
		EndDate:          today.Date,
		GridImportKWh:    5,
		GridExportKWh:    14,
		FixedCharges:     100,
		TaxesFees:        20,
		ActualBillAmount: 110,
		Notes:            "Test bill",
	})
	if err != nil || billID <= 0 {
		t.Fatalf("CreateUtilityBill failed: id=%d err=%v", billID, err)
	}

	bills := d.ListUtilityBills()
	if len(bills) != 1 {
		t.Fatalf("expected 1 bill, got %d", len(bills))
	}
	if bills[0].RecordedInv1KWh != 10.5 || bills[0].RecordedInv2KWh != 8.5 || bills[0].RecordedSolarKWh != 19.0 {
		t.Fatalf("unexpected recorded solar in bill comparison: %+v", bills[0])
	}

	if err := d.DeleteUtilityBill(billID); err != nil {
		t.Fatalf("DeleteUtilityBill failed: %v", err)
	}
	if len(d.ListUtilityBills()) != 0 {
		t.Fatalf("expected 0 bills after delete")
	}

	hourlyRows, _ := d.GetSolarHourly24h()
	if len(hourlyRows) != 24 {
		t.Fatalf("expected 24 hourly slots, got %d", len(hourlyRows))
	}
}
