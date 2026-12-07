package com.smarthome.app

import com.smarthome.app.data.model.BootstrapResponse
import com.smarthome.app.data.model.BreakerTelemetryEvent
import com.smarthome.app.data.model.NodeStatusEvent
import com.smarthome.app.data.model.ServerNotificationEvent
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
}
