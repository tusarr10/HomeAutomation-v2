package state

import (
	"testing"

	"smarthome-edge/internal/solar"
)

func TestUpdateSolarSumsIntAndInt32ACPower(t *testing.T) {
	sm := NewStateManager(nil)
	invs := map[string]*solar.InverterSnapshot{
		"solarman_sofar": {
			ID:     "solarman_sofar",
			Name:   "Sofar",
			Online: true,
			Metrics: map[string]interface{}{
				"ac_power_w":       int(980),
				"pv_power_w":       int(1000),
				"daily_energy_kwh": float64(3.85),
				"total_energy_kwh": uint32(3804),
			},
		},
		"goodwe_solargo": {
			ID:     "goodwe_solargo",
			Name:   "GoodWe",
			Online: true,
			Metrics: map[string]interface{}{
				"ac_power_w":       int32(875),
				"pv_power_w":       int(928),
				"daily_energy_kwh": float64(3.40),
				"total_energy_kwh": float64(2462.5),
			},
		},
	}

	snap := sm.UpdateSolar(invs)
	if snap.Plant.TotalACPowerW != 1855 {
		t.Fatalf("expected combined AC 1855 W, got %v", snap.Plant.TotalACPowerW)
	}
	if snap.Plant.OnlineCount != 2 {
		t.Fatalf("expected 2 online, got %d", snap.Plant.OnlineCount)
	}
}
