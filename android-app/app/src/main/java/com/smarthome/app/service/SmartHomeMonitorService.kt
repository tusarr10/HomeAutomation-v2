package com.smarthome.app.service

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import com.smarthome.app.SmartHomeApplication
import com.smarthome.app.data.model.ConnectionState
import com.smarthome.app.notifications.SmartHomeNotificationManager
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.combine

class SmartHomeMonitorService : Service() {

    private val scope = CoroutineScope(Dispatchers.Main + SupervisorJob())
    private var monitorJob: Job? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        if (!startForegroundNotification()) {
            stopSelf()
            return
        }
        observeSystemState()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent == null || intent.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }
        if (!startForegroundNotification()) {
            stopSelf()
            return START_NOT_STICKY
        }
        return START_NOT_STICKY
    }

    override fun onTimeout(startId: Int, fgsType: Int) {
        monitorJob?.cancel()
        stopSelf(startId)
    }

    private fun startForegroundNotification(): Boolean {
        val notifManager = SmartHomeApplication.instance.notificationManager
        val initialNotification = notifManager.buildMonitorNotification(
            statusTitle = "SmartHome Live Monitor Active",
            statusBody = "Watching nodes, circuit breaker & mains power status"
        )
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ServiceCompat.startForeground(
                    this,
                    SmartHomeNotificationManager.MONITOR_NOTIFICATION_ID,
                    initialNotification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
                )
            } else {
                startForeground(SmartHomeNotificationManager.MONITOR_NOTIFICATION_ID, initialNotification)
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun observeSystemState() {
        monitorJob?.cancel()
        val app = SmartHomeApplication.instance
        monitorJob = scope.launch {
            combine(
                app.smartHomeRepository.connectionProfile,
                app.smartHomeRepository.bootstrapState,
                app.smartHomeRepository.isSseConnected
            ) { profile, bootstrap, sse ->
                Triple(profile, bootstrap, sse)
            }.collect { (profile, bootstrap, sse) ->
                val connected = profile.connectionState == ConnectionState.CONNECTED_LAN ||
                    profile.connectionState == ConnectionState.CONNECTED_REMOTE
                val onlineNodes = bootstrap.nodes.count { it.resolvedOnline }
                val totalNodes = bootstrap.nodes.size
                val breaker = bootstrap.breaker

                val title = if (connected) {
                    "SmartHome Monitor • ${if (sse) "Live SSE" else "Connected"}"
                } else {
                    "SmartHome Monitor • Reconnecting..."
                }
                val breakerDesc = if (breaker.online) {
                    val stateText = if (breaker.switchState) "ON" else "OFF"
                    "Breaker $stateText (${"%.1f".format(breaker.displayVoltage)}V)"
                } else {
                    "Breaker Offline!"
                }
                val body = if (connected) {
                    "Nodes: $onlineNodes/$totalNodes online • $breakerDesc"
                } else {
                    "Relay Server unreachable (${profile.activeBaseUrl})"
                }
                app.notificationManager.updateMonitorNotification(title, body)
            }
        }
    }

    override fun onDestroy() {
        monitorJob?.cancel()
        scope.cancel()
        super.onDestroy()
    }

    companion object {
        const val ACTION_STOP = "com.smarthome.app.action.STOP_MONITOR"

        fun start(context: Context) {
            try {
                val intent = Intent(context, SmartHomeMonitorService::class.java)
                ContextCompat.startForegroundService(context, intent)
            } catch (_: Exception) {
            }
        }

        fun stop(context: Context) {
            try {
                context.stopService(Intent(context, SmartHomeMonitorService::class.java))
            } catch (_: Exception) {
            }
        }
    }
}
