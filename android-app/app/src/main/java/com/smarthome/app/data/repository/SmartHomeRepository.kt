package com.smarthome.app.data.repository

import android.util.Log
import com.smarthome.app.data.api.NetworkClient
import com.smarthome.app.data.api.SseStreamManager
import com.smarthome.app.data.model.*
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

class SmartHomeRepository(
    val networkClient: NetworkClient,
    val settingsRepository: SettingsRepository
) {
    private val tag = "SmartHomeRepository"
    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())

    val sseStreamManager = SseStreamManager(networkClient)

    // Pure real data states - ZERO DUMMY DATA
    private val _bootstrapState = MutableStateFlow(BootstrapResponse())
    val bootstrapState: StateFlow<BootstrapResponse> = _bootstrapState.asStateFlow()

    private val _automationsState = MutableStateFlow<List<AutomationModel>>(emptyList())
    val automationsState: StateFlow<List<AutomationModel>> = _automationsState.asStateFlow()

    private val _energyHistoryState = MutableStateFlow(EnergyHistoryResponse())
    val energyHistoryState: StateFlow<EnergyHistoryResponse> = _energyHistoryState.asStateFlow()

    private val _connectionProfile = MutableStateFlow(ConnectionProfile())
    val connectionProfile: StateFlow<ConnectionProfile> = _connectionProfile.asStateFlow()

    private val _isSseConnected = MutableStateFlow(false)
    val isSseConnected: StateFlow<Boolean> = _isSseConnected.asStateFlow()

    private val _isRefreshing = MutableStateFlow(false)
    val isRefreshing: StateFlow<Boolean> = _isRefreshing.asStateFlow()

    init {
        // SSE real-time streaming listeners
        sseStreamManager.onPinUpdate = { event ->
            handlePinUpdate(event)
        }
        sseStreamManager.onNodeStatus = { event ->
            handleNodeStatus(event)
        }
        sseStreamManager.onBreakerTelemetry = { event ->
            handleBreakerTelemetry(event)
        }
        sseStreamManager.onSensorTelemetry = { event ->
            handleSensorTelemetry(event)
        }
        sseStreamManager.onConnectionChanged = { connected ->
            _isSseConnected.value = connected
        }

        // Listen to settings changes and connect
        scope.launch {
            settingsRepository.connectionProfileFlow.collect { profile ->
                _connectionProfile.update { current ->
                    current.copy(
                        localHost = profile.localHost,
                        localPort = profile.localPort,
                        useTlsLocal = profile.useTlsLocal,
                        remoteUrl = profile.remoteUrl,
                        authToken = profile.authToken,
                        connectionMode = profile.connectionMode
                    )
                }
                evaluateAndConnect()
            }
        }
    }

    suspend fun evaluateAndConnect() = withContext(Dispatchers.IO) {
        val profile = _connectionProfile.value
        _connectionProfile.update { it.copy(connectionState = ConnectionState.CONNECTING) }

        var targetBaseUrl = profile.localUrl
        var finalState = ConnectionState.DISCONNECTED
        var chosenLatency = -1L
        var errorMsg: String? = null

        when (profile.connectionMode) {
            ConnectionMode.LOCAL_ONLY -> {
                val (ok, lat) = networkClient.pingUrl(profile.localUrl)
                if (ok) {
                    targetBaseUrl = profile.localUrl
                    finalState = ConnectionState.CONNECTED_LAN
                    chosenLatency = lat
                } else {
                    finalState = ConnectionState.ERROR
                    errorMsg = "Cannot reach ${profile.localUrl}"
                }
            }
            ConnectionMode.REMOTE_ONLY -> {
                if (profile.remoteUrl.isNotBlank()) {
                    val (ok, lat) = networkClient.pingUrl(profile.remoteUrl)
                    if (ok) {
                        targetBaseUrl = profile.remoteUrl
                        finalState = ConnectionState.CONNECTED_REMOTE
                        chosenLatency = lat
                    } else {
                        finalState = ConnectionState.ERROR
                        errorMsg = "Cannot reach ${profile.remoteUrl}"
                    }
                } else {
                    finalState = ConnectionState.ERROR
                    errorMsg = "Remote Web URL not configured"
                }
            }
            ConnectionMode.AUTO -> {
                // Try Local LAN IP (e.g. 192.168.1.2:9200) first
                val (localOk, localLat) = networkClient.pingUrl(profile.localUrl)
                if (localOk) {
                    targetBaseUrl = profile.localUrl
                    finalState = ConnectionState.CONNECTED_LAN
                    chosenLatency = localLat
                } else if (profile.remoteUrl.isNotBlank()) {
                    // Failover to Remote Web URL
                    val (remoteOk, remoteLat) = networkClient.pingUrl(profile.remoteUrl)
                    if (remoteOk) {
                        targetBaseUrl = profile.remoteUrl
                        finalState = ConnectionState.CONNECTED_REMOTE
                        chosenLatency = remoteLat
                    } else {
                        finalState = ConnectionState.DISCONNECTED
                        errorMsg = "Both Local LAN (${profile.localUrl}) and Remote (${profile.remoteUrl}) are unreachable"
                    }
                } else {
                    finalState = ConnectionState.DISCONNECTED
                    errorMsg = "Unable to connect to ${profile.localUrl}. Check device Wi-Fi or server IP."
                }
            }
        }

        networkClient.updateConnection(targetBaseUrl, profile.authToken)
        _connectionProfile.update {
            it.copy(
                connectionState = finalState,
                latencyMs = chosenLatency,
                activeBaseUrl = targetBaseUrl,
                lastErrorMessage = errorMsg
            )
        }

        if (finalState == ConnectionState.CONNECTED_LAN || finalState == ConnectionState.CONNECTED_REMOTE) {
            refreshBootstrap()
            refreshAutomations()
            refreshEnergyHistory("24h")
            sseStreamManager.restart()
        }
    }

    suspend fun refreshBootstrap() = withContext(Dispatchers.IO) {
        _isRefreshing.value = true
        try {
            val response = networkClient.apiService.getBootstrap()
            if (response.isSuccessful && response.body() != null) {
                val data = response.body()!!
                _bootstrapState.value = data
                Log.d(tag, "Loaded real server bootstrap: ${data.relays.size} relays, ${data.nodes.size} nodes, ${data.rooms.size} rooms")
            } else {
                Log.w(tag, "Bootstrap call failed with HTTP ${response.code()}")
            }
        } catch (e: Exception) {
            Log.e(tag, "Error loading bootstrap from server: ${e.message}")
        } finally {
            _isRefreshing.value = false
        }
    }

    suspend fun refreshAutomations() = withContext(Dispatchers.IO) {
        try {
            val response = networkClient.apiService.getAutomations()
            if (response.isSuccessful && response.body() != null) {
                _automationsState.value = response.body()!!
                Log.d(tag, "Loaded real automations from server: ${_automationsState.value.size} rules")
            }
        } catch (e: Exception) {
            Log.e(tag, "Error loading automations: ${e.message}")
        }
    }

    suspend fun toggleAutomation(id: String) = withContext(Dispatchers.IO) {
        // Optimistic UI toggle
        _automationsState.update { current ->
            current.map { if (it.id == id) it.copy(enabled = !it.enabled) else it }
        }
        try {
            val response = networkClient.apiService.toggleAutomation(id)
            if (response.isSuccessful && response.body() != null) {
                val result = response.body()!!
                _automationsState.update { current ->
                    current.map { if (it.id == id) it.copy(enabled = result.enabled) else it }
                }
            } else {
                refreshAutomations()
            }
        } catch (e: Exception) {
            Log.e(tag, "Error toggling automation: ${e.message}")
            refreshAutomations()
        }
    }

    suspend fun refreshEnergyHistory(range: String = "24h") = withContext(Dispatchers.IO) {
        try {
            val response = networkClient.apiService.getEnergyHistory(range)
            if (response.isSuccessful && response.body() != null) {
                _energyHistoryState.value = response.body()!!
                Log.d(tag, "Loaded real energy history: ${_energyHistoryState.value.history.size} points")
            }
        } catch (e: Exception) {
            Log.e(tag, "Error loading energy history: ${e.message}")
        }
    }

    suspend fun toggleRelay(nodeId: String, channelId: Int) = withContext(Dispatchers.IO) {
        val currentRelay = _bootstrapState.value.relays.find { it.nodeId == nodeId && it.channelId == channelId }
        val targetState = !(currentRelay?.state ?: false)

        updateRelayStateInMemory(nodeId, channelId, targetState)

        try {
            val response = networkClient.apiService.toggleRelay(nodeId, channelId, RelayToggleRequest(targetState))
            if (response.isSuccessful && response.body() != null) {
                val result = response.body()!!
                updateRelayStateInMemory(nodeId, channelId, result.state)
            } else {
                updateRelayStateInMemory(nodeId, channelId, !targetState)
            }
        } catch (e: Exception) {
            Log.e(tag, "Error toggling relay on server: ${e.message}")
            updateRelayStateInMemory(nodeId, channelId, !targetState)
        }
    }

    suspend fun switchBreaker(targetState: Boolean) = withContext(Dispatchers.IO) {
        val prevBreaker = _bootstrapState.value.breaker
        _bootstrapState.update { it.copy(breaker = prevBreaker.copy(switchState = targetState)) }

        try {
            val response = networkClient.apiService.switchBreaker(BreakerSwitchRequest(targetState))
            if (response.isSuccessful && response.body() != null) {
                val res = response.body()!!
                _bootstrapState.update { it.copy(breaker = prevBreaker.copy(switchState = res.state)) }
            } else {
                _bootstrapState.update { it.copy(breaker = prevBreaker) }
            }
        } catch (e: Exception) {
            Log.e(tag, "Error switching breaker on server: ${e.message}")
            _bootstrapState.update { it.copy(breaker = prevBreaker) }
        }
    }

    suspend fun setAllRelays(state: Boolean) = withContext(Dispatchers.IO) {
        _bootstrapState.update { current ->
            val updated = current.relays.map { it.copy(state = state) }
            current.copy(relays = updated)
        }
        try {
            networkClient.apiService.batchRoomRelays(mapOf("room" to "All", "state" to state.toString()))
        } catch (e: Exception) {
            Log.e(tag, "Error in setAllRelays: ${e.message}")
        }
    }

    suspend fun batchRoomRelays(room: String, state: Boolean) = withContext(Dispatchers.IO) {
        _bootstrapState.update { current ->
            val updated = current.relays.map {
                if (it.room.equals(room, ignoreCase = true)) it.copy(state = state) else it
            }
            current.copy(relays = updated)
        }

        try {
            networkClient.apiService.batchRoomRelays(mapOf("room" to room, "state" to state.toString()))
        } catch (e: Exception) {
            Log.e(tag, "Error in batchRoomRelays: ${e.message}")
            refreshBootstrap()
        }
    }

    private fun updateRelayStateInMemory(nodeId: String, channelId: Int, state: Boolean) {
        _bootstrapState.update { current ->
            val updated = current.relays.map {
                if (it.nodeId == nodeId && it.channelId == channelId) it.copy(state = state) else it
            }
            current.copy(relays = updated)
        }
    }

    private fun handlePinUpdate(event: PinUpdateEvent) {
        updateRelayStateInMemory(event.nodeId, event.channelId, event.state)
    }

    private fun handleNodeStatus(event: NodeStatusEvent) {
        _bootstrapState.update { current ->
            val updatedNodes = current.nodes.map {
                if (it.nodeId == event.nodeId) it.copy(isOnline = event.isOnline) else it
            }
            current.copy(nodes = updatedNodes)
        }
    }

    private fun handleBreakerTelemetry(event: BreakerTelemetryEvent) {
        _bootstrapState.update { current ->
            val b = current.breaker
            current.copy(
                breaker = b.copy(
                    online = event.online,
                    switchState = event.switchState,
                    voltageV = event.displayVoltage,
                    currentA = event.displayCurrent,
                    powerW = event.displayPower,
                    totalKWh = event.displayEnergy,
                    frequencyHz = event.displayFrequency,
                    leakageMA = event.displayLeakage,
                    temperatureC = event.displayTemperature,
                    lastUpdated = System.currentTimeMillis()
                )
            )
        }
    }

    private fun handleSensorTelemetry(event: SensorTelemetryEvent) {
        _bootstrapState.update { current ->
            val updatedSensors = current.sensors.map {
                if (it.nodeId == event.nodeId && it.type.equals(event.sensorType, ignoreCase = true)) {
                    it.copy(value = event.value)
                } else it
            }
            current.copy(sensors = updatedSensors)
        }
    }
}
