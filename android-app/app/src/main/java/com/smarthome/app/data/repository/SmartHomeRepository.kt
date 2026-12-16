package com.smarthome.app.data.repository

import android.util.Log
import com.smarthome.app.data.api.NetworkClient
import com.smarthome.app.data.api.SseStreamManager
import com.smarthome.app.data.model.*
import com.smarthome.app.notifications.AlertCategory
import com.smarthome.app.notifications.AlertSeverity
import com.smarthome.app.notifications.PowerNodeAlert
import com.smarthome.app.notifications.PowerNodeAlertTracker
import com.smarthome.app.notifications.SmartHomeNotificationManager
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong

class SmartHomeRepository(
    val networkClient: NetworkClient,
    val settingsRepository: SettingsRepository,
    val notificationManager: SmartHomeNotificationManager
) {
    private val tag = "SmartHomeRepository"
    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())
    private var livePollingJob: Job? = null
    private var hierarchySyncJob: Job? = null
    private var syncBannerClearJob: Job? = null
    @Volatile
    private var consecutivePollFailures = 0
    @Volatile
    private var hasLiveBootstrap = false
    @Volatile
    private var hasFullHierarchyLoaded = false

    private data class RelayStateOverride(val desiredState: Boolean, val expiresAtMs: Long)
    private val relayMutationEpoch = AtomicLong(0L)
    private val pendingRelayOverrides = ConcurrentHashMap<String, RelayStateOverride>()

    val sseStreamManager = SseStreamManager(networkClient)
    private val alertTracker = PowerNodeAlertTracker(notificationManager)

    val alertsHistory: StateFlow<List<PowerNodeAlert>> = notificationManager.alertsHistory
    val unreadAlertCount: StateFlow<Int> = notificationManager.unreadCount
    val notificationsEnabledFlow: Flow<Boolean> = settingsRepository.notificationsEnabledFlow
    val backgroundMonitorEnabledFlow: Flow<Boolean> = settingsRepository.backgroundMonitorEnabledFlow
    val alertPreferencesFlow: Flow<AlertPreferences> = settingsRepository.alertPreferencesFlow
    val alertThresholdsFlow: Flow<AlertThresholds> = settingsRepository.alertThresholdsFlow

    private val _hierarchySyncBanner = MutableStateFlow<String?>(null)
    val hierarchySyncBanner: StateFlow<String?> = _hierarchySyncBanner.asStateFlow()

    private val _bootstrapState = MutableStateFlow(BootstrapResponse())
    val bootstrapState: StateFlow<BootstrapResponse> = _bootstrapState.asStateFlow()

    private val _automationsState = MutableStateFlow<List<AutomationModel>>(emptyList())
    val automationsState: StateFlow<List<AutomationModel>> = _automationsState.asStateFlow()

    private val _tasksState = MutableStateFlow(TasksListResponse())
    val tasksState: StateFlow<TasksListResponse> = _tasksState.asStateFlow()

    private val _energyHistoryState = MutableStateFlow(EnergyHistoryResponse())
    val energyHistoryState: StateFlow<EnergyHistoryResponse> = _energyHistoryState.asStateFlow()

    private val _solarLiveState = MutableStateFlow(SolarLiveSnapshot())
    val solarLiveState: StateFlow<SolarLiveSnapshot> = _solarLiveState.asStateFlow()

    private val _solarBalanceState = MutableStateFlow(SolarBalance())
    val solarBalanceState: StateFlow<SolarBalance> = _solarBalanceState.asStateFlow()

    private val _solarSettingsState = MutableStateFlow(SolarSettings())
    val solarSettingsState: StateFlow<SolarSettings> = _solarSettingsState.asStateFlow()

    private val _solarProjectionState = MutableStateFlow(SolarProjection())
    val solarProjectionState: StateFlow<SolarProjection> = _solarProjectionState.asStateFlow()

    private val _solarHourlyState = MutableStateFlow(SolarHourlyResponse())
    val solarHourlyState: StateFlow<SolarHourlyResponse> = _solarHourlyState.asStateFlow()

    private val _solarDailyState = MutableStateFlow(SolarDailyResponse())
    val solarDailyState: StateFlow<SolarDailyResponse> = _solarDailyState.asStateFlow()

    private val _solarBillsState = MutableStateFlow<List<UtilityBillRecord>>(emptyList())
    val solarBillsState: StateFlow<List<UtilityBillRecord>> = _solarBillsState.asStateFlow()

    private val _usersState = MutableStateFlow<List<UserRecordModel>>(emptyList())
    val usersState: StateFlow<List<UserRecordModel>> = _usersState.asStateFlow()

    private val _currentUser = MutableStateFlow<UserInfo?>(null)
    val currentUser: StateFlow<UserInfo?> = _currentUser.asStateFlow()

    private val _authSessionState = MutableStateFlow(AuthSessionState.CHECKING)
    val authSessionState: StateFlow<AuthSessionState> = _authSessionState.asStateFlow()

    private val _ownSessionsState = MutableStateFlow<List<AuthSessionModel>>(emptyList())
    val ownSessionsState: StateFlow<List<AuthSessionModel>> = _ownSessionsState.asStateFlow()

    private val _adminRolesState = MutableStateFlow<List<RoleRecordModel>>(emptyList())
    val adminRolesState: StateFlow<List<RoleRecordModel>> = _adminRolesState.asStateFlow()

    private val _adminScopesState = MutableStateFlow<List<UserScopeModel>>(emptyList())
    val adminScopesState: StateFlow<List<UserScopeModel>> = _adminScopesState.asStateFlow()

    private val _forbiddenEvents = MutableSharedFlow<String>(extraBufferCapacity = 8)
    val forbiddenEvents: SharedFlow<String> = _forbiddenEvents.asSharedFlow()

    private val _sessionExpiredEvents = MutableSharedFlow<String>(extraBufferCapacity = 4)
    val sessionExpiredEvents: SharedFlow<String> = _sessionExpiredEvents.asSharedFlow()

    private val handlingUnauthorized = AtomicBoolean(false)

    private val _connectionProfile = MutableStateFlow(ConnectionProfile())
    val connectionProfile: StateFlow<ConnectionProfile> = _connectionProfile.asStateFlow()

    private val _isSseConnected = MutableStateFlow(false)
    val isSseConnected: StateFlow<Boolean> = _isSseConnected.asStateFlow()

    private val _isRefreshing = MutableStateFlow(false)
    val isRefreshing: StateFlow<Boolean> = _isRefreshing.asStateFlow()

    init {
        networkClient.onUnauthorized = { _ ->
            if (_connectionProfile.value.authToken.isNotBlank() || _authSessionState.value == AuthSessionState.AUTHENTICATED) {
                scope.launch {
                    handleSessionExpired("Your session expired or was revoked. Please sign in again.")
                }
            }
        }
        networkClient.onForbidden = { msg ->
            _forbiddenEvents.tryEmit(msg)
        }
        sseStreamManager.onUnauthorized = { _ ->
            scope.launch {
                handleSessionExpired("Live session expired (401). Please sign in again.")
            }
        }

        sseStreamManager.onPinUpdate = { event -> handlePinUpdate(event) }
        sseStreamManager.onNodeStatus = { event -> handleNodeStatus(event) }
        sseStreamManager.onBreakerTelemetry = { event -> handleBreakerTelemetry(event) }
        sseStreamManager.onTelemetryUpdate = { event -> handleTelemetryUpdate(event) }
        sseStreamManager.onRelaySync = { event -> handleRelaySync(event) }
        sseStreamManager.onSensorTelemetry = { event -> handleSensorTelemetry(event) }
        sseStreamManager.onServerNotification = { event -> alertTracker.onServerNotification(event) }
        sseStreamManager.onHierarchyUpdated = { reason -> scheduleHierarchySync(reason) }
        sseStreamManager.onTaskUpdate = { scope.launch { if (_currentUser.value?.canManage == true) refreshTasks() } }
        sseStreamManager.onSolarUpdate = { event -> handleSolarUpdate(event) }
        sseStreamManager.onConnectionChanged = { connected ->
            _isSseConnected.value = connected
        }

        scope.launch {
            val savedToken = settingsRepository.loadAuthToken()
            val savedUser = settingsRepository.loadCurrentUser()
            if (savedToken.isBlank()) {
                _currentUser.value = null
                _authSessionState.value = AuthSessionState.UNAUTHENTICATED
            } else {
                _currentUser.value = savedUser
                if (savedUser != null) {
                    _authSessionState.value = AuthSessionState.AUTHENTICATED
                }
            }
            if (!hasLiveBootstrap && savedToken.isNotBlank()) {
                val cached = settingsRepository.loadCachedBootstrap()
                if (cached != null && !hasLiveBootstrap) {
                    _bootstrapState.value = cached.copy(
                        breaker = cached.breaker.copy(lastUpdated = 0L)
                    )
                }
            }
        }

        scope.launch {
            settingsRepository.notificationsEnabledFlow.collect { enabled ->
                alertTracker.notificationsEnabled = enabled
            }
        }

        scope.launch {
            settingsRepository.alertPreferencesFlow.collect { prefs ->
                alertTracker.alertPreferences = prefs
            }
        }

        scope.launch {
            settingsRepository.alertThresholdsFlow.collect { thresholds ->
                alertTracker.alertThresholds = thresholds
            }
        }

        scope.launch {
            _bootstrapState.collect { snapshot ->
                if (hasLiveBootstrap) {
                    alertTracker.onBootstrapUpdated(snapshot.nodes, snapshot.breaker)
                }
            }
        }

        scope.launch {
            settingsRepository.connectionProfileFlow.collect { profile ->
                val prevUrl = _connectionProfile.value.activeBaseUrl
                if (prevUrl.isNotBlank() && prevUrl != profile.activeBaseUrl) {
                    hasFullHierarchyLoaded = false
                }
                alertTracker.onServerUrlChanged(profile.activeBaseUrl)
                _connectionProfile.update { current ->
                    current.copy(
                        localHost = profile.localHost,
                        localPort = profile.localPort,
                        useTlsLocal = profile.useTlsLocal,
                        remoteUrl = profile.remoteUrl,
                        authToken = profile.authToken,
                        rememberMe = profile.rememberMe,
                        connectionMode = profile.connectionMode
                    )
                }
                if (profile.authToken.isBlank()) {
                    _currentUser.value = null
                    _authSessionState.value = AuthSessionState.UNAUTHENTICATED
                }
                evaluateAndConnect()
            }
        }
    }

    suspend fun evaluateAndConnect() = withContext(Dispatchers.IO) {
        val profile = _connectionProfile.value
        val wasConnected = profile.connectionState == ConnectionState.CONNECTED_LAN ||
            profile.connectionState == ConnectionState.CONNECTED_REMOTE
        val configChanged = networkClient.getBaseUrl().trim().removeSuffix("/") != profile.activeBaseUrl.trim().removeSuffix("/") &&
            wasConnected
        if (!wasConnected || configChanged) {
            _connectionProfile.update { it.copy(connectionState = ConnectionState.CONNECTING) }
        }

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
                val (localOk, localLat) = networkClient.pingUrl(profile.localUrl)
                if (localOk) {
                    targetBaseUrl = profile.localUrl
                    finalState = ConnectionState.CONNECTED_LAN
                    chosenLatency = localLat
                } else if (profile.remoteUrl.isNotBlank()) {
                    val (remoteOk, remoteLat) = networkClient.pingUrl(profile.remoteUrl)
                    if (remoteOk) {
                        targetBaseUrl = profile.remoteUrl
                        finalState = ConnectionState.CONNECTED_REMOTE
                        chosenLatency = remoteLat
                    } else {
                        finalState = ConnectionState.DISCONNECTED
                        errorMsg = "Both Local (${profile.localUrl}) and Remote (${profile.remoteUrl}) unreachable"
                    }
                } else {
                    finalState = ConnectionState.DISCONNECTED
                    errorMsg = "Unable to connect to ${profile.localUrl}. Check Wi-Fi or Server IP."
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

        val connected = finalState == ConnectionState.CONNECTED_LAN || finalState == ConnectionState.CONNECTED_REMOTE
        alertTracker.onServerConnectionStateChanged(connected, targetBaseUrl)

        val hasToken = profile.authToken.isNotBlank()
        if (!hasToken) {
            sseStreamManager.stop()
            _authSessionState.value = AuthSessionState.UNAUTHENTICATED
        } else if (connected) {
            consecutivePollFailures = 0
            val sessionValid = validateSession()
            if (sessionValid) {
                refreshAll()
                sseStreamManager.ensureConnected(targetBaseUrl, profile.authToken)
            } else {
                sseStreamManager.stop()
            }
        } else {
            sseStreamManager.stop()
        }
        ensureSyncLoopRunning()
    }

    private fun scheduleHierarchySync(reason: String) {
        hierarchySyncJob?.cancel()
        hierarchySyncJob = scope.launch {
            delay(150)
            Log.d(tag, "Auto-syncing rooms & devices after server event: $reason")
            coroutineScope {
                launch { refreshBootstrap(silent = true) }
                launch { refreshFullHierarchy() }
            }
            _hierarchySyncBanner.value = "Rooms & devices updated from Relay Server"
            syncBannerClearJob?.cancel()
            syncBannerClearJob = scope.launch {
                delay(3200)
                _hierarchySyncBanner.value = null
            }
        }
    }

    private fun ensureSyncLoopRunning() {
        if (livePollingJob?.isActive == true) return
        livePollingJob = scope.launch {
            var tick = 0
            while (isActive) {
                val st = _connectionProfile.value.connectionState
                if (st == ConnectionState.CONNECTED_LAN || st == ConnectionState.CONNECTED_REMOTE) {
                    delay(5000)
                    tick++
                    val stillConnected = _connectionProfile.value.connectionState == ConnectionState.CONNECTED_LAN ||
                        _connectionProfile.value.connectionState == ConnectionState.CONNECTED_REMOTE
                    val isAuthed = _authSessionState.value == AuthSessionState.AUTHENTICATED &&
                        _connectionProfile.value.authToken.isNotBlank()
                    if (stillConnected && isAuthed) {
                        refreshBootstrap(silent = true)
                        refreshBreakerDetails()
                        if (tick % 2 == 0) {
                            refreshFullHierarchy()
                        }
                    }
                } else {
                    delay(10000)
                    evaluateAndConnect()
                }
            }
        }
    }

    suspend fun refreshAll() = withContext(Dispatchers.IO) {
        if (_connectionProfile.value.authToken.isBlank()) {
            _authSessionState.value = AuthSessionState.UNAUTHENTICATED
            return@withContext
        }
        val user = _currentUser.value
        val canManage = user?.canManage == true
        val isAdmin = user?.isAdmin == true
        coroutineScope {
            launch { refreshBootstrap(silent = false) }
            launch { refreshFullHierarchy() }
            launch { refreshAutomations() }
            if (canManage) {
                launch { refreshBreakerDetails() }
                launch { refreshTasks() }
                launch { refreshEnergyHistory("24h") }
                launch { refreshSolarLive(forceRefresh = false) }
                launch { syncServerNotifications() }
            }
            if (isAdmin) {
                launch { refreshUsers() }
            }
        }
    }

    suspend fun refreshFullHierarchy() = withContext(Dispatchers.IO) {
        try {
            val epochAtStart = relayMutationEpoch.get()
            coroutineScope {
                val nodesDeferred = async { runCatching { networkClient.apiService.getNodesFull() }.getOrNull() }
                val relaysDeferred = async { runCatching { networkClient.apiService.getRelaysFull() }.getOrNull() }
                val homesDeferred = async { runCatching { networkClient.apiService.getHomes() }.getOrNull() }
                val roomsDeferred = async { runCatching { networkClient.apiService.getRooms() }.getOrNull() }

                val nodesResp = nodesDeferred.await()
                val relaysResp = relaysDeferred.await()
                val homesResp = homesDeferred.await()
                val roomsResp = roomsDeferred.await()

                val fullNodes = if (nodesResp?.isSuccessful == true) nodesResp.body() else null
                val fullRelays = if (relaysResp?.isSuccessful == true) relaysResp.body() else null
                val fullHomes = if (homesResp?.isSuccessful == true) homesResp.body()?.homes else null
                val fullRooms = if (roomsResp?.isSuccessful == true) roomsResp.body()?.rooms else null

                val mutationInFlight = relayMutationEpoch.get() != epochAtStart
                _bootstrapState.update { current ->
                    val targetRooms = fullRooms ?: current.rooms
                    val roomNameById = targetRooms.mapNotNull { r ->
                        r.id.toIntOrNull()?.let { id -> id to r.name }
                    }.toMap()

                    val mergedNodes = if (!fullNodes.isNullOrEmpty()) {
                        fullNodes.map { fn ->
                            val isBrk = fn.resolvedNodeId.contains("30487", true) || fn.resolvedName.contains("Breaker", true)
                            val liveMatch = current.nodes.find { it.resolvedNodeId == fn.resolvedNodeId }
                            val onlineState = if (isBrk && current.breaker.lastUpdated > 0L) {
                                current.breaker.online
                            } else {
                                liveMatch?.resolvedOnline ?: fn.resolvedOnline
                            }
                            val resolvedRName = fn.roomName?.takeIf { it.isNotBlank() }
                                ?: liveMatch?.roomName?.takeIf { it.isNotBlank() }
                                ?: roomNameById[fn.roomId]
                            fn.copy(
                                isOnline = onlineState,
                                isOnlineSnake = onlineState,
                                rssi = if ((liveMatch?.rssi ?: 0) != 0) liveMatch!!.rssi else fn.rssi,
                                freeHeap = if ((liveMatch?.resolvedHeap ?: 0L) > 0) liveMatch!!.resolvedHeap else fn.resolvedHeap,
                                room = fn.room?.takeIf { it.isNotBlank() } ?: liveMatch?.room,
                                roomName = resolvedRName
                            )
                        }
                    } else current.nodes

                    val mergedRelays = if (!fullRelays.isNullOrEmpty()) {
                        fullRelays.map { fr ->
                            val nid = fr.resolvedNodeId
                            val chId = fr.resolvedChannelId
                            val liveMatch = current.relays.find { it.resolvedNodeId == nid && it.resolvedChannelId == chId }
                            val rawState = if (mutationInFlight && liveMatch != null) {
                                liveMatch.state
                            } else {
                                liveMatch?.state ?: (fr.state || fr.currentState != 0)
                            }
                            val guardedState = effectiveRelayState(nid, chId, rawState)
                            fr.copy(
                                nodeId = nid,
                                channelId = chId,
                                room = fr.room.trim().ifBlank { "General" },
                                state = guardedState,
                                currentState = if (guardedState) 1 else 0
                            )
                        }
                    } else current.relays

                    if (fullRelays != null || fullRooms != null) {
                        hasFullHierarchyLoaded = true
                    }

                    current.copy(
                        homes = fullHomes ?: current.homes,
                        rooms = targetRooms,
                        nodes = mergedNodes,
                        relays = mergedRelays
                    )
                }
                hasLiveBootstrap = true
                settingsRepository.saveCachedBootstrap(_bootstrapState.value)
            }
        } catch (e: Exception) {
            Log.e(tag, "Error loading full hierarchy: ${e.message}")
        }
    }

    suspend fun refreshBootstrap(silent: Boolean = false) = withContext(Dispatchers.IO) {
        if (!silent) _isRefreshing.value = true
        try {
            val epochAtStart = relayMutationEpoch.get()
            val response = networkClient.apiService.getBootstrap()
            if (response.isSuccessful && response.body() != null) {
                consecutivePollFailures = 0
                val data = response.body()!!
                val mutationInFlight = relayMutationEpoch.get() != epochAtStart
                _bootstrapState.update { current ->
                    // Preserve detailed breaker fields AND rich node/home/room metadata
                    val mergedBreaker = data.breaker.copy(
                        temperatureC = if (data.breaker.temperatureC > 0) data.breaker.temperatureC else current.breaker.temperatureC,
                        ipAddress = current.breaker.ipAddress,
                        deviceName = current.breaker.deviceName,
                        overcurrentLimitA = current.breaker.overcurrentLimitA,
                        overvoltageThreshold = current.breaker.overvoltageThreshold,
                        leakageThresholdMa = current.breaker.leakageThresholdMa,
                        highTempThresholdC = current.breaker.highTempThresholdC,
                        powerFactor = current.breaker.powerFactor,
                        apparentPowerVa = current.breaker.apparentPowerVa,
                        autoRecloseEnabled = current.breaker.autoRecloseEnabled,
                        autoRecloseDelayS = current.breaker.autoRecloseDelayS,
                        powerOnBehavior = current.breaker.powerOnBehavior,
                        modelStr = current.breaker.modelStr,
                        faults = current.breaker.faults,
                        childLock = current.breaker.childLock,
                        hasAlarm = current.breaker.hasAlarm,
                        lastUpdated = System.currentTimeMillis()
                    )
                    val effectiveRooms = if (hasFullHierarchyLoaded && current.rooms.isNotEmpty()) {
                        current.rooms
                    } else {
                        data.rooms.ifEmpty { current.rooms }
                    }
                    val roomNameById = effectiveRooms.mapNotNull { r ->
                        r.id.toIntOrNull()?.let { id -> id to r.name }
                    }.toMap()

                    val mergedNodes = data.nodes.map { n ->
                        val prev = current.nodes.find { it.resolvedNodeId == n.resolvedNodeId }
                        val isBrk = n.resolvedNodeId.contains("30487", true) || n.resolvedName.contains("Breaker", true)
                        val online = if (isBrk) mergedBreaker.online else n.resolvedOnline
                        if (prev != null) {
                            val resolvedRoomName = n.roomName?.takeIf { it.isNotBlank() }
                                ?: prev.roomName?.takeIf { it.isNotBlank() }
                                ?: roomNameById[n.roomId]
                            n.copy(
                                name = n.name.ifBlank { prev.name },
                                nodeNameAlt = n.nodeNameAlt.ifBlank { prev.nodeNameAlt },
                                isOnline = online,
                                isOnlineSnake = online,
                                ip = n.resolvedIp.ifBlank { prev.resolvedIp },
                                mac = n.resolvedMac.ifBlank { prev.resolvedMac },
                                rssi = if (n.rssi != 0) n.rssi else prev.rssi,
                                freeHeap = if (n.resolvedHeap > 0) n.resolvedHeap else prev.resolvedHeap,
                                uptimeSec = if (n.resolvedUptime > 0) n.resolvedUptime else prev.uptimeSec,
                                hardwareType = n.hardwareType?.takeIf { it.isNotBlank() } ?: prev.hardwareType,
                                firmwareVersion = n.firmwareVersion?.takeIf { it.isNotBlank() } ?: prev.firmwareVersion,
                                room = n.room?.takeIf { it.isNotBlank() } ?: prev.room,
                                roomName = resolvedRoomName,
                                roomId = if (n.roomId > 0) n.roomId else prev.roomId,
                                homeId = if (n.homeId > 0) n.homeId else prev.homeId,
                                homeName = n.homeName?.takeIf { it.isNotBlank() } ?: prev.homeName
                            )
                        } else {
                            n.copy(
                                isOnline = online,
                                isOnlineSnake = online,
                                roomName = n.roomName?.takeIf { it.isNotBlank() } ?: roomNameById[n.roomId]
                            )
                        }
                    }

                    val normalizedBootstrapRelays = data.relays.map { dr ->
                        val st = dr.state || dr.currentState != 0
                        dr.copy(
                            nodeId = dr.resolvedNodeId,
                            channelId = dr.resolvedChannelId,
                            room = dr.room.trim().ifBlank { "General" },
                            state = st,
                            currentState = if (st) 1 else 0
                        )
                    }

                    // SQLite (/api/v1/relays) is authoritative for room & channel assignments once loaded;
                    // bootstrap only updates live switch state, while never reverting in-flight/recent toggles.
                    val mergedRelays = if (hasFullHierarchyLoaded && current.relays.isNotEmpty()) {
                        val liveStateByKey = normalizedBootstrapRelays.associateBy(
                            { "${it.resolvedNodeId}_${it.resolvedChannelId}" },
                            { it.state }
                        )
                        val updatedExisting = current.relays.map { cur ->
                            val nid = cur.resolvedNodeId
                            val chId = cur.resolvedChannelId
                            val key = "${nid}_${chId}"
                            val incomingState = if (mutationInFlight) cur.state else (liveStateByKey[key] ?: cur.state)
                            val resolvedState = effectiveRelayState(nid, chId, incomingState)
                            cur.copy(state = resolvedState, currentState = if (resolvedState) 1 else 0)
                        }
                        val existingKeys = current.relays.map { "${it.resolvedNodeId}_${it.resolvedChannelId}" }.toSet()
                        val brandNew = normalizedBootstrapRelays.filter {
                            "${it.resolvedNodeId}_${it.resolvedChannelId}" !in existingKeys
                        }.map { dr ->
                            val st = effectiveRelayState(dr.resolvedNodeId, dr.resolvedChannelId, dr.state)
                            dr.copy(state = st, currentState = if (st) 1 else 0)
                        }
                        updatedExisting + brandNew
                    } else {
                        normalizedBootstrapRelays.map { dr ->
                            val nid = dr.resolvedNodeId
                            val chId = dr.resolvedChannelId
                            val prev = current.relays.find {
                                it.resolvedNodeId == nid && it.resolvedChannelId == chId
                            }
                            val baseState = if (mutationInFlight && prev != null) prev.state else dr.state
                            val guardedState = effectiveRelayState(nid, chId, baseState)
                            if (prev != null) {
                                dr.copy(
                                    room = dr.room.ifBlank { prev.room },
                                    name = dr.name.ifBlank { prev.name },
                                    state = guardedState,
                                    currentState = if (guardedState) 1 else 0
                                )
                            } else {
                                dr.copy(state = guardedState, currentState = if (guardedState) 1 else 0)
                            }
                        }
                    }

                    data.copy(
                        homes = if (hasFullHierarchyLoaded && current.homes.isNotEmpty()) current.homes else data.homes.ifEmpty { current.homes },
                        rooms = effectiveRooms,
                        nodes = mergedNodes,
                        relays = mergedRelays,
                        breaker = mergedBreaker
                    )
                }
                hasLiveBootstrap = true
                data.solarLive?.let { sl ->
                    if (sl.inverters.isNotEmpty() || _solarLiveState.value.inverters.isEmpty()) {
                        _solarLiveState.value = sl
                        alertTracker.onSolarUpdated(sl.inverters)
                    }
                }
                data.solarBalance?.let { _solarBalanceState.value = it }
                data.solarSettings?.let { _solarSettingsState.value = it }
                settingsRepository.saveCachedBootstrap(_bootstrapState.value)
            } else {
                Log.w(tag, "Bootstrap failed with HTTP ${response.code()}")
                handlePollFailure("Relay server returned HTTP ${response.code()}")
            }
        } catch (e: Exception) {
            Log.e(tag, "Error loading bootstrap: ${e.message}")
            handlePollFailure(e.message ?: "Relay server unreachable")
        } finally {
            if (!silent) _isRefreshing.value = false
        }
    }

    private fun handlePollFailure(reason: String) {
        consecutivePollFailures++
        if (consecutivePollFailures >= 2) {
            val baseUrl = _connectionProfile.value.activeBaseUrl
            _connectionProfile.update {
                it.copy(
                    connectionState = ConnectionState.DISCONNECTED,
                    lastErrorMessage = "Connection lost: $reason"
                )
            }
            sseStreamManager.stop()
            alertTracker.onServerConnectionStateChanged(false, baseUrl)
        }
    }

    suspend fun refreshBreakerDetails() = withContext(Dispatchers.IO) {
        try {
            val response = networkClient.apiService.getBreakerFull()
            if (response.isSuccessful && response.body() != null) {
                val full = response.body()!!
                val dec = full.reading?.decoded
                val cfg = full.config
                _bootstrapState.update { current ->
                    val b = current.breaker
                    val isBreakerOnline = full.reading?.online ?: b.online
                    val syncedNodes = current.nodes.map { n ->
                        if (n.nodeId.contains("30487", true) || n.name.contains("Breaker", true)) {
                            n.copy(isOnline = isBreakerOnline, isOnlineSnake = isBreakerOnline)
                        } else n
                    }
                    current.copy(
                        nodes = syncedNodes,
                        breaker = b.copy(
                            online = isBreakerOnline,
                            switchState = dec?.switchState ?: b.switchState,
                            voltageV = dec?.voltageV?.takeIf { it > 0 } ?: b.voltageV,
                            currentA = dec?.currentA ?: b.currentA,
                            powerW = dec?.powerW ?: b.powerW,
                            totalKWh = dec?.totalEnergyKwh?.takeIf { it > 0 } ?: b.totalKWh,
                            leakageMA = dec?.leakageCurrentMa ?: b.leakageMA,
                            frequencyHz = dec?.frequencyHz?.takeIf { it > 0 } ?: b.frequencyHz,
                            temperatureC = dec?.temperatureC ?: b.temperatureC,
                            ipAddress = cfg?.ipAddress?.takeIf { it.isNotBlank() } ?: b.ipAddress,
                            deviceName = cfg?.deviceName?.takeIf { it.isNotBlank() } ?: b.deviceName,
                            overcurrentLimitA = dec?.overcurrentLimitA ?: b.overcurrentLimitA,
                            overvoltageThreshold = dec?.overvoltageThreshold ?: b.overvoltageThreshold,
                            leakageThresholdMa = dec?.leakageThresholdMa ?: b.leakageThresholdMa,
                            highTempThresholdC = dec?.highTempThresholdC ?: b.highTempThresholdC,
                            powerFactor = dec?.powerFactor ?: b.powerFactor,
                            apparentPowerVa = dec?.apparentPowerVa ?: b.apparentPowerVa,
                            autoRecloseEnabled = dec?.autoRecloseEnabled ?: b.autoRecloseEnabled,
                            autoRecloseDelayS = dec?.autoRecloseDelayS ?: b.autoRecloseDelayS,
                            powerOnBehavior = dec?.powerOnBehavior?.takeIf { it.isNotBlank() } ?: b.powerOnBehavior,
                            modelStr = dec?.modelStr?.takeIf { it.isNotBlank() } ?: b.modelStr,
                            faults = dec?.faults?.takeIf { it.isNotEmpty() } ?: b.faults,
                            childLock = dec?.childLock ?: b.childLock,
                            hasAlarm = dec?.hasAlarm ?: b.hasAlarm,
                            lastUpdated = System.currentTimeMillis()
                        )
                    )
                }
            }
        } catch (e: Exception) {
            Log.e(tag, "Error loading breaker details: ${e.message}")
        }
    }

    suspend fun refreshAutomations() = withContext(Dispatchers.IO) {
        try {
            val response = networkClient.apiService.getAutomations()
            if (response.isSuccessful && response.body() != null) {
                _automationsState.value = response.body()!!
            }
        } catch (e: Exception) {
            Log.e(tag, "Error loading automations: ${e.message}")
        }
    }

    suspend fun createAutomation(name: String, trigger: String, condition: String, action: String) = withContext(Dispatchers.IO) {
        try {
            val response = networkClient.apiService.createAutomation(
                CreateAutomationRequest(name = name, trigger = trigger, condition = condition, action = action, enabled = true)
            )
            if (response.isSuccessful) {
                refreshAutomations()
            }
        } catch (e: Exception) {
            Log.e(tag, "Error creating automation: ${e.message}")
        }
    }

    suspend fun toggleAutomation(id: String) = withContext(Dispatchers.IO) {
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

    suspend fun deleteAutomation(id: String) = withContext(Dispatchers.IO) {
        try {
            val response = networkClient.apiService.deleteAutomation(id)
            if (response.isSuccessful) {
                _automationsState.update { current -> current.filterNot { it.id == id } }
            }
        } catch (e: Exception) {
            Log.e(tag, "Error deleting automation: ${e.message}")
        }
    }

    suspend fun triggerAutomation(id: String): String = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.triggerAutomation(id)
            if (resp.isSuccessful) {
                refreshBootstrap(silent = true)
                refreshTasks()
                resp.body()?.message ?: "Scene executed"
            } else {
                "Scene trigger failed (HTTP ${resp.code()})"
            }
        } catch (e: Exception) {
            Log.e(tag, "Error triggering automation: ${e.message}")
            "Trigger error: ${e.message}"
        }
    }

    suspend fun refreshTasks() = withContext(Dispatchers.IO) {
        try {
            val response = networkClient.apiService.getTasks()
            if (response.isSuccessful && response.body() != null) {
                _tasksState.value = response.body()!!
            }
        } catch (e: Exception) {
            Log.e(tag, "Error loading tasks: ${e.message}")
        }
    }

    suspend fun createScheduledTask(request: CreateScheduledTaskRequest): String = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.createTask(request)
            if (resp.isSuccessful && resp.body()?.success == true) {
                refreshTasks()
                resp.body()?.message ?: "Task scheduled"
            } else {
                resp.body()?.error ?: "Failed to schedule task (HTTP ${resp.code()})"
            }
        } catch (e: Exception) {
            Log.e(tag, "Error creating scheduled task: ${e.message}")
            "Schedule error: ${e.message}"
        }
    }

    suspend fun runTaskNow(taskId: Long): String = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.runTaskNow(taskId)
            refreshTasks()
            refreshBootstrap(silent = true)
            resp.body()?.message ?: if (resp.isSuccessful) "Task executed" else "Run failed"
        } catch (e: Exception) {
            "Run error: ${e.message}"
        }
    }

    suspend fun cancelScheduledTask(taskId: Long): String = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.deleteTask(taskId)
            if (resp.isSuccessful) refreshTasks()
            resp.body()?.message ?: if (resp.isSuccessful) "Task cancelled" else "Cancel failed"
        } catch (e: Exception) {
            "Cancel error: ${e.message}"
        }
    }

    suspend fun clearCompletedTasks(): String = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.clearTasks()
            if (resp.isSuccessful) refreshTasks()
            resp.body()?.message ?: "Completed/failed tasks cleared"
        } catch (e: Exception) {
            "Clear error: ${e.message}"
        }
    }

    suspend fun refreshEnergyHistory(range: String = "24h") = withContext(Dispatchers.IO) {
        try {
            val response = networkClient.apiService.getEnergyHistory(range)
            if (response.isSuccessful && response.body() != null) {
                _energyHistoryState.value = response.body()!!
            }
        } catch (e: Exception) {
            Log.e(tag, "Error loading energy history: ${e.message}")
        }
    }

    suspend fun refreshUsers() = withContext(Dispatchers.IO) {
        if (_currentUser.value?.isAdmin != true) {
            _usersState.value = emptyList()
            return@withContext
        }
        try {
            val response = networkClient.apiService.getUsers()
            if (response.isSuccessful && response.body() != null) {
                _usersState.value = response.body()!!.users
            }
        } catch (e: Exception) {
            Log.e(tag, "Error loading users: ${e.message}")
        }
    }

    suspend fun toggleRelay(nodeId: String, channelId: Int) = withContext(Dispatchers.IO) {
        val currentRelay = _bootstrapState.value.relays.find { it.resolvedNodeId == nodeId && it.resolvedChannelId == channelId }
        val targetState = !(currentRelay?.state ?: false)
        setRelayExplicitState(nodeId, channelId, targetState)
    }

    suspend fun setRelayExplicitState(nodeId: String, channelId: Int, targetState: Boolean) = withContext(Dispatchers.IO) {
        val key = "$nodeId:$channelId"
        recordRelayOverride(nodeId, channelId, targetState, ttlMs = 5500L)
        updateRelayStateInMemory(nodeId, channelId, targetState)
        try {
            val response = networkClient.apiService.toggleRelay(nodeId, channelId, RelayToggleRequest(targetState))
            if (response.isSuccessful && response.body() != null) {
                val result = response.body()!!
                recordRelayOverride(nodeId, channelId, result.state, ttlMs = 2800L)
                updateRelayStateInMemory(nodeId, channelId, result.state)
            } else {
                pendingRelayOverrides.remove(key)
                relayMutationEpoch.incrementAndGet()
                updateRelayStateInMemory(nodeId, channelId, !targetState)
            }
        } catch (e: Exception) {
            Log.e(tag, "Error setting relay state: ${e.message}")
            pendingRelayOverrides.remove(key)
            relayMutationEpoch.incrementAndGet()
            updateRelayStateInMemory(nodeId, channelId, !targetState)
        }
    }

    suspend fun switchBreaker(targetState: Boolean) = withContext(Dispatchers.IO) {
        alertTracker.noteManualBreakerSwitch()
        val prevBreaker = _bootstrapState.value.breaker
        _bootstrapState.update { it.copy(breaker = prevBreaker.copy(switchState = targetState)) }

        try {
            val response = networkClient.apiService.switchBreaker(BreakerSwitchRequest(targetState))
            if (response.isSuccessful && response.body() != null) {
                val res = response.body()!!
                _bootstrapState.update { it.copy(breaker = prevBreaker.copy(switchState = res.resolvedState)) }
                delay(400)
                refreshBreakerDetails()
            } else {
                _bootstrapState.update { it.copy(breaker = prevBreaker) }
            }
        } catch (e: Exception) {
            Log.e(tag, "Error switching breaker: ${e.message}")
            _bootstrapState.update { it.copy(breaker = prevBreaker) }
        }
    }

    suspend fun controlBreakerDp(dp: Int, value: Any) = withContext(Dispatchers.IO) {
        val jsonVal = when (value) {
            is Boolean -> JsonPrimitive(value)
            is Number -> JsonPrimitive(value)
            else -> JsonPrimitive(value.toString())
        }
        try {
            networkClient.apiService.controlBreakerDp(BreakerDpRequest(dp = dp, value = jsonVal))
            delay(400)
            refreshBreakerDetails()
        } catch (e: Exception) {
            Log.e(tag, "Error sending breaker DP $dp: ${e.message}")
        }
    }

    suspend fun batchPingNodes() = withContext(Dispatchers.IO) {
        try {
            networkClient.apiService.batchPingNodes()
            refreshBootstrap(silent = false)
            refreshFullHierarchy()
        } catch (e: Exception) {
            Log.e(tag, "Error in batchPingNodes: ${e.message}")
        }
    }

    suspend fun saveNodeConfig(
        nodeId: String,
        name: String,
        ip: String,
        homeId: Int,
        roomId: Int,
        roomName: String,
        authUser: String,
        authPass: String
    ): String = withContext(Dispatchers.IO) {
        try {
            val sResp = networkClient.apiService.updateNodeSettings(
                nodeId,
                UpdateNodeSettingsRequest(
                    name = name,
                    ip = ip,
                    room = roomName,
                    homeId = homeId,
                    roomId = roomId,
                    authUsername = authUser,
                    authPassword = authPass
                )
            )
            val aResp = networkClient.apiService.assignNodeToRoom(
                nodeId,
                AssignNodeRequest(homeId = homeId, roomId = roomId, targetRoom = roomName)
            )
            refreshFullHierarchy()
            refreshBootstrap(silent = true)
            if (sResp.isSuccessful || aResp.isSuccessful) {
                "Node settings & room assignment saved!"
            } else {
                "Failed to save node settings"
            }
        } catch (e: Exception) {
            "Error: ${e.message}"
        }
    }

    suspend fun pingSingleNode(nodeId: String): String = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.pingNode(nodeId)
            refreshFullHierarchy()
            resp.body()?.message ?: if (resp.isSuccessful) "Ping completed" else "Ping failed"
        } catch (e: Exception) {
            "Ping error: ${e.message}"
        }
    }

    suspend fun syncSingleNodePins(nodeId: String): String = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.syncNodePins(nodeId)
            refreshBootstrap(silent = true)
            refreshFullHierarchy()
            resp.body()?.message ?: if (resp.isSuccessful) "Pins synced" else "Pin sync failed"
        } catch (e: Exception) {
            "Sync error: ${e.message}"
        }
    }

    suspend fun togglePairNode(nodeId: String, currentlyPaired: Boolean): String = withContext(Dispatchers.IO) {
        try {
            val resp = if (currentlyPaired) networkClient.apiService.unpairNode(nodeId) else networkClient.apiService.pairNode(nodeId)
            refreshFullHierarchy()
            resp.body()?.message ?: if (resp.isSuccessful) "Pairing updated" else "Failed"
        } catch (e: Exception) {
            "Pair error: ${e.message}"
        }
    }

    suspend fun rebootSingleNode(nodeId: String): String = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.rebootNode(nodeId)
            resp.body()?.message ?: "Reboot command sent"
        } catch (e: Exception) {
            "Reboot error: ${e.message}"
        }
    }

    suspend fun fetchNodeLogs(nodeId: String): List<NodeLogEntry> = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.getNodeLogs(nodeId)
            if (resp.isSuccessful && resp.body() != null) resp.body()!! else emptyList()
        } catch (e: Exception) {
            emptyList()
        }
    }

    suspend fun scanNodeI2c(nodeId: String): String = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.scanNodeI2c(nodeId)
            if (resp.isSuccessful && resp.body() != null) {
                val body = resp.body()!!
                "I2C Scan found ${body.count} device(s): ${body.devices.joinToString()}"
            } else "I2C scan failed"
        } catch (e: Exception) {
            "I2C error: ${e.message}"
        }
    }

    suspend fun provisionNodeI2c(nodeId: String): String = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.provisionNodeI2cChannels(nodeId)
            delay(700)
            refreshBootstrap(silent = true)
            refreshFullHierarchy()
            resp.body()?.message ?: "PCF8574 channels provisioned"
        } catch (e: Exception) {
            "Provision error: ${e.message}"
        }
    }

    suspend fun assignRelayChannelRoom(roomId: Int, nodeId: String, channelId: Int, targetRoom: String) = withContext(Dispatchers.IO) {
        try {
            networkClient.apiService.assignRoomDevices(
                roomId,
                AssignRoomDevicesRequest(
                    relayAssignments = listOf(
                        RelayAssignmentItem(nodeId = nodeId, channelId = channelId, assigned = true, targetRoom = targetRoom)
                    )
                )
            )
            refreshBootstrap(silent = true)
            refreshFullHierarchy()
        } catch (e: Exception) {
            Log.e(tag, "Error assigning relay room: ${e.message}")
        }
    }

    suspend fun createHome(name: String, address: String) = withContext(Dispatchers.IO) {
        try {
            networkClient.apiService.createHome(CreateHomeRequest(name, address))
            refreshFullHierarchy()
        } catch (e: Exception) {
            Log.e(tag, "Error creating home: ${e.message}")
        }
    }

    suspend fun updateHome(homeId: Int, name: String, address: String) = withContext(Dispatchers.IO) {
        try {
            networkClient.apiService.updateHome(homeId, CreateHomeRequest(name, address))
            refreshFullHierarchy()
            refreshBootstrap(silent = true)
        } catch (e: Exception) {
            Log.e(tag, "Error updating home: ${e.message}")
        }
    }

    suspend fun deleteHome(homeId: Int) = withContext(Dispatchers.IO) {
        try {
            networkClient.apiService.deleteHome(homeId)
            refreshFullHierarchy()
            refreshBootstrap(silent = true)
        } catch (e: Exception) {
            Log.e(tag, "Error deleting home: ${e.message}")
        }
    }

    suspend fun createRoom(homeId: Int, name: String, floor: String, icon: String = "room") = withContext(Dispatchers.IO) {
        try {
            networkClient.apiService.createRoom(homeId, CreateRoomRequest(homeId = homeId, name = name, floor = floor, icon = icon))
            refreshFullHierarchy()
        } catch (e: Exception) {
            Log.e(tag, "Error creating room: ${e.message}")
        }
    }

    suspend fun updateRoom(roomId: Int, homeId: Int, name: String, floor: String, icon: String = "room") = withContext(Dispatchers.IO) {
        try {
            networkClient.apiService.updateRoom(roomId, CreateRoomRequest(homeId = homeId, name = name, floor = floor, icon = icon))
            refreshFullHierarchy()
            refreshBootstrap(silent = true)
        } catch (e: Exception) {
            Log.e(tag, "Error updating room: ${e.message}")
        }
    }

    suspend fun deleteRoom(roomId: Int) = withContext(Dispatchers.IO) {
        try {
            networkClient.apiService.deleteRoom(roomId)
            refreshFullHierarchy()
            refreshBootstrap(silent = true)
        } catch (e: Exception) {
            Log.e(tag, "Error deleting room: ${e.message}")
        }
    }

    suspend fun assignChannelsToRoom(roomId: Int, targetRoom: String, assignments: List<RelayAssignmentItem>) = withContext(Dispatchers.IO) {
        if (assignments.isEmpty()) return@withContext
        try {
            networkClient.apiService.assignRoomDevices(
                roomId,
                AssignRoomDevicesRequest(
                    targetRoom = targetRoom,
                    relayAssignments = assignments
                )
            )
            refreshBootstrap(silent = true)
            refreshFullHierarchy()
        } catch (e: Exception) {
            Log.e(tag, "Error assigning channels to room: ${e.message}")
        }
    }

    suspend fun saveRoomLayout(roomId: Int, roomName: String, layoutState: RoomLayoutState): String = withContext(Dispatchers.IO) {
        val patchObj: JsonObject = RoomLayoutCodec.encodePatch(layoutState)
        val optimisticJson = patchObj.toString()

        _bootstrapState.update { current ->
            val updatedRooms = current.rooms.map { room ->
                val matches = (roomId > 0 && room.id == roomId.toString()) ||
                    room.name.equals(roomName, ignoreCase = true)
                if (matches) room.copy(layoutJson = optimisticJson) else room
            }
            current.copy(rooms = updatedRooms)
        }
        settingsRepository.saveCachedBootstrap(_bootstrapState.value)

        if (roomId <= 0) {
            return@withContext "Layout cached locally (room not synced on server)"
        }

        try {
            val response = networkClient.apiService.saveRoomLayout(roomId, patchObj)
            if (response.isSuccessful && response.body() != null) {
                val mergedElement = response.body()!!.layoutJson
                if (mergedElement != null) {
                    val serverJson = mergedElement.toString()
                    _bootstrapState.update { current ->
                        val updatedRooms = current.rooms.map { room ->
                            if (room.id == roomId.toString() || room.name.equals(roomName, ignoreCase = true)) {
                                room.copy(layoutJson = serverJson)
                            } else room
                        }
                        current.copy(rooms = updatedRooms)
                    }
                    settingsRepository.saveCachedBootstrap(_bootstrapState.value)
                }
                response.body()?.message ?: "Room layout saved"
            } else {
                "Server returned HTTP ${response.code()} (layout cached locally)"
            }
        } catch (e: Exception) {
            Log.e(tag, "Error saving room layout: ${e.message}")
            "Saved locally (server offline: ${e.message})"
        }
    }

    suspend fun updateRelayAdvancedConfig(
        nodeId: String,
        channelId: Int,
        name: String,
        room: String,
        function: String,
        icon: String
    ): String = withContext(Dispatchers.IO) {
        val cleanName = name.trim().ifBlank { "Channel $channelId" }
        val cleanRoom = room.trim().ifBlank { "General" }
        val cleanFn = function.trim().ifBlank { "switch" }
        val cleanIcon = icon.trim().ifBlank { "bulb" }

        _bootstrapState.update { current ->
            val updatedRelays = current.relays.map { relay ->
                if (relay.resolvedNodeId == nodeId && relay.resolvedChannelId == channelId) {
                    relay.copy(
                        name = cleanName,
                        room = cleanRoom,
                        function = cleanFn,
                        icon = cleanIcon
                    )
                } else relay
            }
            current.copy(relays = updatedRelays)
        }
        settingsRepository.saveCachedBootstrap(_bootstrapState.value)

        try {
            val resp = networkClient.apiService.updateRelayAdvancedConfig(
                nodeId,
                channelId,
                RelayAdvancedConfigRequest(
                    name = cleanName,
                    room = cleanRoom,
                    function = cleanFn,
                    icon = cleanIcon
                )
            )
            refreshFullHierarchy()
            resp.body()?.message ?: if (resp.isSuccessful) "Appliance updated" else "Update failed (HTTP ${resp.code()})"
        } catch (e: Exception) {
            Log.e(tag, "Error updating relay config: ${e.message}")
            "Config error: ${e.message}"
        }
    }

    suspend fun executeRoomScene(scene: RoomSceneModel): String = withContext(Dispatchers.IO) {
        if (scene.actions.isEmpty()) return@withContext "Scene '${scene.name}' has no actions"
        var executedNow = 0
        var scheduledDelayed = 0
        scene.actions.forEach { action ->
            if (action.delaySec <= 0) {
                setRelayExplicitState(action.nodeId, action.channelId, action.state)
                executedNow++
            } else {
                scheduledDelayed++
                val enqueued = runCatching {
                    networkClient.apiService.createTask(
                        CreateScheduledTaskRequest(
                            title = "${scene.name} (Delayed)",
                            sourceType = "SCENE",
                            nodeId = action.nodeId,
                            channelId = action.channelId,
                            state = action.state,
                            delaySeconds = action.delaySec
                        )
                    ).isSuccessful
                }.getOrDefault(false)
                if (enqueued) {
                    refreshTasks()
                } else {
                    scope.launch {
                        delay(action.delaySec * 1000L)
                        setRelayExplicitState(action.nodeId, action.channelId, action.state)
                    }
                }
            }
        }
        if (scheduledDelayed > 0) {
            "Scene '${scene.name}': $executedNow applied now, $scheduledDelayed timed"
        } else {
            "Scene '${scene.name}' applied ($executedNow switches)"
        }
    }

    suspend fun setAllRelays(state: Boolean) = withContext(Dispatchers.IO) {
        _bootstrapState.value.relays.forEach {
            recordRelayOverride(it.resolvedNodeId, it.resolvedChannelId, state, ttlMs = 5000L)
        }
        _bootstrapState.update { current ->
            val updated = current.relays.map { it.copy(state = state, currentState = if (state) 1 else 0) }
            current.copy(relays = updated)
        }
        try {
            networkClient.apiService.batchHomeRelays(BatchHomeRequest(homeId = 1, state = state))
        } catch (e: Exception) {
            Log.e(tag, "Error in setAllRelays: ${e.message}")
            pendingRelayOverrides.clear()
            refreshBootstrap(silent = true)
        }
    }

    suspend fun batchRoomRelays(room: String, state: Boolean) = withContext(Dispatchers.IO) {
        _bootstrapState.value.relays
            .filter { it.room.equals(room, ignoreCase = true) }
            .forEach { recordRelayOverride(it.resolvedNodeId, it.resolvedChannelId, state, ttlMs = 5000L) }
        _bootstrapState.update { current ->
            val updated = current.relays.map {
                if (it.room.equals(room, ignoreCase = true)) {
                    it.copy(state = state, currentState = if (state) 1 else 0)
                } else it
            }
            current.copy(relays = updated)
        }

        try {
            networkClient.apiService.batchRoomRelays(BatchRoomRequest(room = room, state = state))
        } catch (e: Exception) {
            Log.e(tag, "Error in batchRoomRelays: ${e.message}")
            _bootstrapState.value.relays
                .filter { it.room.equals(room, ignoreCase = true) }
                .forEach { pendingRelayOverrides.remove("${it.resolvedNodeId}:${it.resolvedChannelId}") }
            refreshBootstrap(silent = true)
        }
    }

    private fun recordRelayOverride(nodeId: String, channelId: Int, state: Boolean, ttlMs: Long = 5000L) {
        relayMutationEpoch.incrementAndGet()
        pendingRelayOverrides["$nodeId:$channelId"] = RelayStateOverride(
            desiredState = state,
            expiresAtMs = System.currentTimeMillis() + ttlMs
        )
    }

    private fun effectiveRelayState(nodeId: String, channelId: Int, remoteState: Boolean): Boolean {
        val key = "$nodeId:$channelId"
        val ov = pendingRelayOverrides[key] ?: return remoteState
        val now = System.currentTimeMillis()
        return if (now < ov.expiresAtMs) {
            ov.desiredState
        } else {
            pendingRelayOverrides.remove(key, ov)
            remoteState
        }
    }

    private fun updateRelayStateInMemory(nodeId: String, channelId: Int, state: Boolean) {
        _bootstrapState.update { current ->
            val updated = current.relays.map {
                if (it.resolvedNodeId == nodeId && it.resolvedChannelId == channelId) {
                    it.copy(
                        nodeId = it.resolvedNodeId,
                        channelId = it.resolvedChannelId,
                        state = state,
                        currentState = if (state) 1 else 0
                    )
                } else it
            }
            current.copy(relays = updated)
        }
    }

    private fun handlePinUpdate(event: PinUpdateEvent) {
        val nid = event.resolvedNodeId
        val chId = event.resolvedChannelId
        if (nid.isNotBlank() && chId > 0) {
            val guardedState = effectiveRelayState(nid, chId, event.resolvedState)
            updateRelayStateInMemory(nid, chId, guardedState)
        }
    }

    private fun handleNodeStatus(event: NodeStatusEvent) {
        val nid = event.resolvedNodeId
        if (nid.isBlank()) return
        val isBreaker = nid.contains("30487", ignoreCase = true)
        _bootstrapState.update { current ->
            val updatedNodes = current.nodes.map {
                if (it.resolvedNodeId == nid) {
                    it.copy(isOnline = event.resolvedOnline, isOnlineSnake = event.resolvedOnline)
                } else it
            }
            val updatedBreaker = if (isBreaker) {
                current.breaker.copy(
                    online = event.resolvedOnline,
                    lastUpdated = System.currentTimeMillis()
                )
            } else current.breaker
            current.copy(nodes = updatedNodes, breaker = updatedBreaker)
        }
    }

    fun dismissSyncBanner() {
        _hierarchySyncBanner.value = null
    }

    suspend fun syncServerNotifications() = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.getSystemNotifications()
            if (resp.isSuccessful && resp.body() != null) {
                notificationManager.mergeServerNotifications(resp.body()!!)
            }
        } catch (e: Exception) {
            Log.d(tag, "Server notifications sync skipped: ${e.message}")
        }
    }

    fun markAlertsRead() {
        notificationManager.markAllRead()
        scope.launch {
            runCatching { networkClient.apiService.markSystemNotificationsRead() }
        }
    }

    fun deleteAlert(alertId: String) {
        val serverId = notificationManager.deleteAlert(alertId)
        if (!serverId.isNullOrBlank()) {
            scope.launch {
                runCatching { networkClient.apiService.deleteSystemNotification(serverId) }
            }
        }
    }

    fun clearAlerts() {
        notificationManager.clearAlerts()
        scope.launch {
            runCatching { networkClient.apiService.clearSystemNotifications() }
        }
    }

    fun sendTestAlert() {
        notificationManager.postAlert(
            title = "SmartHome Test Alert",
            message = "Push notifications are active for node offline, breaker fault/power loss, and power restored events.",
            severity = AlertSeverity.INFO,
            category = AlertCategory.BREAKER,
            notifKey = "test_alert",
            targetRoute = "dashboard",
            sendSystemPush = true
        )
    }

    suspend fun setNotificationsEnabled(enabled: Boolean) {
        settingsRepository.setNotificationsEnabled(enabled)
    }

    suspend fun setBackgroundMonitorEnabled(enabled: Boolean) {
        settingsRepository.setBackgroundMonitorEnabled(enabled)
    }

    suspend fun saveAlertPreferences(prefs: AlertPreferences) {
        settingsRepository.saveAlertPreferences(prefs)
    }

    suspend fun saveAlertThresholds(thresholds: AlertThresholds) {
        settingsRepository.saveAlertThresholds(thresholds)
    }

    private fun handleBreakerTelemetry(event: BreakerTelemetryEvent) {
        _bootstrapState.update { current ->
            val b = current.breaker
            val isBreakerOnline = event.resolvedOnline
            val syncedNodes = current.nodes.map { n ->
                if (n.resolvedNodeId.contains("30487", true) || n.resolvedName.contains("Breaker", true)) {
                    n.copy(isOnline = isBreakerOnline, isOnlineSnake = isBreakerOnline)
                } else n
            }
            current.copy(
                nodes = syncedNodes,
                breaker = b.copy(
                    online = isBreakerOnline,
                    switchState = event.resolvedSwitchState,
                    voltageV = event.resolvedVoltage.takeIf { it > 0 } ?: b.voltageV,
                    currentA = event.resolvedCurrent,
                    powerW = event.resolvedPower,
                    totalKWh = event.resolvedEnergy.takeIf { it > 0 } ?: b.totalKWh,
                    frequencyHz = event.resolvedFrequency,
                    leakageMA = event.resolvedLeakage,
                    temperatureC = event.resolvedTemperature.takeIf { it > 0 } ?: b.temperatureC,
                    powerFactor = event.decoded?.powerFactor ?: event.reading?.decoded?.powerFactor ?: b.powerFactor,
                    apparentPowerVa = event.decoded?.apparentPowerVa ?: event.reading?.decoded?.apparentPowerVa ?: b.apparentPowerVa,
                    autoRecloseEnabled = event.decoded?.autoRecloseEnabled ?: event.reading?.decoded?.autoRecloseEnabled ?: b.autoRecloseEnabled,
                    faults = event.decoded?.faults ?: event.reading?.decoded?.faults ?: b.faults,
                    hasAlarm = event.decoded?.hasAlarm ?: event.reading?.decoded?.hasAlarm ?: b.hasAlarm,
                    ipAddress = event.config?.ipAddress?.takeIf { it.isNotBlank() } ?: b.ipAddress,
                    lastUpdated = System.currentTimeMillis()
                )
            )
        }
    }

    private fun handleTelemetryUpdate(event: TelemetryUpdateEvent) {
        val nid = event.resolvedNodeId
        if (nid.isBlank()) return
        _bootstrapState.update { current ->
            val updatedNodes = current.nodes.map { n ->
                if (n.resolvedNodeId == nid) {
                    n.copy(
                        isOnline = true,
                        isOnlineSnake = true,
                        rssi = if (event.rssi != 0) event.rssi else n.rssi,
                        freeHeap = if (event.freeHeap > 0) event.freeHeap else n.freeHeap,
                        uptimeSec = if (event.uptimeSec > 0) event.uptimeSec else n.uptimeSec,
                        ip = event.ip.ifBlank { n.ip }
                    )
                } else n
            }

            val updatedRelays = if (event.channels.isNotEmpty()) {
                current.relays.map { r ->
                    if (r.resolvedNodeId == nid) {
                        val match = event.channels.find { it.resolvedChannelId == r.resolvedChannelId }
                        if (match != null) {
                            val st = effectiveRelayState(nid, r.resolvedChannelId, match.state)
                            r.copy(state = st, currentState = if (st) 1 else 0)
                        } else r
                    } else r
                }
            } else current.relays

            val updatedSensors = if (event.sensors.isNotEmpty()) {
                val otherSensors = current.sensors.filterNot { it.nodeId == nid }
                val newNodeSensors = event.sensors.map { s ->
                    if (s.nodeId.isBlank()) s.copy(nodeId = nid) else s
                }
                otherSensors + newNodeSensors
            } else current.sensors

            current.copy(
                nodes = updatedNodes,
                relays = updatedRelays,
                sensors = updatedSensors
            )
        }
    }

    private fun handleRelaySync(event: RelaySyncEvent) {
        val nid = event.resolvedNodeId
        if (nid.isBlank() || event.channels.isEmpty()) return
        _bootstrapState.update { current ->
            val updatedRelays = current.relays.map { r ->
                if (r.resolvedNodeId == nid) {
                    val match = event.channels.find { it.resolvedChannelId == r.resolvedChannelId }
                    if (match != null) {
                        val st = effectiveRelayState(nid, r.resolvedChannelId, match.state)
                        r.copy(state = st, currentState = if (st) 1 else 0, name = match.name.ifBlank { r.name })
                    } else r
                } else r
            }
            current.copy(relays = updatedRelays)
        }
    }

    private fun handleSensorTelemetry(event: SensorTelemetryEvent) {
        _bootstrapState.update { current ->
            val updatedSensors = current.sensors.map {
                if (it.nodeId == event.nodeId && it.resolvedType.equals(event.sensorType, ignoreCase = true)) {
                    it.copy(value = event.value)
                } else it
            }
            current.copy(sensors = updatedSensors)
        }
    }

    private fun handleSolarUpdate(event: SolarUpdateEvent) {
        _solarLiveState.value = SolarLiveSnapshot(
            success = true,
            updatedAt = event.updatedAt,
            plant = event.plant,
            inverters = event.inverters,
            history = event.history
        )
        recomputeLiveSolarBalance(event.plant)
        alertTracker.onSolarUpdated(event.inverters)
    }

    private fun recomputeLiveSolarBalance(plant: SolarPlantSummary) {
        val b = _bootstrapState.value.breaker
        val loadW = if (b.online) b.displayPower else _solarBalanceState.value.loadPowerW
        val solarAc = plant.totalAcPowerW
        val selfW = minOf(maxOf(solarAc, 0.0), maxOf(loadW, 0.0))
        val exportedW = maxOf(0.0, solarAc - loadW)
        val importedW = maxOf(0.0, loadW - solarAc)
        val netW = kotlin.math.round((loadW - solarAc) * 10.0) / 10.0
        val selfPct = if (solarAc > 0.0) kotlin.math.round((selfW / solarAc) * 1000.0) / 10.0 else 0.0
        val gridIndPct = when {
            loadW > 0.0 -> kotlin.math.round((selfW / loadW) * 1000.0) / 10.0
            solarAc > 0.0 -> 100.0
            else -> 0.0
        }
        _solarBalanceState.update { cur ->
            cur.copy(
                solarAcPowerW = solarAc,
                solarPvPowerW = plant.totalPvPowerW,
                conversionEfficiencyPct = plant.efficiencyPct,
                loadPowerW = loadW,
                netGridPowerW = netW,
                selfConsumedW = selfW,
                exportedW = exportedW,
                importedW = importedW,
                selfConsumptionPct = selfPct,
                gridIndependencePct = gridIndPct,
                todaySolarKwh = plant.totalDailyKwh
            )
        }
    }

    suspend fun refreshSolarBundle() = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.getSolarBundle()
            if (resp.isSuccessful && resp.body() != null) {
                val body = resp.body()!!
                _solarLiveState.value = SolarLiveSnapshot(
                    success = body.success,
                    updatedAt = body.updatedAt,
                    plant = body.plant,
                    inverters = body.inverters,
                    history = body.history
                )
                _solarSettingsState.value = body.settings
                _solarBalanceState.value = body.calculate.liveBalance
                _solarProjectionState.value = body.calculate.projection
                if (body.hourly24h.isNotEmpty()) {
                    _solarHourlyState.value = SolarHourlyResponse(
                        success = body.success,
                        settings = body.settings,
                        hours = body.hourly24h
                    )
                }
                if (body.daily7d.isNotEmpty() && _solarDailyState.value.rows.isEmpty()) {
                    _solarDailyState.value = SolarDailyResponse(
                        success = body.success,
                        days = 7,
                        settings = body.settings,
                        rows = body.daily7d
                    )
                }
                _solarBillsState.value = body.bills
                alertTracker.onSolarUpdated(body.inverters)
            }
        } catch (e: Exception) {
            Log.e(tag, "Error loading solar bundle: ${e.message}")
        }
    }

    suspend fun refreshSolarLive(forceRefresh: Boolean = false) = withContext(Dispatchers.IO) {
        try {
            val resp = if (forceRefresh) {
                networkClient.apiService.refreshSolar()
            } else {
                networkClient.apiService.getSolarLive(refresh = false)
            }
            if (resp.isSuccessful && resp.body() != null) {
                val snap = resp.body()!!
                _solarLiveState.value = snap
                recomputeLiveSolarBalance(snap.plant)
                alertTracker.onSolarUpdated(snap.inverters)
            }
        } catch (e: Exception) {
            Log.e(tag, "Error refreshing solar live: ${e.message}")
        }
    }

    suspend fun refreshSolarHourly() = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.getSolarHourly()
            if (resp.isSuccessful && resp.body() != null) {
                val body = resp.body()!!
                _solarHourlyState.value = body
                _solarSettingsState.value = body.settings
            }
        } catch (e: Exception) {
            Log.e(tag, "Error loading solar hourly: ${e.message}")
        }
    }

    suspend fun refreshSolarDaily(days: Int = 30) = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.getSolarDaily(days)
            if (resp.isSuccessful && resp.body() != null) {
                val body = resp.body()!!
                _solarDailyState.value = body
                _solarSettingsState.value = body.settings
            }
        } catch (e: Exception) {
            Log.e(tag, "Error loading solar daily ($days): ${e.message}")
        }
    }

    suspend fun refreshSolarCalculation() = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.getSolarCalculation()
            if (resp.isSuccessful && resp.body() != null) {
                val body = resp.body()!!
                _solarSettingsState.value = body.settings
                _solarBalanceState.value = body.liveBalance
                _solarProjectionState.value = body.projection
            }
        } catch (e: Exception) {
            Log.e(tag, "Error loading solar calc: ${e.message}")
        }
    }

    suspend fun saveSolarCalculation(req: SolarCalculateRequest): String = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.calculateSolar(req)
            if (resp.isSuccessful && resp.body() != null) {
                val body = resp.body()!!
                _solarSettingsState.value = body.settings
                _solarBalanceState.value = body.liveBalance
                _solarProjectionState.value = body.projection
                refreshSolarHourly()
                refreshSolarDaily(_solarDailyState.value.days.coerceAtLeast(7))
                "Tariff & ROI settings updated"
            } else {
                "Failed to save tariff (${resp.code()})"
            }
        } catch (e: Exception) {
            "Tariff error: ${e.message}"
        }
    }

    suspend fun refreshSolarBills() = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.getSolarBills()
            if (resp.isSuccessful && resp.body() != null) {
                _solarBillsState.value = resp.body()!!.bills
            }
        } catch (e: Exception) {
            Log.e(tag, "Error loading solar bills: ${e.message}")
        }
    }

    suspend fun createSolarBill(req: CreateUtilityBillRequest): String = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.createSolarBill(req)
            if (resp.isSuccessful && resp.body() != null) {
                _solarBillsState.value = resp.body()!!.bills
                "Utility bill logged & compared"
            } else {
                resp.body()?.error ?: "Failed to save bill (${resp.code()})"
            }
        } catch (e: Exception) {
            "Bill error: ${e.message}"
        }
    }

    suspend fun deleteSolarBill(id: Long): String = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.deleteSolarBill(id)
            if (resp.isSuccessful && resp.body() != null) {
                _solarBillsState.value = resp.body()!!.bills
                "Utility bill removed"
            } else {
                resp.body()?.error ?: "Delete failed (${resp.code()})"
            }
        } catch (e: Exception) {
            "Delete error: ${e.message}"
        }
    }

    // ==================== Phase 9: Auth, Sessions & RBAC Administration ====================

    private fun parseHttpError(errorBodyText: String?, fallback: String): String {
        if (errorBodyText.isNullOrBlank()) return fallback
        return runCatching {
            val obj = networkClient.json.parseToJsonElement(errorBodyText) as? JsonObject
            val err = (obj?.get("error") as? JsonPrimitive)?.content
            val msg = (obj?.get("message") as? JsonPrimitive)?.content
            err?.takeIf { it.isNotBlank() } ?: msg?.takeIf { it.isNotBlank() } ?: fallback
        }.getOrDefault(fallback)
    }

    suspend fun handleSessionExpired(reason: String = "Session expired or revoked") = withContext(Dispatchers.IO) {
        if (!handlingUnauthorized.compareAndSet(false, true)) return@withContext
        try {
            sseStreamManager.stop()
            settingsRepository.clearAuthSession()
            networkClient.updateConnection(networkClient.getBaseUrl(), "")
            _connectionProfile.update { it.copy(authToken = "") }
            _currentUser.value = null
            _authSessionState.value = AuthSessionState.UNAUTHENTICATED
            _usersState.value = emptyList()
            _adminRolesState.value = emptyList()
            _adminScopesState.value = emptyList()
            _ownSessionsState.value = emptyList()
            _tasksState.value = TasksListResponse()
            _automationsState.value = emptyList()
            _bootstrapState.value = BootstrapResponse()
            hasLiveBootstrap = false
            hasFullHierarchyLoaded = false
            _sessionExpiredEvents.tryEmit(reason)
        } finally {
            handlingUnauthorized.set(false)
        }
    }

    suspend fun validateSession(): Boolean = withContext(Dispatchers.IO) {
        val token = _connectionProfile.value.authToken.ifBlank { settingsRepository.loadAuthToken() }
        if (token.isBlank()) {
            _currentUser.value = null
            _authSessionState.value = AuthSessionState.UNAUTHENTICATED
            return@withContext false
        }
        networkClient.updateConnection(_connectionProfile.value.activeBaseUrl, token)
        return@withContext try {
            val resp = networkClient.apiService.getAuthMe()
            when {
                resp.isSuccessful && resp.body()?.user != null -> {
                    val liveUser = resp.body()!!.user!!
                    _currentUser.value = liveUser
                    _authSessionState.value = AuthSessionState.AUTHENTICATED
                    settingsRepository.saveCurrentUser(liveUser)
                    true
                }
                resp.code() == 401 -> {
                    handleSessionExpired("Your session expired or was revoked. Please sign in again.")
                    false
                }
                else -> {
                    val cached = _currentUser.value ?: settingsRepository.loadCurrentUser()
                    if (cached != null) {
                        _currentUser.value = cached
                        _authSessionState.value = AuthSessionState.AUTHENTICATED
                        true
                    } else {
                        _authSessionState.value = AuthSessionState.UNAUTHENTICATED
                        false
                    }
                }
            }
        } catch (e: Exception) {
            Log.w(tag, "validateSession network check skipped: ${e.message}")
            val cached = _currentUser.value ?: settingsRepository.loadCurrentUser()
            if (cached != null) {
                _currentUser.value = cached
                _authSessionState.value = AuthSessionState.AUTHENTICATED
                true
            } else {
                false
            }
        }
    }

    suspend fun login(username: String, password: String, rememberMe: Boolean): Pair<Boolean, String> = withContext(Dispatchers.IO) {
        val cleanUser = username.trim()
        if (cleanUser.isBlank() || password.isBlank()) {
            return@withContext Pair(false, "Username and password are required")
        }
        // Ensure network client points to an active reachable gateway before authenticating
        val profile = _connectionProfile.value
        val baseToTry = when (profile.connectionMode) {
            ConnectionMode.REMOTE_ONLY -> profile.remoteUrl.ifBlank { profile.localUrl }
            ConnectionMode.LOCAL_ONLY -> profile.localUrl
            ConnectionMode.AUTO -> {
                val (localOk, _) = networkClient.pingUrl(profile.localUrl)
                if (localOk) profile.localUrl else profile.remoteUrl.ifBlank { profile.localUrl }
            }
        }
        networkClient.updateConnection(baseToTry, "")

        return@withContext try {
            val resp = networkClient.apiService.login(
                MobileLoginRequest(username = cleanUser, password = password, rememberMe = rememberMe)
            )
            if (resp.isSuccessful && resp.body()?.success == true) {
                val body = resp.body()!!
                val tok = body.token.orEmpty()
                val usr = body.user
                if (tok.isBlank() || usr == null) {
                    return@withContext Pair(false, "Server returned an incomplete login session")
                }
                settingsRepository.saveAuthSession(tok, usr, rememberMe)
                networkClient.updateConnection(baseToTry, tok)
                _connectionProfile.update {
                    it.copy(
                        authToken = tok,
                        rememberMe = rememberMe,
                        activeBaseUrl = baseToTry,
                        connectionState = if (baseToTry == it.remoteUrl) ConnectionState.CONNECTED_REMOTE else ConnectionState.CONNECTED_LAN,
                        lastErrorMessage = null
                    )
                }
                _currentUser.value = usr
                _authSessionState.value = AuthSessionState.AUTHENTICATED
                hasLiveBootstrap = false
                hasFullHierarchyLoaded = false
                refreshAll()
                sseStreamManager.ensureConnected(baseToTry, tok)
                Pair(true, "Welcome, ${usr.displayName}")
            } else {
                val errTxt = resp.body()?.error ?: parseHttpError(resp.errorBody()?.string(), "Login failed (HTTP ${resp.code()})")
                Pair(false, errTxt)
            }
        } catch (e: Exception) {
            Pair(false, "Unable to reach $baseToTry: ${e.message ?: "Connection error"}")
        }
    }

    suspend fun logout(): String = withContext(Dispatchers.IO) {
        runCatching { networkClient.apiService.logout() }
        handleSessionExpired("Signed out successfully")
        "Signed out"
    }

    suspend fun updateOwnProfile(fullName: String, email: String): Pair<Boolean, String> = withContext(Dispatchers.IO) {
        return@withContext try {
            val resp = networkClient.apiService.updateOwnProfile(UpdateProfileRequest(fullName.trim(), email.trim()))
            if (resp.isSuccessful && resp.body()?.user != null) {
                val updated = resp.body()!!.user!!
                _currentUser.value = updated
                settingsRepository.saveCurrentUser(updated)
                Pair(true, resp.body()?.message ?: "Profile updated")
            } else {
                Pair(false, resp.body()?.error ?: parseHttpError(resp.errorBody()?.string(), "Update failed (${resp.code()})"))
            }
        } catch (e: Exception) {
            Pair(false, "Profile update failed: ${e.message}")
        }
    }

    suspend fun changeOwnPassword(oldPassword: String, newPassword: String): Pair<Boolean, String> = withContext(Dispatchers.IO) {
        if (oldPassword.isBlank() || newPassword.length < 6) {
            return@withContext Pair(false, "Enter current password and a new password (min 6 chars)")
        }
        return@withContext try {
            val resp = networkClient.apiService.changePassword(ChangePasswordRequest(oldPassword, newPassword))
            if (resp.isSuccessful && resp.body()?.success == true) {
                val msg = resp.body()?.message ?: "Password changed. Please sign in again."
                handleSessionExpired(msg)
                Pair(true, msg)
            } else {
                Pair(false, resp.body()?.error ?: parseHttpError(resp.errorBody()?.string(), "Password change failed (${resp.code()})"))
            }
        } catch (e: Exception) {
            Pair(false, "Password change error: ${e.message}")
        }
    }

    suspend fun refreshOwnSessions() = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.getOwnSessions()
            if (resp.isSuccessful && resp.body() != null) {
                _ownSessionsState.value = resp.body()!!.sessions
            }
        } catch (e: Exception) {
            Log.e(tag, "Error loading active sessions: ${e.message}")
        }
    }

    suspend fun revokeOtherOwnSessions(): String = withContext(Dispatchers.IO) {
        try {
            val resp = networkClient.apiService.revokeOtherOwnSessions()
            if (resp.isSuccessful) {
                refreshOwnSessions()
                resp.body()?.message ?: "Other devices signed out"
            } else {
                parseHttpError(resp.errorBody()?.string(), "Revoke failed (${resp.code()})")
            }
        } catch (e: Exception) {
            "Revoke error: ${e.message}"
        }
    }

    suspend fun refreshAdminRoles() = withContext(Dispatchers.IO) {
        if (_currentUser.value?.isAdmin != true) return@withContext
        try {
            val resp = networkClient.apiService.getAdminRoles()
            if (resp.isSuccessful && resp.body() != null) {
                _adminRolesState.value = resp.body()!!.roles
            }
        } catch (e: Exception) {
            Log.e(tag, "Error loading roles: ${e.message}")
        }
    }

    suspend fun refreshAdminScopes() = withContext(Dispatchers.IO) {
        if (_currentUser.value?.isAdmin != true) return@withContext
        try {
            val resp = networkClient.apiService.getAdminScopes()
            if (resp.isSuccessful && resp.body() != null) {
                _adminScopesState.value = resp.body()!!.scopes
            }
        } catch (e: Exception) {
            Log.e(tag, "Error loading scopes: ${e.message}")
        }
    }

    suspend fun createAdminUser(request: AdminCreateUserRequest): Pair<Boolean, String> = withContext(Dispatchers.IO) {
        return@withContext try {
            val resp = networkClient.apiService.createUser(request)
            if (resp.isSuccessful && resp.body()?.success == true) {
                refreshUsers()
                Pair(true, "User created")
            } else {
                Pair(false, resp.body()?.error ?: parseHttpError(resp.errorBody()?.string(), "Create failed (${resp.code()})"))
            }
        } catch (e: Exception) {
            Pair(false, "Create error: ${e.message}")
        }
    }

    suspend fun updateAdminUser(userId: String, request: AdminUpdateUserRequest): Pair<Boolean, String> = withContext(Dispatchers.IO) {
        return@withContext try {
            val resp = networkClient.apiService.updateUser(userId, request)
            if (resp.isSuccessful && resp.body()?.success == true) {
                refreshUsers()
                if (_currentUser.value?.id == userId) {
                    validateSession()
                }
                Pair(true, "User updated")
            } else {
                Pair(false, resp.body()?.error ?: parseHttpError(resp.errorBody()?.string(), "Update failed (${resp.code()})"))
            }
        } catch (e: Exception) {
            Pair(false, "Update error: ${e.message}")
        }
    }

    suspend fun deleteAdminUser(userId: String): Pair<Boolean, String> = withContext(Dispatchers.IO) {
        return@withContext try {
            val resp = networkClient.apiService.deleteUser(userId)
            if (resp.isSuccessful && resp.body()?.success == true) {
                refreshUsers()
                Pair(true, resp.body()?.message ?: "User deleted")
            } else {
                Pair(false, resp.body()?.error ?: parseHttpError(resp.errorBody()?.string(), "Delete failed (${resp.code()})"))
            }
        } catch (e: Exception) {
            Pair(false, "Delete error: ${e.message}")
        }
    }

    suspend fun resetAdminUserPassword(userId: String, newPassword: String): Pair<Boolean, String> = withContext(Dispatchers.IO) {
        return@withContext try {
            val resp = networkClient.apiService.resetUserPassword(userId, AdminResetPasswordRequest(newPassword))
            if (resp.isSuccessful && resp.body()?.success == true) {
                refreshUsers()
                Pair(true, resp.body()?.message ?: "Password reset")
            } else {
                Pair(false, resp.body()?.error ?: parseHttpError(resp.errorBody()?.string(), "Reset failed (${resp.code()})"))
            }
        } catch (e: Exception) {
            Pair(false, "Reset error: ${e.message}")
        }
    }

    suspend fun fetchAdminUserSessions(userId: String): List<AuthSessionModel> = withContext(Dispatchers.IO) {
        return@withContext try {
            val resp = networkClient.apiService.getUserSessions(userId)
            if (resp.isSuccessful && resp.body() != null) resp.body()!!.sessions else emptyList()
        } catch (e: Exception) {
            emptyList()
        }
    }

    suspend fun revokeAdminUserSessions(userId: String): Pair<Boolean, String> = withContext(Dispatchers.IO) {
        return@withContext try {
            val resp = networkClient.apiService.revokeUserSessions(userId)
            if (resp.isSuccessful && resp.body()?.success == true) {
                refreshUsers()
                if (_currentUser.value?.id == userId) {
                    handleSessionExpired("Your active sessions were revoked")
                }
                Pair(true, resp.body()?.message ?: "Sessions revoked")
            } else {
                Pair(false, resp.body()?.error ?: parseHttpError(resp.errorBody()?.string(), "Revoke failed (${resp.code()})"))
            }
        } catch (e: Exception) {
            Pair(false, "Revoke error: ${e.message}")
        }
    }

    suspend fun createAdminScope(scopeType: String, identifier: String, name: String, description: String = ""): Pair<Boolean, String> = withContext(Dispatchers.IO) {
        return@withContext try {
            val resp = networkClient.apiService.createAdminScope(
                CreateScopeRequest(scopeType = scopeType, scopeIdentifier = identifier, name = name, description = description)
            )
            if (resp.isSuccessful && resp.body()?.success == true) {
                refreshAdminScopes()
                Pair(true, "Room scope created")
            } else {
                Pair(false, resp.body()?.error ?: parseHttpError(resp.errorBody()?.string(), "Scope create failed (${resp.code()})"))
            }
        } catch (e: Exception) {
            Pair(false, "Scope error: ${e.message}")
        }
    }

    suspend fun deleteAdminScope(scopeId: Int): Pair<Boolean, String> = withContext(Dispatchers.IO) {
        return@withContext try {
            val resp = networkClient.apiService.deleteAdminScope(scopeId)
            if (resp.isSuccessful && resp.body()?.success == true) {
                refreshAdminScopes()
                Pair(true, "Scope deleted")
            } else {
                Pair(false, resp.body()?.error ?: parseHttpError(resp.errorBody()?.string(), "Scope delete failed (${resp.code()})"))
            }
        } catch (e: Exception) {
            Pair(false, "Scope error: ${e.message}")
        }
    }
}
