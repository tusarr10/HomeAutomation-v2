package com.smarthome.app.notifications

import com.smarthome.app.data.model.BreakerModel
import com.smarthome.app.data.model.InverterSnapshot
import com.smarthome.app.data.model.NodeModel
import com.smarthome.app.data.model.ServerNotificationEvent
import com.smarthome.app.data.repository.AlertPreferences
import com.smarthome.app.data.repository.AlertThresholds

class PowerNodeAlertTracker(
    private val alertSink: AlertSink
) {
    @Volatile
    var notificationsEnabled: Boolean = true

    @Volatile
    var alertPreferences: AlertPreferences = AlertPreferences()

    @Volatile
    var alertThresholds: AlertThresholds = AlertThresholds()

    private val lastEmitTimeMs = mutableMapOf<String, Long>()
    private val dedupeWindowMs = 10_000L
    private val thresholdCooldownMs = 60_000L

    private var trackedBaseUrl: String = ""
    private val nodeOnlineMap = mutableMapOf<String, Boolean>()
    private var nodesBaselineSet = false

    private var breakerBaselineSet = false
    private var lastBreakerOnline = false
    private var lastBreakerSwitch = false
    private var lastBreakerVoltage = 0.0
    private var lastActiveFaults = emptySet<String>()
    private var lastHasAlarm = false

    private var breakerSuspectedOutage = false
    private var voltageOutageActive = false
    private var lastManualBreakerSwitchMs = 0L

    private var wasServerConnected = false
    private var serverOutageAlertSent = false

    private val solarOnlineMap = mutableMapOf<String, Boolean>()
    private val solarFaultMap = mutableMapOf<String, Boolean>()
    private var solarBaselineSet = false

    @Synchronized
    fun noteManualBreakerSwitch() {
        lastManualBreakerSwitchMs = System.currentTimeMillis()
    }

    @Synchronized
    fun onServerUrlChanged(newBaseUrl: String) {
        val clean = newBaseUrl.trim().removeSuffix("/")
        if (clean.isNotBlank() && clean != trackedBaseUrl) {
            trackedBaseUrl = clean
            nodeOnlineMap.clear()
            nodesBaselineSet = false
            breakerBaselineSet = false
            breakerSuspectedOutage = false
            voltageOutageActive = false
            wasServerConnected = false
            serverOutageAlertSent = false
            solarOnlineMap.clear()
            solarFaultMap.clear()
            solarBaselineSet = false
        }
    }

    @Synchronized
    fun onServerConnectionStateChanged(isConnected: Boolean, baseUrl: String) {
        onServerUrlChanged(baseUrl)
        if (isConnected) {
            if (serverOutageAlertSent) {
                serverOutageAlertSent = false
                emit(
                    title = "Relay Server Online — Connection Restored",
                    message = "Reconnected to $trackedBaseUrl. Resuming live monitoring.",
                    severity = AlertSeverity.RECOVERY,
                    category = AlertCategory.SERVER,
                    notifKey = "server_reconnected",
                    targetRoute = "dashboard"
                )
            }
            wasServerConnected = true
        } else if (wasServerConnected && !serverOutageAlertSent) {
            serverOutageAlertSent = true
            emit(
                title = "Relay Server Unreachable — Possible Power/Wi-Fi Loss",
                message = "Lost connection to $trackedBaseUrl. Check mains power or network router.",
                severity = AlertSeverity.WARNING,
                category = AlertCategory.SERVER,
                notifKey = "server_disconnected",
                targetRoute = "dashboard"
            )
        }
    }

    @Synchronized
    fun onBootstrapUpdated(nodes: List<NodeModel>, breaker: BreakerModel) {
        evaluateBreakerTransitions(breaker)
        evaluateNodeTransitions(nodes)
    }

    private fun evaluateBreakerTransitions(breaker: BreakerModel) {
        val hasRealData = breaker.lastUpdated > 0L || breaker.online || breaker.displayVoltage > 0.0
        if (!hasRealData) return

        val activeFaults = breaker.faults.filterValues { it }.keys
        val voltage = breaker.displayVoltage
        val leakage = breaker.displayLeakage

        if (!breakerBaselineSet) {
            breakerBaselineSet = true
            lastBreakerOnline = breaker.online
            lastBreakerSwitch = breaker.switchState
            lastBreakerVoltage = voltage
            lastActiveFaults = activeFaults
            lastHasAlarm = breaker.hasAlarm
            if (!breaker.online) {
                breakerSuspectedOutage = true
            }
            return
        }

        // 1. Breaker Offline -> Power Loss or Fault
        if (lastBreakerOnline && !breaker.online) {
            breakerSuspectedOutage = true
            emit(
                title = "Circuit Breaker Offline — Power Loss or Fault!",
                message = "${breaker.deviceName} is offline. Mains power outage or breaker fault may have occurred.",
                severity = AlertSeverity.CRITICAL,
                category = AlertCategory.BREAKER,
                notifKey = "breaker_offline",
                targetRoute = "breaker"
            )
        } else if (!lastBreakerOnline && breaker.online) {
            // 2. Breaker Online -> Power Came Back
            breakerSuspectedOutage = false
            voltageOutageActive = false
            val vDesc = if (voltage > 0) "${"%.1f".format(voltage)} V" else "Telemetry active"
            val sDesc = if (breaker.switchState) "ON" else "OFF"
            emit(
                title = "Power Restored — Circuit Breaker Online",
                message = "${breaker.deviceName} is back online ($vDesc • Breaker $sDesc).",
                severity = AlertSeverity.RECOVERY,
                category = AlertCategory.POWER,
                notifKey = "breaker_online",
                targetRoute = "breaker"
            )
        }

        // 3. Mains Voltage Outage while breaker remains reachable
        if (breaker.online) {
            if (!voltageOutageActive && lastBreakerVoltage >= 80.0 && voltage < 50.0) {
                voltageOutageActive = true
                emit(
                    title = "Mains Power Loss Detected",
                    message = "Supply voltage dropped to ${"%.1f".format(voltage)} V on ${breaker.deviceName}.",
                    severity = AlertSeverity.CRITICAL,
                    category = AlertCategory.POWER,
                    notifKey = "mains_voltage_loss",
                    targetRoute = "breaker"
                )
            } else if (voltageOutageActive && voltage >= 80.0) {
                voltageOutageActive = false
                emit(
                    title = "Mains Power Restored",
                    message = "Supply voltage returned to ${"%.1f".format(voltage)} V on ${breaker.deviceName}.",
                    severity = AlertSeverity.RECOVERY,
                    category = AlertCategory.POWER,
                    notifKey = "mains_voltage_restored",
                    targetRoute = "breaker"
                )
            }
        }

        // 4. Protection Fault / Alarm / Unexpected Trip
        val newFaults = activeFaults - lastActiveFaults
        val newAlarm = !lastHasAlarm && breaker.hasAlarm
        if (newFaults.isNotEmpty() || newAlarm) {
            val faultText = if (newFaults.isNotEmpty()) {
                newFaults.joinToString(", ") { it.replace('_', ' ') }
            } else {
                "Protection Alarm"
            }
            emit(
                title = "Circuit Breaker Fault: $faultText",
                message = "${breaker.deviceName} triggered $faultText (${"%.1f".format(voltage)} V • Leakage ${"%.1f".format(leakage)} mA).",
                severity = AlertSeverity.CRITICAL,
                category = AlertCategory.BREAKER,
                notifKey = "breaker_fault",
                targetRoute = "breaker"
            )
        } else if (
            lastBreakerOnline &&
            breaker.online &&
            lastBreakerSwitch &&
            !breaker.switchState &&
            (System.currentTimeMillis() - lastManualBreakerSwitchMs > 6000L)
        ) {
            emit(
                title = "Circuit Breaker Tripped / Opened",
                message = "${breaker.deviceName} opened unexpectedly (${"%.1f".format(voltage)} V • Leakage ${"%.1f".format(leakage)} mA).",
                severity = AlertSeverity.CRITICAL,
                category = AlertCategory.BREAKER,
                notifKey = "breaker_tripped",
                targetRoute = "breaker"
            )
        }

        // 5. Configurable Threshold Warnings
        if (breaker.online) {
            val th = alertThresholds
            if (voltage > th.highVoltageV && th.highVoltageV > 0) {
                emit(
                    title = "High Voltage Warning (${"%.1f".format(voltage)} V)",
                    message = "${breaker.deviceName} exceeded ${"%.0f".format(th.highVoltageV)} V limit.",
                    severity = AlertSeverity.WARNING,
                    category = AlertCategory.POWER,
                    notifKey = "warn_high_voltage",
                    targetRoute = "breaker",
                    customCooldownMs = thresholdCooldownMs
                )
            } else if (voltage in 50.0..(th.lowVoltageV - 0.1) && th.lowVoltageV > 50.0) {
                emit(
                    title = "Low Voltage Warning (${"%.1f".format(voltage)} V)",
                    message = "${breaker.deviceName} dropped below ${"%.0f".format(th.lowVoltageV)} V.",
                    severity = AlertSeverity.WARNING,
                    category = AlertCategory.POWER,
                    notifKey = "warn_low_voltage",
                    targetRoute = "breaker",
                    customCooldownMs = thresholdCooldownMs
                )
            }
            if (leakage >= th.leakageWarnMa && th.leakageWarnMa > 0) {
                emit(
                    title = "Earth Leakage Elevated (${"%.1f".format(leakage)} mA)",
                    message = "${breaker.deviceName} leakage reached ${"%.1f".format(leakage)} mA (warning at ${"%.0f".format(th.leakageWarnMa)} mA).",
                    severity = AlertSeverity.CRITICAL,
                    category = AlertCategory.BREAKER,
                    notifKey = "warn_leakage",
                    targetRoute = "breaker",
                    customCooldownMs = thresholdCooldownMs
                )
            }
            if (breaker.displayTemperature >= th.highTempC && th.highTempC > 0) {
                emit(
                    title = "Breaker Temperature High (${"%.1f".format(breaker.displayTemperature)}°C)",
                    message = "${breaker.deviceName} temp reached ${"%.1f".format(breaker.displayTemperature)}°C.",
                    severity = AlertSeverity.WARNING,
                    category = AlertCategory.BREAKER,
                    notifKey = "warn_high_temp",
                    targetRoute = "breaker",
                    customCooldownMs = thresholdCooldownMs
                )
            }
        }

        lastBreakerOnline = breaker.online
        lastBreakerSwitch = breaker.switchState
        if (voltage > 0.0) lastBreakerVoltage = voltage
        lastActiveFaults = activeFaults
        lastHasAlarm = breaker.hasAlarm
    }

    private fun evaluateNodeTransitions(nodes: List<NodeModel>) {
        if (nodes.isEmpty()) return

        val regularNodes = nodes.filterNot { isBreakerNode(it) }
        if (!nodesBaselineSet) {
            nodesBaselineSet = true
            regularNodes.forEach { n ->
                nodeOnlineMap[n.resolvedNodeId] = n.resolvedOnline
            }
            return
        }

        regularNodes.forEach { node ->
            val id = node.resolvedNodeId
            if (id.isBlank()) return@forEach
            val currOnline = node.resolvedOnline
            val prevOnline = nodeOnlineMap[id]

            if (prevOnline == null) {
                nodeOnlineMap[id] = currOnline
                return@forEach
            }

            if (prevOnline && !currOnline) {
                nodeOnlineMap[id] = false
                val roomText = node.resolvedRoom
                val causeHint = if (breakerSuspectedOutage) {
                    "Breaker is also offline — possible power outage."
                } else {
                    "Check Wi-Fi connection or power supply."
                }
                emit(
                    title = "Node Offline: ${node.resolvedName}",
                    message = "${node.resolvedName} ($roomText) went offline. $causeHint",
                    severity = AlertSeverity.WARNING,
                    category = AlertCategory.NODE,
                    notifKey = "node_$id",
                    targetRoute = "devices",
                    correlatedOutage = breakerSuspectedOutage
                )
            } else if (!prevOnline && currOnline) {
                nodeOnlineMap[id] = true
                val roomText = node.resolvedRoom
                val ipSuffix = if (node.resolvedIp.isNotBlank()) " (${node.resolvedIp})" else ""
                emit(
                    title = "Node Back Online: ${node.resolvedName}",
                    message = "${node.resolvedName} ($roomText) reconnected$ipSuffix.",
                    severity = AlertSeverity.RECOVERY,
                    category = AlertCategory.NODE,
                    notifKey = "node_$id",
                    targetRoute = "devices"
                )
            }
        }
    }

    private fun isBreakerNode(node: NodeModel): Boolean {
        return node.resolvedNodeId.contains("30487", ignoreCase = true) ||
            node.resolvedName.contains("Breaker", ignoreCase = true) ||
            (node.hardwareType ?: "").contains("breaker", ignoreCase = true)
    }

    @Synchronized
    fun onServerNotification(event: ServerNotificationEvent) {
        val catUpper = event.category.trim().uppercase()
        val title = event.title.trim()
        val message = event.message.trim()
        if (title.isBlank() && message.isBlank()) return

        // Avoid buzzing mobile tray for routine pin switch confirmations
        if (catUpper == "PIN") return

        val isBreakerOrPower = catUpper == "BREAKER" || catUpper == "POWER" ||
            title.contains("Breaker", ignoreCase = true) ||
            title.contains("Power", ignoreCase = true) ||
            title.contains("Leakage", ignoreCase = true) ||
            title.contains("Voltage", ignoreCase = true)
        val isNode = catUpper == "NODE" || catUpper == "RESTART" ||
            title.contains("Node", ignoreCase = true)
        val isSolar = catUpper == "SOLAR" ||
            title.contains("Solar", ignoreCase = true) ||
            title.contains("Inverter", ignoreCase = true)
        val isTaskFailed = catUpper == "TASK_FAILED" || title.contains("Task Failed", ignoreCase = true)

        val sevUpper = event.severity.trim().uppercase()
        val severity = when {
            sevUpper == "ERROR" -> AlertSeverity.CRITICAL
            sevUpper == "WARNING" || sevUpper == "WARN" -> AlertSeverity.WARNING
            sevUpper == "SUCCESS" -> AlertSeverity.RECOVERY
            else -> AlertSeverity.INFO
        }

        // Skip noisy startup / routine INFO messages unless they represent a clear power/node/solar alert
        if (severity == AlertSeverity.INFO && !isBreakerOrPower && !isNode && !isSolar && !isTaskFailed) return

        val category = when {
            isSolar -> AlertCategory.SOLAR
            catUpper == "POWER" -> AlertCategory.POWER
            isBreakerOrPower -> AlertCategory.BREAKER
            isNode -> AlertCategory.NODE
            else -> AlertCategory.SERVER
        }

        val targetRoute = when {
            isSolar -> "solar"
            isTaskFailed -> "automation"
            isBreakerOrPower -> "breaker"
            isNode -> "devices"
            else -> "dashboard"
        }

        val resolvedNodeId = event.metadata?.resolvedNodeId.orEmpty()
        val notifKey = when {
            isSolar && severity == AlertSeverity.CRITICAL -> "solar_fault_${resolvedNodeId.ifBlank { title.hashCode() }}"
            isSolar && (title.contains("Offline", ignoreCase = true) || message.contains("offline", ignoreCase = true)) ->
                "solar_offline_${resolvedNodeId.ifBlank { title.hashCode() }}"
            isSolar && severity == AlertSeverity.RECOVERY ->
                "solar_recovered_${resolvedNodeId.ifBlank { title.hashCode() }}"
            isTaskFailed -> "task_fail_${event.id.ifBlank { title.hashCode() }}"
            title.contains("Breaker Offline", ignoreCase = true) -> "breaker_offline"
            title.contains("Power Restored", ignoreCase = true) && title.contains("Breaker", ignoreCase = true) -> "breaker_online"
            title.contains("Mains Power Loss", ignoreCase = true) -> "mains_voltage_loss"
            title.contains("Mains Power Restored", ignoreCase = true) -> "mains_voltage_restored"
            title.contains("Fault Alarm", ignoreCase = true) -> "breaker_fault"
            title.contains("Tripped", ignoreCase = true) -> "breaker_tripped"
            resolvedNodeId.isNotBlank() && isNode -> "node_$resolvedNodeId"
            event.id.isNotBlank() -> "srv_${event.id}"
            else -> "srv_${catUpper}_${title.hashCode()}"
        }

        emit(
            title = title.ifBlank { "SmartHome Alert" },
            message = message.ifBlank { title },
            severity = severity,
            category = category,
            notifKey = notifKey,
            targetRoute = targetRoute,
            serverId = event.id.takeIf { it.isNotBlank() },
            correlatedOutage = isNode && breakerSuspectedOutage
        )
    }

    @Synchronized
    fun onSolarUpdated(inverters: Map<String, InverterSnapshot>) {
        if (inverters.isEmpty()) return
        if (!solarBaselineSet) {
            solarBaselineSet = true
            inverters.forEach { (key, inv) ->
                solarOnlineMap[key] = inv.online
                solarFaultMap[key] = inv.online && inv.status.hasFault
            }
            return
        }

        inverters.forEach { (key, inv) ->
            val label = inv.name.ifBlank { key }
            val prevOnline = solarOnlineMap[key]
            if (prevOnline != null && prevOnline != inv.online) {
                if (!inv.online) {
                    emit(
                        title = "Solar Inverter Offline: $label",
                        message = "$label went offline${inv.error.takeIf { it.isNotBlank() }?.let { " ($it)" } ?: ""}.",
                        severity = AlertSeverity.WARNING,
                        category = AlertCategory.SOLAR,
                        notifKey = "solar_offline_$key",
                        targetRoute = "solar"
                    )
                } else {
                    val acW = inv.metricDouble("ac_power_w") ?: 0.0
                    emit(
                        title = "Solar Inverter Online: $label",
                        message = "$label is back online (${"%.0f".format(acW)} W AC).",
                        severity = AlertSeverity.RECOVERY,
                        category = AlertCategory.SOLAR,
                        notifKey = "solar_recovered_$key",
                        targetRoute = "solar"
                    )
                }
            }
            solarOnlineMap[key] = inv.online

            val prevFault = solarFaultMap[key] ?: false
            val currFault = inv.online && inv.status.hasFault
            if (!prevFault && currFault) {
                val faultsText = inv.status.faults.joinToString(", ").ifBlank { inv.status.label }
                emit(
                    title = "Solar Inverter Fault: $label",
                    message = "$label reported fault: $faultsText",
                    severity = AlertSeverity.CRITICAL,
                    category = AlertCategory.SOLAR,
                    notifKey = "solar_fault_$key",
                    targetRoute = "solar"
                )
            } else if (prevFault && !currFault) {
                emit(
                    title = "Solar Fault Cleared: $label",
                    message = "$label returned to normal operation (${inv.status.label}).",
                    severity = AlertSeverity.RECOVERY,
                    category = AlertCategory.SOLAR,
                    notifKey = "solar_recovered_$key",
                    targetRoute = "solar"
                )
            }
            solarFaultMap[key] = currFault
        }
    }

    private fun isCategoryPushAllowed(severity: AlertSeverity, category: AlertCategory, notifKey: String): Boolean {
        if (!notificationsEnabled) return false
        val p = alertPreferences
        return when {
            notifKey == "breaker_offline" || notifKey == "mains_voltage_loss" -> p.notifyBreakerPowerLoss
            severity == AlertSeverity.CRITICAL -> p.notifyCriticalFaults
            (category == AlertCategory.POWER || notifKey == "breaker_online") && severity == AlertSeverity.RECOVERY -> p.notifyPowerRestored
            category == AlertCategory.NODE -> p.notifyNodeOffline
            severity == AlertSeverity.INFO || severity == AlertSeverity.WARNING -> p.notifyRoutineWarnings
            else -> true
        }
    }

    private fun emit(
        title: String,
        message: String,
        severity: AlertSeverity,
        category: AlertCategory,
        notifKey: String,
        targetRoute: String,
        serverId: String? = null,
        correlatedOutage: Boolean = false,
        customCooldownMs: Long = dedupeWindowMs
    ) {
        val now = System.currentTimeMillis()
        val dedupeSig = "$notifKey|${severity.name}"
        val lastMs = lastEmitTimeMs[dedupeSig] ?: 0L
        if (now - lastMs < customCooldownMs) return
        lastEmitTimeMs[dedupeSig] = now

        alertSink.postAlert(
            title = title,
            message = message,
            severity = severity,
            category = category,
            notifKey = notifKey,
            targetRoute = targetRoute,
            sendSystemPush = isCategoryPushAllowed(severity, category, notifKey),
            serverId = serverId,
            correlatedOutage = correlatedOutage
        )
    }
}
