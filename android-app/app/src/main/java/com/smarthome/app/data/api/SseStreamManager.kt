package com.smarthome.app.data.api

import android.util.Log
import com.smarthome.app.data.model.BreakerTelemetryEvent
import com.smarthome.app.data.model.NodeStatusEvent
import com.smarthome.app.data.model.PinUpdateEvent
import com.smarthome.app.data.model.SensorTelemetryEvent
import kotlinx.coroutines.*
import kotlinx.serialization.json.Json
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.sse.EventSource
import okhttp3.sse.EventSourceListener
import okhttp3.sse.EventSources
import java.util.concurrent.TimeUnit

class SseStreamManager(private val networkClient: NetworkClient) {

    private val tag = "SseStreamManager"
    private var eventSource: EventSource? = null
    private var isRunning = false
    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())

    var onPinUpdate: ((PinUpdateEvent) -> Unit)? = null
    var onNodeStatus: ((NodeStatusEvent) -> Unit)? = null
    var onBreakerTelemetry: ((BreakerTelemetryEvent) -> Unit)? = null
    var onSensorTelemetry: ((SensorTelemetryEvent) -> Unit)? = null
    var onConnectionChanged: ((Boolean) -> Unit)? = null

    private val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
    }

    private val sseClient: OkHttpClient = networkClient.okHttpClient.newBuilder()
        .readTimeout(0, TimeUnit.MILLISECONDS) // Indefinite read for SSE stream
        .build()

    fun start() {
        if (isRunning) return
        isRunning = true
        connect()
    }

    fun stop() {
        isRunning = false
        eventSource?.cancel()
        eventSource = null
        onConnectionChanged?.invoke(false)
    }

    fun restart() {
        stop()
        start()
    }

    private fun connect() {
        if (!isRunning) return

        val streamUrl = "${networkClient.getBaseUrl()}/api/v1/mobile/stream"
        val requestBuilder = Request.Builder()
            .url(streamUrl)
            .header("Accept", "text/event-stream")

        val token = networkClient.getToken()
        if (token.isNotBlank()) {
            requestBuilder.header("Authorization", "Bearer $token")
            requestBuilder.header("X-Server-Key", token)
        }

        val request = requestBuilder.build()
        val factory = EventSources.createFactory(sseClient)

        eventSource = factory.newEventSource(request, object : EventSourceListener() {
            override fun onOpen(eventSource: EventSource, response: Response) {
                Log.d(tag, "SSE connection opened: $streamUrl")
                onConnectionChanged?.invoke(true)
            }

            override fun onEvent(eventSource: EventSource, id: String?, type: String?, data: String) {
                scope.launch {
                    try {
                        when (type) {
                            "pin_update" -> {
                                val event = json.decodeFromString<PinUpdateEvent>(data)
                                onPinUpdate?.invoke(event)
                            }
                            "node_status" -> {
                                val event = json.decodeFromString<NodeStatusEvent>(data)
                                onNodeStatus?.invoke(event)
                            }
                            "breaker_telemetry" -> {
                                val event = json.decodeFromString<BreakerTelemetryEvent>(data)
                                onBreakerTelemetry?.invoke(event)
                            }
                            "sensor_update" -> {
                                val event = json.decodeFromString<SensorTelemetryEvent>(data)
                                onSensorTelemetry?.invoke(event)
                            }
                            else -> {
                                Log.v(tag, "Unhandled SSE event type: $type, data: $data")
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
                Log.w(tag, "SSE connection error: ${t?.message}")
                onConnectionChanged?.invoke(false)
                scheduleReconnect()
            }
        })
    }

    private fun scheduleReconnect() {
        if (!isRunning) return
        scope.launch {
            delay(3000)
            if (isRunning) {
                Log.d(tag, "Attempting SSE reconnection...")
                connect()
            }
        }
    }
}
