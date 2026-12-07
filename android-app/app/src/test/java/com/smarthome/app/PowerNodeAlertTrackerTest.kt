package com.smarthome.app

import com.smarthome.app.data.model.BreakerModel
import com.smarthome.app.data.model.NodeModel
import com.smarthome.app.data.model.ServerNotificationEvent
import com.smarthome.app.data.model.ServerNotificationMetadata
import com.smarthome.app.data.repository.AlertPreferences
import com.smarthome.app.notifications.AlertCategory
import com.smarthome.app.notifications.AlertSeverity
import com.smarthome.app.notifications.AlertSink
import com.smarthome.app.notifications.PowerNodeAlertTracker
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class PowerNodeAlertTrackerTest {

    data class RecordedAlert(
        val title: String,
        val message: String,
        val severity: AlertSeverity,
        val category: AlertCategory,
        val notifKey: String,
        val targetRoute: String,
        val sendSystemPush: Boolean,
        val serverId: String?,
        val correlatedOutage: Boolean
    )

    private class FakeAlertSink : AlertSink {
        val alerts = mutableListOf<RecordedAlert>()
        override fun postAlert(
            title: String,
            message: String,
            severity: AlertSeverity,
            category: AlertCategory,
            notifKey: String,
            targetRoute: String,
            sendSystemPush: Boolean,
            serverId: String?,
            correlatedOutage: Boolean
        ) {
            alerts.add(
                RecordedAlert(
                    title = title,
                    message = message,
                    severity = severity,
                    category = category,
                    notifKey = notifKey,
                    targetRoute = targetRoute,
                    sendSystemPush = sendSystemPush,
                    serverId = serverId,
                    correlatedOutage = correlatedOutage
                )
            )
        }
    }

    private lateinit var sink: FakeAlertSink
    private lateinit var tracker: PowerNodeAlertTracker

    private fun makeNode(id: String, name: String, online: Boolean, room: String = "Living Room") =
        NodeModel(nodeId = id, name = name, isOnline = online, isOnlineSnake = online, room = room)

    private fun makeBreaker(online: Boolean, voltage: Double = 230.0, switchState: Boolean = true) =
        BreakerModel(online = online, voltageV = voltage, switchState = switchState, lastUpdated = 1000L)

    @Before
    fun setUp() {
        sink = FakeAlertSink()
        tracker = PowerNodeAlertTracker(sink)
        tracker.onServerUrlChanged("http://192.168.1.2:9200")
    }

    @Test
    fun initialBaselineProducesNoAlerts() {
        tracker.onBootstrapUpdated(
            nodes = listOf(makeNode("esp_1", "Living Node", true)),
            breaker = makeBreaker(online = true, voltage = 232.0)
        )
        assertTrue(sink.alerts.isEmpty())
    }

    @Test
    fun nodeOfflineThenOnlineEmitsWarningAndRecovery() {
        tracker.onBootstrapUpdated(
            nodes = listOf(makeNode("esp_1", "Living Node", true)),
            breaker = makeBreaker(online = true)
        )
        tracker.onBootstrapUpdated(
            nodes = listOf(makeNode("esp_1", "Living Node", false)),
            breaker = makeBreaker(online = true)
        )
        assertEquals(1, sink.alerts.size)
        assertEquals(AlertSeverity.WARNING, sink.alerts[0].severity)
        assertTrue(sink.alerts[0].title.contains("Node Offline"))
        assertFalse(sink.alerts[0].correlatedOutage)

        tracker.onBootstrapUpdated(
            nodes = listOf(makeNode("esp_1", "Living Node", true)),
            breaker = makeBreaker(online = true)
        )
        assertEquals(2, sink.alerts.size)
        assertEquals(AlertSeverity.RECOVERY, sink.alerts[1].severity)
        assertTrue(sink.alerts[1].title.contains("Back Online"))
    }

    @Test
    fun breakerOfflineFlagsPowerLossAndCorrelatesNodeOutage() {
        val breakerNode = makeNode("30487D", "Wi-Fi Smart Circuit Breaker", true, "Mains")
        val espNode = makeNode("esp_2", "Bedroom Node", true, "Bedroom")

        tracker.onBootstrapUpdated(listOf(breakerNode, espNode), makeBreaker(online = true, voltage = 235.0))

        // Breaker drops offline first -> suspect outage
        tracker.onBootstrapUpdated(
            listOf(breakerNode.copy(isOnline = false, isOnlineSnake = false), espNode),
            makeBreaker(online = false, voltage = 0.0)
        )
        assertEquals(1, sink.alerts.size)
        assertEquals(AlertSeverity.CRITICAL, sink.alerts[0].severity)
        assertTrue(sink.alerts[0].title.contains("Power Loss or Fault"))

        // ESP node also drops -> tagged as correlated outage
        tracker.onBootstrapUpdated(
            listOf(breakerNode.copy(isOnline = false, isOnlineSnake = false), espNode.copy(isOnline = false, isOnlineSnake = false)),
            makeBreaker(online = false, voltage = 0.0)
        )
        assertEquals(2, sink.alerts.size)
        assertTrue(sink.alerts[1].correlatedOutage)

        // Power comes back
        tracker.onBootstrapUpdated(
            listOf(breakerNode, espNode),
            makeBreaker(online = true, voltage = 238.5)
        )
        val restored = sink.alerts.find { it.title.contains("Power Restored") }
        assertTrue(restored != null)
        assertEquals(AlertSeverity.RECOVERY, restored!!.severity)
    }

    @Test
    fun mainsVoltageOutageAndRecoveryDetectedWhileBreakerOnline() {
        tracker.onBootstrapUpdated(emptyList(), makeBreaker(online = true, voltage = 230.0))
        tracker.onBootstrapUpdated(emptyList(), makeBreaker(online = true, voltage = 12.0))
        assertEquals(1, sink.alerts.size)
        assertTrue(sink.alerts[0].title.contains("Mains Power Loss"))

        tracker.onBootstrapUpdated(emptyList(), makeBreaker(online = true, voltage = 228.0))
        assertEquals(2, sink.alerts.size)
        assertTrue(sink.alerts[1].title.contains("Mains Power Restored"))
    }

    @Test
    fun serverNotificationDeduplicatesWithinWindowAndSkipsRoutinePin() {
        tracker.onServerNotification(
            ServerNotificationEvent(id = "p1", title = "Relay Switched", category = "PIN", severity = "INFO")
        )
        assertTrue(sink.alerts.isEmpty())

        val ev = ServerNotificationEvent(
            id = "n1",
            title = "Node Offline",
            message = "Kitchen node lost connection",
            category = "NODE",
            severity = "WARNING",
            metadata = ServerNotificationMetadata(nodeId = "esp_k")
        )
        tracker.onServerNotification(ev)
        tracker.onServerNotification(ev) // suppressed within 10s window
        assertEquals(1, sink.alerts.size)
        assertEquals("node_esp_k", sink.alerts[0].notifKey)
    }

    @Test
    fun categoryToggleSuppressesSystemPushWhileKeepingHistory() {
        tracker.alertPreferences = AlertPreferences(notifyNodeOffline = false)
        tracker.onBootstrapUpdated(listOf(makeNode("esp_9", "Hall", true)), makeBreaker(online = true))
        tracker.onBootstrapUpdated(listOf(makeNode("esp_9", "Hall", false)), makeBreaker(online = true))

        assertEquals(1, sink.alerts.size)
        assertFalse(sink.alerts[0].sendSystemPush)
    }
}
