package com.smarthome.app.data.api

import android.util.Log
import com.smarthome.app.data.model.*
import kotlinx.coroutines.*
import kotlinx.serialization.json.Json
import okhttp3.Request
import okhttp3.Response
import okhttp3.sse.EventSource
import okhttp3.sse.EventSourceListener
import okhttp3.sse.EventSources
import java.util.concurrent.TimeUnit

class SseStreamManager(private val networkClient: NetworkClient) {

    private val tag = "SseStreamManager"
    private var eventSource: EventSource? = null
    @Volatile
    private var isRunning = false
    @Volatile
    private var activeBaseUrl = ""
    @Volatile
    private var activeToken = ""
    private var reconnectJob: Job? = null
    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())

    var onPinUpdate: ((PinUpdateEvent) -> Unit)? = null
    var onNodeStatus: ((NodeStatusEvent) -> Unit)? = null
    var onBreakerTelemetry: ((BreakerTelemetryEvent) -> Unit)? = null
    var onTelemetryUpdate: ((TelemetryUpdateEvent) -> Unit)? = null
    var onRelaySync: ((RelaySyncEvent) -> Unit)? = null
    var onSensorTelemetry: ((SensorTelemetryEvent) -> Unit)? = null
    var onServerNotification: ((ServerNotificationEvent) -> Unit)? = null
    var onHierarchyUpdated: ((String) -> Unit)? = null
    var onTaskUpdate: ((String) -> Unit)? = null
    var onSolarUpdate: ((SolarUpdateEvent) -> Unit)? = null
    var onConnectionChanged: ((Boolean) -> Unit)? = null
    var onUnauthorized: ((String) -> Unit)? = null

    private val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
        coerceInputValues = true
    }

    @Synchronized
    fun start() {
        if (isRunning) return
        isRunning = true
        connect()
    }

    @Synchronized
    fun stop() {
        isRunning = false
        reconnectJob?.cancel()
        reconnectJob = null
        eventSource?.cancel()
        eventSource = null
        onConnectionChanged?.invoke(false)
    }

    @Synchronized
    fun restart() {
        stop()
        start()
    }

    @Synchronized
    fun ensureConnected(baseUrl: String, token: String) {
        val cleanUrl = baseUrl.trim().removeSuffix("/")
        val cleanToken = token.trim()
        if (isRunning && activeBaseUrl == cleanUrl && activeToken == cleanToken && eventSource != null) {
            return
        }
        activeBaseUrl = cleanUrl
        activeToken = cleanToken
        restart()
    }

    private fun connect() {
        if (!isRunning) return
        eventSource?.cancel()
        eventSource = null

        val cleanBase = networkClient.getBaseUrl().trim().removeSuffix("/")
        activeBaseUrl = cleanBase
        activeToken = networkClient.getToken().trim()
        val streamUrl = "$cleanBase/api/v1/mobile/stream"
        val requestBuilder = Request.Builder()
            .url(streamUrl)
            .header("Accept", "text/event-stream")
            .header("Cache-Control", "no-cache")

        val token = networkClient.getToken()
        if (token.isNotBlank()) {
            requestBuilder.header("Authorization", "Bearer $token")
            requestBuilder.header("X-Server-Key", token)
        }

        val request = requestBuilder.build()
        val factory = EventSources.createFactory(networkClient.sseOkHttpClient)

        eventSource = factory.newEventSource(request, object : EventSourceListener() {
            override fun onOpen(eventSource: EventSource, response: Response) {
                Log.d(tag, "SSE connection opened: $streamUrl")
                onConnectionChanged?.invoke(true)
            }

            override fun onEvent(eventSource: EventSource, id: String?, type: String?, data: String) {
                scope.launch {
                    try {
                        when (type) {
                            "connected" -> {
                                onConnectionChanged?.invoke(true)
                            }
                            "pin_update", "relay_state_confirmed" -> {
                                val event = json.decodeFromString<PinUpdateEvent>(data)
                                onPinUpdate?.invoke(event)
                            }
                            "node_status" -> {
                                val event = json.decodeFromString<NodeStatusEvent>(data)
                                onNodeStatus?.invoke(event)
                            }
                            "breaker_telemetry", "breaker_update" -> {
                                val event = json.decodeFromString<BreakerTelemetryEvent>(data)
                                onBreakerTelemetry?.invoke(event)
                            }
                            "telemetry_update" -> {
                                val event = json.decodeFromString<TelemetryUpdateEvent>(data)
                                onTelemetryUpdate?.invoke(event)
                            }
                            "relay_sync" -> {
                                val event = json.decodeFromString<RelaySyncEvent>(data)
                                onRelaySync?.invoke(event)
                            }
                            "sensor_update", "sensor_event" -> {
                                val event = json.decodeFromString<SensorTelemetryEvent>(data)
                                onSensorTelemetry?.invoke(event)
                            }
                            "notification" -> {
                                val event = json.decodeFromString<ServerNotificationEvent>(data)
                                onServerNotification?.invoke(event)
                            }
                            "task_update" -> {
                                onTaskUpdate?.invoke(data)
                            }
                            "solar_update" -> {
                                val event = json.decodeFromString<SolarUpdateEvent>(data)
                                onSolarUpdate?.invoke(event)
                            }
                            "fleet_update", "config_updated", "config_synced",
                            "node_updated", "node_added", "node_deleted", "node_restored",
                            "room_updated", "home_updated" -> {
                                onHierarchyUpdated?.invoke(type ?: "fleet_update")
                            }
                            else -> {
                                Log.v(tag, "SSE event [$type]: $data")
                            }
                        }
                    } catch (e: Exception) {
                        Log.e(tag, "Error parsing SSE event ($type): ${e.message}")
                    }
                }
            }

            override fun onClosed(eventSource: EventSource) {
                Log.d(tag, "SSE connection closed")
                onConnectionChanged?.invoke(false)
                scheduleReconnect()
            }

            override fun onFailure(eventSource: EventSource, t: Throwable?, response: Response?) {
                Log.w(tag, "SSE connection error: ${t?.message ?: response?.code}")
                onConnectionChanged?.invoke(false)
                if (response?.code == 401) {
                    stop()
                    onUnauthorized?.invoke("/api/v1/mobile/stream")
                    return
                }
                scheduleReconnect()
            }
        })
    }

    private fun scheduleReconnect() {
        if (!isRunning) return
        reconnectJob?.cancel()
        reconnectJob = scope.launch {
            delay(3000)
            if (isRunning) {
                Log.d(tag, "Attempting SSE reconnection...")
                connect()
            }
        }
    }
}
