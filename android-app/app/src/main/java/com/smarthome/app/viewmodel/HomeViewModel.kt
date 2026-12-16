package com.smarthome.app.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.smarthome.app.SmartHomeApplication
import com.smarthome.app.data.model.*
import com.smarthome.app.data.repository.AlertPreferences
import com.smarthome.app.data.repository.AlertThresholds
import com.smarthome.app.data.repository.SmartHomeRepository
import com.smarthome.app.notifications.PowerNodeAlert
import com.smarthome.app.service.SmartHomeMonitorService
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class HomeViewModel(
    private val repository: SmartHomeRepository = SmartHomeApplication.instance.smartHomeRepository
) : ViewModel() {

    val bootstrapState: StateFlow<BootstrapResponse> = repository.bootstrapState
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), BootstrapResponse())

    val automationsState: StateFlow<List<AutomationModel>> = repository.automationsState
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val tasksState: StateFlow<TasksListResponse> = repository.tasksState
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), TasksListResponse())

    val energyHistoryState: StateFlow<EnergyHistoryResponse> = repository.energyHistoryState
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), EnergyHistoryResponse())

    val usersState: StateFlow<List<UserRecordModel>> = repository.usersState
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val currentUser: StateFlow<UserInfo?> = repository.currentUser
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), null)

    val authSessionState: StateFlow<AuthSessionState> = repository.authSessionState
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), AuthSessionState.CHECKING)

    val ownSessionsState: StateFlow<List<AuthSessionModel>> = repository.ownSessionsState
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val adminRolesState: StateFlow<List<RoleRecordModel>> = repository.adminRolesState
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val adminScopesState: StateFlow<List<UserScopeModel>> = repository.adminScopesState
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val forbiddenEvents: SharedFlow<String> = repository.forbiddenEvents
    val sessionExpiredEvents: SharedFlow<String> = repository.sessionExpiredEvents

    val connectionProfile: StateFlow<ConnectionProfile> = repository.connectionProfile
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), ConnectionProfile())

    val isRefreshing: StateFlow<Boolean> = repository.isRefreshing
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), false)

    val isSseConnected: StateFlow<Boolean> = repository.isSseConnected
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), false)

    val alertsHistory: StateFlow<List<PowerNodeAlert>> = repository.alertsHistory
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val unreadAlertCount: StateFlow<Int> = repository.unreadAlertCount
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0)

    val notificationsEnabled: StateFlow<Boolean> = repository.notificationsEnabledFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), true)

    val backgroundMonitorEnabled: StateFlow<Boolean> = repository.backgroundMonitorEnabledFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), true)

    val alertPreferences: StateFlow<AlertPreferences> = repository.alertPreferencesFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), AlertPreferences())

    val alertThresholds: StateFlow<AlertThresholds> = repository.alertThresholdsFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), AlertThresholds())

    val hierarchySyncBanner: StateFlow<String?> = repository.hierarchySyncBanner
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), null)

    val solarLiveState: StateFlow<SolarLiveSnapshot> = repository.solarLiveState
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), SolarLiveSnapshot())

    val solarBalanceState: StateFlow<SolarBalance> = repository.solarBalanceState
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), SolarBalance())

    val solarSettingsState: StateFlow<SolarSettings> = repository.solarSettingsState
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), SolarSettings())

    val solarProjectionState: StateFlow<SolarProjection> = repository.solarProjectionState
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), SolarProjection())

    val solarHourlyState: StateFlow<SolarHourlyResponse> = repository.solarHourlyState
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), SolarHourlyResponse())

    val solarDailyState: StateFlow<SolarDailyResponse> = repository.solarDailyState
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), SolarDailyResponse())

    val solarBillsState: StateFlow<List<UtilityBillRecord>> = repository.solarBillsState
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    private val _deviceFilter = MutableStateFlow("All")
    val deviceFilter: StateFlow<String> = _deviceFilter.asStateFlow()

    private val _deviceRoomFilter = MutableStateFlow("All Rooms")
    val deviceRoomFilter: StateFlow<String> = _deviceRoomFilter.asStateFlow()

    private val _deviceSearchQuery = MutableStateFlow("")
    val deviceSearchQuery: StateFlow<String> = _deviceSearchQuery.asStateFlow()

    private val _nodeActionResult = MutableStateFlow<String?>(null)
    val nodeActionResult: StateFlow<String?> = _nodeActionResult.asStateFlow()

    private val _nodeLogs = MutableStateFlow<List<NodeLogEntry>>(emptyList())
    val nodeLogs: StateFlow<List<NodeLogEntry>> = _nodeLogs.asStateFlow()

    fun setDeviceFilter(filter: String) { _deviceFilter.value = filter }
    fun setDeviceRoomFilter(room: String) { _deviceRoomFilter.value = room }
    fun setDeviceSearchQuery(query: String) { _deviceSearchQuery.value = query }
    fun clearNodeActionResult() { _nodeActionResult.value = null }

    private fun ensureCanControl(): Boolean {
        val user = currentUser.value
        if (user != null && !user.canControl) {
            _nodeActionResult.value = "Read-only viewer account cannot switch devices"
            return false
        }
        return true
    }

    fun toggleRelay(nodeId: String, channelId: Int) {
        if (!ensureCanControl()) return
        viewModelScope.launch { repository.toggleRelay(nodeId, channelId) }
    }

    fun batchRoom(room: String, state: Boolean) {
        if (!ensureCanControl()) return
        viewModelScope.launch { repository.batchRoomRelays(room, state) }
    }

    fun setAllRelaysState(state: Boolean) {
        if (!ensureCanControl()) return
        viewModelScope.launch { repository.setAllRelays(state) }
    }

    fun triggerQuickScene(sceneName: String) {
        if (!ensureCanControl()) return
        viewModelScope.launch {
            when (sceneName.lowercase()) {
                "all on" -> repository.setAllRelays(true)
                "all off", "leave", "away" -> repository.setAllRelays(false)
                "home" -> repository.batchRoomRelays("Living Room", true)
                "sleep" -> {
                    val relays = bootstrapState.value.relays
                    val actions = relays
                        .filter { RelayCategory.classify(it) == RelayCategory.LIGHT }
                        .map { RoomSceneAction(it.resolvedNodeId, it.resolvedChannelId, state = false) }
                    if (actions.isNotEmpty()) {
                        repository.executeRoomScene(RoomSceneModel(id = "quick_sleep", name = "Sleep Mode", icon = "moon", actions = actions))
                    } else {
                        repository.setAllRelays(false)
                    }
                }
                "movie" -> {
                    val relays = bootstrapState.value.relays
                    val actions = relays.mapNotNull {
                        when (RelayCategory.classify(it)) {
                            RelayCategory.MEDIA -> RoomSceneAction(it.resolvedNodeId, it.resolvedChannelId, state = true)
                            RelayCategory.LIGHT -> RoomSceneAction(it.resolvedNodeId, it.resolvedChannelId, state = false)
                            else -> null
                        }
                    }
                    if (actions.isNotEmpty()) {
                        repository.executeRoomScene(RoomSceneModel(id = "quick_movie", name = "Movie Mode", icon = "tv", actions = actions))
                    }
                }
            }
        }
    }

    fun switchBreaker(state: Boolean) {
        viewModelScope.launch { repository.switchBreaker(state) }
    }

    fun controlBreakerDp(dp: Int, value: Any) {
        viewModelScope.launch { repository.controlBreakerDp(dp, value) }
    }

    fun refreshBreaker() {
        viewModelScope.launch { repository.refreshBreakerDetails() }
    }

    fun toggleAutomation(id: String) {
        viewModelScope.launch { repository.toggleAutomation(id) }
    }

    fun createAutomation(name: String, trigger: String, condition: String, action: String) {
        viewModelScope.launch { repository.createAutomation(name, trigger, condition, action) }
    }

    fun deleteAutomation(id: String) {
        viewModelScope.launch { repository.deleteAutomation(id) }
    }

    fun triggerAutomation(id: String) {
        viewModelScope.launch { _nodeActionResult.value = repository.triggerAutomation(id) }
    }

    fun refreshTasks() {
        viewModelScope.launch { repository.refreshTasks() }
    }

    fun createScheduledTask(request: CreateScheduledTaskRequest) {
        viewModelScope.launch { _nodeActionResult.value = repository.createScheduledTask(request) }
    }

    fun runTaskNow(taskId: Long) {
        viewModelScope.launch { _nodeActionResult.value = repository.runTaskNow(taskId) }
    }

    fun cancelScheduledTask(taskId: Long) {
        viewModelScope.launch { _nodeActionResult.value = repository.cancelScheduledTask(taskId) }
    }

    fun clearCompletedTasks() {
        viewModelScope.launch { _nodeActionResult.value = repository.clearCompletedTasks() }
    }

    fun refreshEnergyHistory(range: String) {
        viewModelScope.launch { repository.refreshEnergyHistory(range) }
    }

    fun refreshUsers() {
        viewModelScope.launch { repository.refreshUsers() }
    }

    fun batchPingNodes() {
        viewModelScope.launch { repository.batchPingNodes() }
    }

    fun saveNodeConfiguration(
        nodeId: String,
        name: String,
        ip: String,
        homeId: Int,
        roomId: Int,
        roomName: String,
        authUser: String,
        authPass: String
    ) {
        viewModelScope.launch {
            _nodeActionResult.value = "Saving configuration..."
            _nodeActionResult.value = repository.saveNodeConfig(nodeId, name, ip, homeId, roomId, roomName, authUser, authPass)
        }
    }

    fun pingNode(nodeId: String) {
        viewModelScope.launch {
            _nodeActionResult.value = "Pinging $nodeId..."
            _nodeActionResult.value = repository.pingSingleNode(nodeId)
        }
    }

    fun syncNodePins(nodeId: String) {
        viewModelScope.launch {
            _nodeActionResult.value = "Syncing pins..."
            _nodeActionResult.value = repository.syncSingleNodePins(nodeId)
        }
    }

    fun togglePairNode(nodeId: String, currentlyPaired: Boolean) {
        viewModelScope.launch {
            _nodeActionResult.value = repository.togglePairNode(nodeId, currentlyPaired)
        }
    }

    fun rebootNode(nodeId: String) {
        viewModelScope.launch {
            _nodeActionResult.value = repository.rebootSingleNode(nodeId)
        }
    }

    fun loadNodeLogs(nodeId: String) {
        viewModelScope.launch {
            _nodeLogs.value = repository.fetchNodeLogs(nodeId)
        }
    }

    fun scanNodeI2c(nodeId: String) {
        viewModelScope.launch {
            _nodeActionResult.value = "Scanning I2C bus..."
            _nodeActionResult.value = repository.scanNodeI2c(nodeId)
        }
    }

    fun provisionNodeI2c(nodeId: String) {
        viewModelScope.launch {
            _nodeActionResult.value = "Provisioning PCF8574 channels..."
            _nodeActionResult.value = repository.provisionNodeI2c(nodeId)
        }
    }

    fun assignRelayToRoom(roomId: Int, nodeId: String, channelId: Int, targetRoom: String) {
        viewModelScope.launch {
            repository.assignRelayChannelRoom(roomId, nodeId, channelId, targetRoom)
            _nodeActionResult.value = "Channel $channelId assigned to $targetRoom"
        }
    }

    fun createHome(name: String, address: String) {
        viewModelScope.launch {
            repository.createHome(name, address)
        }
    }

    fun updateHome(homeId: Int, name: String, address: String) {
        viewModelScope.launch {
            repository.updateHome(homeId, name, address)
        }
    }

    fun deleteHome(homeId: Int) {
        viewModelScope.launch {
            repository.deleteHome(homeId)
        }
    }

    fun createRoom(homeId: Int, name: String, floor: String, icon: String = "room") {
        viewModelScope.launch {
            repository.createRoom(homeId, name, floor, icon)
        }
    }

    fun updateRoom(roomId: Int, homeId: Int, name: String, floor: String, icon: String = "room") {
        viewModelScope.launch {
            repository.updateRoom(roomId, homeId, name, floor, icon)
        }
    }

    fun deleteRoom(roomId: Int) {
        viewModelScope.launch {
            repository.deleteRoom(roomId)
        }
    }

    fun assignChannelsToRoom(roomId: Int, targetRoom: String, assignments: List<RelayAssignmentItem>) {
        viewModelScope.launch {
            repository.assignChannelsToRoom(roomId, targetRoom, assignments)
        }
    }

    fun saveRoomLayout(roomId: Int, roomName: String, layoutState: RoomLayoutState) {
        viewModelScope.launch {
            _nodeActionResult.value = repository.saveRoomLayout(roomId, roomName, layoutState)
        }
    }

    fun executeRoomScene(scene: RoomSceneModel) {
        viewModelScope.launch {
            _nodeActionResult.value = repository.executeRoomScene(scene)
        }
    }

    fun updateRelayAdvancedConfig(
        nodeId: String,
        channelId: Int,
        name: String,
        room: String,
        function: String,
        icon: String
    ) {
        viewModelScope.launch {
            _nodeActionResult.value = repository.updateRelayAdvancedConfig(nodeId, channelId, name, room, function, icon)
        }
    }

    fun dismissSyncBanner() {
        repository.dismissSyncBanner()
    }

    fun refresh() {
        viewModelScope.launch { repository.refreshAll() }
    }

    fun reconnect() {
        viewModelScope.launch { repository.evaluateAndConnect() }
    }

    fun markAlertsRead() {
        repository.markAlertsRead()
    }

    fun deleteAlert(alertId: String) {
        repository.deleteAlert(alertId)
    }

    fun clearAlerts() {
        repository.clearAlerts()
    }

    fun sendTestAlert() {
        repository.sendTestAlert()
    }

    fun setNotificationsEnabled(enabled: Boolean) {
        viewModelScope.launch { repository.setNotificationsEnabled(enabled) }
    }

    fun setBackgroundMonitorEnabled(enabled: Boolean) {
        viewModelScope.launch {
            repository.setBackgroundMonitorEnabled(enabled)
            val app = SmartHomeApplication.instance
            if (enabled) SmartHomeMonitorService.start(app) else SmartHomeMonitorService.stop(app)
        }
    }

    fun saveAlertPreferences(prefs: AlertPreferences) {
        viewModelScope.launch { repository.saveAlertPreferences(prefs) }
    }

    fun saveAlertThresholds(thresholds: AlertThresholds) {
        viewModelScope.launch { repository.saveAlertThresholds(thresholds) }
    }

    fun loadSolarBundle() {
        viewModelScope.launch { repository.refreshSolarBundle() }
    }

    fun refreshSolarLive(forceRefresh: Boolean = true) {
        viewModelScope.launch {
            if (forceRefresh) _nodeActionResult.value = "Polling solar inverters..."
            repository.refreshSolarLive(forceRefresh)
            repository.refreshSolarCalculation()
            if (forceRefresh) _nodeActionResult.value = "Solar telemetry updated"
        }
    }

    fun loadSolarHourly() {
        viewModelScope.launch { repository.refreshSolarHourly() }
    }

    fun loadSolarDaily(days: Int = 30) {
        viewModelScope.launch { repository.refreshSolarDaily(days) }
    }

    fun loadSolarBillsAndCalc() {
        viewModelScope.launch {
            repository.refreshSolarCalculation()
            repository.refreshSolarBills()
        }
    }

    fun saveSolarCalculation(req: SolarCalculateRequest) {
        viewModelScope.launch {
            _nodeActionResult.value = repository.saveSolarCalculation(req)
        }
    }

    fun createSolarBill(req: CreateUtilityBillRequest) {
        viewModelScope.launch {
            _nodeActionResult.value = repository.createSolarBill(req)
        }
    }

    fun deleteSolarBill(id: Long) {
        viewModelScope.launch {
            _nodeActionResult.value = repository.deleteSolarBill(id)
        }
    }

    // ==================== Phase 9: Auth, Sessions & RBAC Actions ====================

    fun validateSession() {
        viewModelScope.launch { repository.validateSession() }
    }

    suspend fun login(username: String, password: String, rememberMe: Boolean): Pair<Boolean, String> {
        return repository.login(username, password, rememberMe)
    }

    fun logout() {
        viewModelScope.launch { repository.logout() }
    }

    suspend fun updateOwnProfile(fullName: String, email: String): Pair<Boolean, String> {
        val res = repository.updateOwnProfile(fullName, email)
        _nodeActionResult.value = res.second
        return res
    }

    suspend fun changeOwnPassword(oldPassword: String, newPassword: String): Pair<Boolean, String> {
        val res = repository.changeOwnPassword(oldPassword, newPassword)
        _nodeActionResult.value = res.second
        return res
    }

    fun refreshOwnSessions() {
        viewModelScope.launch { repository.refreshOwnSessions() }
    }

    fun revokeOtherOwnSessions() {
        viewModelScope.launch {
            _nodeActionResult.value = repository.revokeOtherOwnSessions()
        }
    }

    fun refreshAdminDirectory() {
        viewModelScope.launch {
            repository.refreshUsers()
            repository.refreshAdminRoles()
            repository.refreshAdminScopes()
        }
    }

    suspend fun createAdminUser(request: AdminCreateUserRequest): Pair<Boolean, String> {
        val res = repository.createAdminUser(request)
        _nodeActionResult.value = res.second
        return res
    }

    suspend fun updateAdminUser(userId: String, request: AdminUpdateUserRequest): Pair<Boolean, String> {
        val res = repository.updateAdminUser(userId, request)
        _nodeActionResult.value = res.second
        return res
    }

    fun deleteAdminUser(userId: String) {
        viewModelScope.launch {
            _nodeActionResult.value = repository.deleteAdminUser(userId).second
        }
    }

    suspend fun resetAdminUserPassword(userId: String, newPassword: String): Pair<Boolean, String> {
        val res = repository.resetAdminUserPassword(userId, newPassword)
        _nodeActionResult.value = res.second
        return res
    }

    suspend fun fetchAdminUserSessions(userId: String): List<AuthSessionModel> {
        return repository.fetchAdminUserSessions(userId)
    }

    fun revokeAdminUserSessions(userId: String) {
        viewModelScope.launch {
            _nodeActionResult.value = repository.revokeAdminUserSessions(userId).second
        }
    }

    suspend fun createAdminScope(scopeType: String, identifier: String, name: String, description: String = ""): Pair<Boolean, String> {
        val res = repository.createAdminScope(scopeType, identifier, name, description)
        _nodeActionResult.value = res.second
        return res
    }

    fun deleteAdminScope(scopeId: Int) {
        viewModelScope.launch {
            _nodeActionResult.value = repository.deleteAdminScope(scopeId).second
        }
    }
}
