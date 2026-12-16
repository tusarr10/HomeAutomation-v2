package com.smarthome.app.notifications

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.smarthome.app.MainActivity
import com.smarthome.app.R
import com.smarthome.app.data.model.ServerNotificationEvent
import com.smarthome.app.data.repository.SettingsRepository
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.util.UUID

@Serializable
enum class AlertSeverity {
    CRITICAL,
    WARNING,
    RECOVERY,
    INFO
}

@Serializable
enum class AlertCategory {
    NODE,
    BREAKER,
    POWER,
    SOLAR,
    SERVER
}

@Serializable
data class PowerNodeAlert(
    val id: String = UUID.randomUUID().toString(),
    val title: String,
    val message: String,
    val severity: AlertSeverity,
    val category: AlertCategory,
    val targetRoute: String = "dashboard",
    val timestampMs: Long = System.currentTimeMillis(),
    val isRead: Boolean = false,
    val serverId: String? = null,
    val correlatedOutage: Boolean = false
)

interface AlertSink {
    fun postAlert(
        title: String,
        message: String,
        severity: AlertSeverity,
        category: AlertCategory,
        notifKey: String,
        targetRoute: String = "dashboard",
        sendSystemPush: Boolean = true,
        serverId: String? = null,
        correlatedOutage: Boolean = false
    )
}

