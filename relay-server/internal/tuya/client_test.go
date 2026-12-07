package tuya

import "testing"

func TestDecodeDPS_12BitFaultsAndDP126Notices(t *testing.T) {
	// Test every bit of the 12-bit DP 26 fault mask + all 3 bits of DP 126 notice_display
	allFaultBits := (1 << 12) - 1 // 0xFFF = 4095
	dps := map[string]interface{}{
		"17":  float64(2315),   // 231.5 V
		"18":  float64(4200),   // 4.2 A
		"19":  float64(9723),   // 972.3 W
		"26":  float64(allFaultBits),
		"126": float64(7), // outage + arrearage + insufficient
		"114": true,
	}

	dec := decodeDPS(dps)

	if dec.FaultRaw != int64(allFaultBits) {
		t.Fatalf("expected FaultRaw=%d, got %d", allFaultBits, dec.FaultRaw)
	}
	if !dec.HasAlarm {
		t.Fatalf("expected HasAlarm=true when all 12 fault bits set")
	}

	expectedFaultKeys := []string{
		"leakage_alarm",
		"overcurrent_alarm",
		"overvoltage_alarm",
		"undervoltage_alarm",
		"credit_alarm",
		"high_temp_alarm",
		"unbalance_alarm",
		"phase_loss_alarm",
		"reverse_phase_alarm",
		"overpower_alarm",
		"overload_alarm",
		"relay_failure_alarm",
	}
	if len(dec.Faults) != len(expectedFaultKeys) {
		t.Fatalf("expected %d fault keys, got %d", len(expectedFaultKeys), len(dec.Faults))
	}
	for _, k := range expectedFaultKeys {
		if !dec.Faults[k] {
			t.Errorf("expected fault key %q to be true", k)
		}
	}

	if dec.NoticeDisplayRaw != 7 {
		t.Fatalf("expected NoticeDisplayRaw=7, got %d", dec.NoticeDisplayRaw)
	}
	if !dec.OutagePowerNotice || !dec.ArrearageNotice || !dec.InsufficientNotice {
		t.Fatalf("expected all 3 DP 126 notice flags true, got outage=%v arrearage=%v insufficient=%v",
			dec.OutagePowerNotice, dec.ArrearageNotice, dec.InsufficientNotice)
	}
}

func TestDecodeDPS_SingleFaultBitsAndCleanState(t *testing.T) {
	// Only overload_alarm (bit 10) set
	dps := map[string]interface{}{
		"26":  float64(1 << 10),
		"126": float64(1), // outagepwoer_notice only
	}
	dec := decodeDPS(dps)
	if !dec.HasAlarm || !dec.Faults["overload_alarm"] {
		t.Fatalf("expected overload_alarm=true and HasAlarm=true")
	}
	if dec.Faults["leakage_alarm"] || dec.Faults["relay_failure_alarm"] {
		t.Fatalf("unexpected unrelated fault bits set: %+v", dec.Faults)
	}
	if !dec.OutagePowerNotice || dec.ArrearageNotice || dec.InsufficientNotice {
		t.Fatalf("unexpected DP 126 notice flags: outage=%v arrearage=%v insufficient=%v",
			dec.OutagePowerNotice, dec.ArrearageNotice, dec.InsufficientNotice)
	}

	// Clean zero state
	clean := decodeDPS(map[string]interface{}{"26": float64(0), "126": float64(0)})
	if clean.HasAlarm {
		t.Fatalf("expected HasAlarm=false for DP26=0")
	}
	for k, v := range clean.Faults {
		if v {
			t.Errorf("expected clean fault %q=false", k)
		}
	}
}
