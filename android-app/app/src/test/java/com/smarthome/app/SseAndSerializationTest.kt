package com.smarthome.app

import com.smarthome.app.data.model.BootstrapResponse
import com.smarthome.app.data.model.BreakerTelemetryEvent
import com.smarthome.app.data.model.MobileSolarResponse
import com.smarthome.app.data.model.NodeStatusEvent
import com.smarthome.app.data.model.ServerNotificationEvent
import com.smarthome.app.data.model.SolarDailyResponse
import com.smarthome.app.data.model.SolarHourlyResponse
import com.smarthome.app.data.model.SolarUpdateEvent
import com.smarthome.app.data.model.TasksListResponse
import com.smarthome.app.data.model.UtilityBillsResponse
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SseAndSerializationTest {

    private val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
        coerceInputValues = true
    }

    @Test
    fun breakerTelemetryNestedDecodedParsesVoltageLeakageAndFaults() {
        val raw = """
            {
              "nodeId": "30487D",
              "isOnline": true,
              "decoded": {
                "switch_state": true,
                "voltage_v": 241.5,
                "current_a": 3.25,
                "power_w": 780.0,
                "frequency_hz": 50.1,
                "leakage_current_ma": 4.2,
                "temperature_c": 38.5,
                "total_energy_kwh": 124.8,
                "faults": {"leakage_alarm": false, "overvoltage_alarm": true},
                "has_alarm": true
              }
            }
        """.trimIndent()

        val event = json.decodeFromString<BreakerTelemetryEvent>(raw)
        assertTrue(event.resolvedOnline)
        assertTrue(event.resolvedSwitchState)
        assertEquals(241.5, event.resolvedVoltage, 0.01)
        assertEquals(3.25, event.resolvedCurrent, 0.01)
        assertEquals(4.2, event.resolvedLeakage, 0.01)
        assertEquals(true, event.decoded?.faults?.get("overvoltage_alarm"))
        assertEquals(false, event.decoded?.faults?.get("leakage_alarm"))
    }

    @Test
    fun serverNotificationEventParsesFlexibleFields() {
        val raw = """
            {
              "id": 42,
              "title": "Circuit Breaker Offline",
              "message": "Mains breaker lost connection",
              "severity": "ERROR",
              "category": "BREAKER",
              "read": 0,
              "metadata": {"node_id": "30487D"}
            }
        """.trimIndent()

        val ev = json.decodeFromString<ServerNotificationEvent>(raw)
        assertEquals("42", ev.id)
        assertEquals("ERROR", ev.severity)
        assertFalse(ev.read)
        assertEquals("30487D", ev.metadata?.resolvedNodeId)
    }

    @Test
    fun nodeStatusEventHandlesSnakeAndCamelCase() {
        val raw = """{"node_id":"esp_living","is_online":0,"status":"Offline"}"""
        val ev = json.decodeFromString<NodeStatusEvent>(raw)
        assertEquals("esp_living", ev.resolvedNodeId)
        assertFalse(ev.resolvedOnline)
    }

    @Test
    fun bootstrapResponsePreservesAssignedRoomsAndRelays() {
        val raw = """
            {
              "success": true,
              "homes": [{"id": 1, "name": "Primary Residence"}],
              "rooms": [{"id": 2, "home_id": 1, "name": "Living Room", "floor": "Ground"}],
              "nodes": [{"node_id": "esp_1", "name": "Hall Node", "room": "Living Room", "room_id": 2, "is_online": 1}],
              "relays": [{"id": 10, "node_id": "esp_1", "channel_id": 1, "name": "Ceiling Light", "room": "Living Room", "state": 1}],
              "breaker": {"online": true, "voltageV": 235.0, "leakageMA": 1.5}
            }
        """.trimIndent()

        val resp = json.decodeFromString<BootstrapResponse>(raw)
        assertEquals(1, resp.homes.size)
        assertEquals("Living Room", resp.rooms.first().name)
        assertEquals("Living Room", resp.nodes.first().resolvedRoom)
        assertTrue(resp.nodes.first().resolvedOnline)
        assertTrue(resp.relays.first().state)
        assertEquals(1.5, resp.breaker.displayLeakage, 0.01)
    }

    @Test
    fun tasksListResponseParsesScheduledTasksAndCounts() {
        val raw = """
            {
              "success": true,
              "nowEpoch": 1700000100,
              "pending_count": 1,
              "retrying_count": 1,
              "failed_count": 0,
              "completed_count": 2,
              "tasks": [
                {
                  "id": 7,
                  "title": "Turn OFF Fan",
                  "source_type": "TIMER",
                  "node_id": "esp1",
                  "channel_id": 2,
                  "target_state": 0,
                  "execute_at": 1700003700,
                  "delay_seconds": 3600,
                  "attempt": 0,
                  "max_attempts": 2,
                  "status": "PENDING",
                  "notify_on_fail": 1
                }
              ]
            }
        """.trimIndent()

        val resp = json.decodeFromString<TasksListResponse>(raw)
        assertTrue(resp.success)
        assertEquals(1, resp.pendingCount)
        assertEquals(1, resp.retryingCount)
        assertEquals(2, resp.completedCount)
        assertEquals(1, resp.tasks.size)
        val t = resp.tasks.first()
        assertEquals(7L, t.id)
        assertFalse(t.targetState)
        assertTrue(t.notifyOnFail)
        assertEquals("PENDING", t.status)
    }

    @Test
    fun solarUpdateEventAndBundleDeserializeInverterMetricsCleanly() {
        val updateJson = """
            {
              "updated_at": "2026-12-13T13:10:00",
              "plant": {
                "total_ac_power_w": 4340.0,
                "total_pv_power_w": 4520.0,
                "total_daily_kwh": 20.85,
                "total_lifetime_kwh": 14250.4,
                "efficiency_pct": 96.0,
                "online_count": 2,
                "fault_count": 0,
                "warning_count": 0
              },
              "inverters": {
                "solarman_sofar": {
                  "id": "solarman_sofar",
                  "name": "Inverter 1 (Sofar Solar)",
                  "online": 1,
                  "latency_ms": 24.0,
                  "device": {"brand": "Sofar Solar", "model": "5KTLM-G2", "firmware": "V2.1"},
                  "status": {"code": 2, "label": "Normal", "has_fault": 0, "fault_registers": {"error_codes_u32": "0x00000000"}},
                  "metrics": {"ac_power_w": 2600, "pv1_voltage_v": 365.4, "insulation_kohm": null, "total_hours": 5120}
                },
                "goodwe_solargo": {
                  "id": "goodwe_solargo",
                  "name": "Inverter 2 (GoodWe)",
                  "online": true,
                  "device": {"brand": "GoodWe", "model": "GW3000-XS"},
                  "status": {"code": 1, "label": "Generating", "has_fault": false},
                  "metrics": {"ac_power_w": 1740, "daily_energy_kwh": 8.4}
                }
              }
            }
        """.trimIndent()

        val ev = json.decodeFromString<SolarUpdateEvent>(updateJson)
        assertEquals(4340.0, ev.plant.totalAcPowerW, 0.01)
        assertEquals(2, ev.plant.onlineCount)
        val inv1 = ev.inverters["solarman_sofar"]!!
        assertTrue(inv1.online)
        assertEquals(2600.0, inv1.metricDouble("ac_power_w") ?: 0.0, 0.01)
        assertEquals(5120.0, inv1.metricDouble("total_hours") ?: 0.0, 0.01)
        assertEquals(null, inv1.metricDouble("insulation_kohm"))

        val bundleJson = """
            {
              "success": true,
              "updated_at": "2026-12-13T13:10:00",
              "plant": {"total_ac_power_w": 4340.0, "online_count": 2},
              "hourly_24h": [{"time_slot": "2026-12-13 12:00", "label": "12:00", "inv1_kwh": 2.1, "inv2_kwh": 1.6, "combined_solar_kwh": 3.7, "consumption_kwh": 1.4, "savings_amount": 22.5}],
              "daily_7d": [{"date": "2026-12-13", "inv1_kwh": 12.4, "inv2_kwh": 8.4, "combined_solar_kwh": 20.8, "consumption_kwh": 11.2}],
              "bills": [{"id": 3, "billing_period": "Dec 2026", "start_date": "2026-12-01", "end_date": "2026-12-13", "actual_bill_amount": 420.0, "recorded_inv1_kwh": 140.0, "recorded_inv2_kwh": 95.0, "variance_vs_actual": -15.5}]
            }
        """.trimIndent()

        val bundle = json.decodeFromString<MobileSolarResponse>(bundleJson)
        assertTrue(bundle.success)
        assertEquals(1, bundle.hourly24h.size)
        assertEquals(3.7, bundle.hourly24h.first().combinedSolarKwh, 0.01)
        assertEquals(1, bundle.daily7d.size)
        assertEquals("Dec 2026", bundle.bills.first().billingPeriod)
        assertEquals(-15.5, bundle.bills.first().varianceVsActual, 0.01)
    }

    @Test
    fun enrichedBootstrapAndSolarSubRoutesParseCleanly() {
        val hourlyRaw = """{"success":true,"hours":[{"label":"10:00","combined_solar_kwh":3.1,"consumption_kwh":1.2}],"totals":{"combined_solar_kwh":3.1,"savings_amount":18.4}}"""
        val dailyRaw = """{"success":true,"days":30,"rows":[{"date":"2026-12-12","inv1_kwh":10.2,"inv2_kwh":7.1,"combined_solar_kwh":17.3}]}"""
        val billsRaw = """{"success":true,"bills":[{"id":5,"billing_period":"Nov 2026","actual_bill_amount":350.0,"est_net_bill_with_solar":342.0,"variance_vs_actual":8.0}]}"""
        val bootRaw = """
            {
              "success": true,
              "solar": {"total_ac_power_w": 3900.0, "total_daily_kwh": 18.2, "online_count": 2},
              "solarLive": {"updated_at": "2026-12-13T12:00:00", "plant": {"total_ac_power_w": 3900.0}},
              "solarBalance": {"solar_ac_power_w": 3900.0, "load_power_w": 1100.0, "exported_w": 2800.0, "self_consumption_pct": 28.2}
            }
        """.trimIndent()

        val hourly = json.decodeFromString<SolarHourlyResponse>(hourlyRaw)
        val daily = json.decodeFromString<SolarDailyResponse>(dailyRaw)
        val bills = json.decodeFromString<UtilityBillsResponse>(billsRaw)
        val boot = json.decodeFromString<BootstrapResponse>(bootRaw)

        assertEquals(18.4, hourly.totals.savingsAmount, 0.01)
        assertEquals(17.3, daily.rows.first().combinedSolarKwh, 0.01)
        assertEquals(8.0, bills.bills.first().varianceVsActual, 0.01)
        assertEquals(3900.0, boot.solar.totalAcPowerW, 0.01)
        assertEquals(2800.0, boot.solarBalance?.exportedW ?: 0.0, 0.01)
    }
}