class SmartHomeNotificationManager(
    private val context: Context,
    private val settingsRepository: SettingsRepository? = null
) : AlertSink {

    private val systemNotificationManager =
        context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    private val persistScope = CoroutineScope(Dispatchers.IO + SupervisorJob())
    private val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
        encodeDefaults = true
    }

    private val _alertsHistory = MutableStateFlow<List<PowerNodeAlert>>(emptyList())
    val alertsHistory: StateFlow<List<PowerNodeAlert>> = _alertsHistory.asStateFlow()

    private val _unreadCount = MutableStateFlow(0)
    val unreadCount: StateFlow<Int> = _unreadCount.asStateFlow()

    init {
        ensureChannelsCreated()
        loadPersistedAlerts()
    }

    private fun loadPersistedAlerts() {
        val repo = settingsRepository ?: return
        persistScope.launch {
            val raw = repo.loadCachedAlertsJson()
            if (!raw.isNullOrBlank()) {
                val restored = runCatching { json.decodeFromString<List<PowerNodeAlert>>(raw) }.getOrNull()
                if (!restored.isNullOrEmpty()) {
                    _alertsHistory.value = restored.take(80)
                    _unreadCount.value = restored.count { !it.isRead }
                }
            }
        }
    }

    private fun persistAlertsAsync(list: List<PowerNodeAlert>) {
        val repo = settingsRepository ?: return
        persistScope.launch {
            runCatching { repo.saveCachedAlertsJson(json.encodeToString(list.take(80))) }
        }
    }

    fun ensureChannelsCreated() {
        val soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
        val audioAttrs = AudioAttributes.Builder()
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
            .build()

        val alertChannel = NotificationChannel(
            CHANNEL_ALERTS,
            "Power & Node Alerts",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Alerts when a node goes offline, circuit breaker trips/loses power, or power is restored."
            enableVibration(true)
            vibrationPattern = longArrayOf(0, 300, 150, 300)
            setSound(soundUri, audioAttrs)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        }

        val criticalChannel = NotificationChannel(
            CHANNEL_CRITICAL_ALERTS,
            "Critical Breaker & Outage Alarms",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Critical alerts for breaker trips, earth leakage faults, and mains power loss."
            enableVibration(true)
            vibrationPattern = longArrayOf(0, 450, 150, 450)
            setSound(soundUri, audioAttrs)
            setBypassDnd(true)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        }

        val monitorChannel = NotificationChannel(
            CHANNEL_MONITOR,
            "Live SmartHome Monitor",
            NotificationManager.IMPORTANCE_LOW
        ).apply {
            description = "Keeps real-time node & breaker power monitoring active in the background."
            setShowBadge(false)
            enableVibration(false)
            setSound(null, null)
        }

        systemNotificationManager.createNotificationChannel(alertChannel)
        systemNotificationManager.createNotificationChannel(criticalChannel)
        systemNotificationManager.createNotificationChannel(monitorChannel)
    }

    fun hasPostPermission(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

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
        val alert = PowerNodeAlert(
            title = title,
            message = message,
            severity = severity,
            category = category,
            targetRoute = targetRoute,
            serverId = serverId,
            correlatedOutage = correlatedOutage
        )
        var updatedList: List<PowerNodeAlert> = emptyList()
        _alertsHistory.update { list ->
            val deduped = if (!serverId.isNullOrBlank()) list.filterNot { it.serverId == serverId } else list
            updatedList = (listOf(alert) + deduped).take(80)
            updatedList
        }
        _unreadCount.value = updatedList.count { !it.isRead }
        persistAlertsAsync(updatedList)

        if (!sendSystemPush || !hasPostPermission()) return

        ensureChannelsCreated()

        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra(EXTRA_TARGET_ROUTE, targetRoute)
        }
        val notifId = 2000 + (notifKey.hashCode() and 0x0FFF)
        val pendingIntent = PendingIntent.getActivity(
            context,
            notifId,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val channelId = if (severity == AlertSeverity.CRITICAL) CHANNEL_CRITICAL_ALERTS else CHANNEL_ALERTS
        val priority = when (severity) {
            AlertSeverity.CRITICAL -> NotificationCompat.PRIORITY_MAX
            AlertSeverity.WARNING, AlertSeverity.RECOVERY -> NotificationCompat.PRIORITY_HIGH
            AlertSeverity.INFO -> NotificationCompat.PRIORITY_DEFAULT
        }

        val builder = NotificationCompat.Builder(context, channelId)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(message)
            .setStyle(NotificationCompat.BigTextStyle().bigText(message))
            .setPriority(priority)
            .setCategory(
                if (severity == AlertSeverity.CRITICAL) NotificationCompat.CATEGORY_ALARM
                else NotificationCompat.CATEGORY_STATUS
            )
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)

        if (severity == AlertSeverity.CRITICAL || severity == AlertSeverity.WARNING) {
            builder.setVibrate(longArrayOf(0, 300, 150, 300))
        }

        try {
            NotificationManagerCompat.from(context).notify(notifId, builder.build())
        } catch (_: SecurityException) {
            // Permission revoked mid-flight; in-app alert history still retains the alert.
        }
    }

    fun buildMonitorNotification(statusTitle: String, statusBody: String): Notification {
        ensureChannelsCreated()
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val pendingIntent = PendingIntent.getActivity(
            context,
            MONITOR_NOTIFICATION_ID,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(context, CHANNEL_MONITOR)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(statusTitle)
            .setContentText(statusBody)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setContentIntent(pendingIntent)
            .build()
    }

    fun updateMonitorNotification(statusTitle: String, statusBody: String) {
        if (!hasPostPermission()) return
        try {
            NotificationManagerCompat.from(context)
                .notify(MONITOR_NOTIFICATION_ID, buildMonitorNotification(statusTitle, statusBody))
        } catch (_: SecurityException) {
        }
    }

    fun markAllRead() {
        var updatedList: List<PowerNodeAlert> = emptyList()
        _alertsHistory.update { list ->
            updatedList = list.map { it.copy(isRead = true) }
            updatedList
        }
        _unreadCount.value = 0
        persistAlertsAsync(updatedList)
    }

    fun deleteAlert(alertId: String): String? {
        var removedServerId: String? = null
        var updatedList: List<PowerNodeAlert> = emptyList()
        _alertsHistory.update { list ->
            removedServerId = list.find { it.id == alertId }?.serverId
            updatedList = list.filterNot { it.id == alertId }
            updatedList
        }
        _unreadCount.value = updatedList.count { !it.isRead }
        persistAlertsAsync(updatedList)
        return removedServerId
    }

    fun clearAlerts() {
        _alertsHistory.value = emptyList()
        _unreadCount.value = 0
        persistAlertsAsync(emptyList())
    }

    fun mergeServerNotifications(events: List<ServerNotificationEvent>) {
        if (events.isEmpty()) return
        val existingServerIds = _alertsHistory.value.mapNotNull { it.serverId }.toSet()
        val incoming = events
            .filter { ev -> ev.category.uppercase() != "PIN" && ev.id.isNotBlank() && ev.id !in existingServerIds }
            .map { ev ->
                val catUpper = ev.category.trim().uppercase()
                val title = ev.title.ifBlank { "System Notice" }
                val isSolar = catUpper == "SOLAR" || title.contains("Solar", true) || title.contains("Inverter", true)
                val isBreaker = !isSolar && (catUpper == "BREAKER" || title.contains("Breaker", true) || title.contains("Leakage", true))
                val isPower = !isSolar && (catUpper == "POWER" || title.contains("Power", true) || title.contains("Voltage", true))
                val isNode = catUpper == "NODE" || catUpper == "RESTART" || title.contains("Node", true)
                val severity = when (ev.severity.trim().uppercase()) {
                    "ERROR" -> AlertSeverity.CRITICAL
                    "WARNING", "WARN" -> AlertSeverity.WARNING
                    "SUCCESS" -> AlertSeverity.RECOVERY
                    else -> AlertSeverity.INFO
                }
                val category = when {
                    isSolar -> AlertCategory.SOLAR
                    isPower -> AlertCategory.POWER
                    isBreaker -> AlertCategory.BREAKER
                    isNode -> AlertCategory.NODE
                    else -> AlertCategory.SERVER
                }
                val route = when {
                    isSolar -> "solar"
                    isBreaker || isPower -> "breaker"
                    isNode -> "devices"
                    else -> "dashboard"
                }
                PowerNodeAlert(
                    id = "srv_${ev.id}",
                    serverId = ev.id,
                    title = title,
                    message = ev.message.ifBlank { title },
                    severity = severity,
                    category = category,
                    targetRoute = route,
                    isRead = ev.read
                )
            }
        if (incoming.isEmpty()) return
        var updatedList: List<PowerNodeAlert> = emptyList()
        _alertsHistory.update { current ->
            updatedList = (current + incoming).distinctBy { it.serverId ?: it.id }.take(80)
            updatedList
        }
        _unreadCount.value = updatedList.count { !it.isRead }
        persistAlertsAsync(updatedList)
    }

    companion object {
        const val CHANNEL_ALERTS = "smarthome_power_node_alerts"
        const val CHANNEL_CRITICAL_ALERTS = "smarthome_critical_alarms"
        const val CHANNEL_MONITOR = "smarthome_background_monitor"
        const val MONITOR_NOTIFICATION_ID = 1001
        const val EXTRA_TARGET_ROUTE = "extra_target_route"
    }
}
