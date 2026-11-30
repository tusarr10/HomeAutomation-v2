package com.smarthome.app.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.smarthome.app.SmartHomeApplication
import com.smarthome.app.data.model.*
import com.smarthome.app.data.repository.SmartHomeRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class HomeViewModel(
    private val repository: SmartHomeRepository = SmartHomeApplication.instance.smartHomeRepository
) : ViewModel() {

    // Pure live server state - zero dummy data
    val bootstrapState: StateFlow<BootstrapResponse> = repository.bootstrapState
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), BootstrapResponse())

    val automationsState: StateFlow<List<AutomationModel>> = repository.automationsState
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val energyHistoryState: StateFlow<EnergyHistoryResponse> = repository.energyHistoryState
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), EnergyHistoryResponse())

    val connectionProfile: StateFlow<ConnectionProfile> = repository.connectionProfile
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), ConnectionProfile())

    val isRefreshing: StateFlow<Boolean> = repository.isRefreshing
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), false)

    val isSseConnected: StateFlow<Boolean> = repository.isSseConnected
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), false)

    // UI Search & Filter States
    private val _deviceFilter = MutableStateFlow("All")
    val deviceFilter: StateFlow<String> = _deviceFilter.asStateFlow()

    private val _deviceSearchQuery = MutableStateFlow("")
    val deviceSearchQuery: StateFlow<String> = _deviceSearchQuery.asStateFlow()

    fun setDeviceFilter(filter: String) { _deviceFilter.value = filter }
    fun setDeviceSearchQuery(query: String) { _deviceSearchQuery.value = query }

    fun toggleRelay(nodeId: String, channelId: Int) {
        viewModelScope.launch {
            repository.toggleRelay(nodeId, channelId)
        }
    }

    fun batchRoom(room: String, state: Boolean) {
        viewModelScope.launch {
            repository.batchRoomRelays(room, state)
        }
    }

    fun setAllRelaysState(state: Boolean) {
        viewModelScope.launch {
            repository.setAllRelays(state)
        }
    }

    fun triggerQuickScene(sceneName: String) {
        viewModelScope.launch {
            when (sceneName.lowercase()) {
                "all on" -> repository.setAllRelays(true)
                "all off" -> repository.setAllRelays(false)
                "home" -> {
                    // Turn on main living room lights
                    repository.batchRoomRelays("Living Room", true)
                }
                "away" -> {
                    // Turn off all relays
                    repository.setAllRelays(false)
                }
            }
        }
    }

    fun switchBreaker(state: Boolean) {
        viewModelScope.launch {
            repository.switchBreaker(state)
        }
    }

    fun toggleAutomation(id: String) {
        viewModelScope.launch {
            repository.toggleAutomation(id)
        }
    }

    fun refreshEnergyHistory(range: String) {
        viewModelScope.launch {
            repository.refreshEnergyHistory(range)
        }
    }

    fun refresh() {
        viewModelScope.launch {
            repository.refreshBootstrap()
            repository.refreshAutomations()
            repository.refreshEnergyHistory("24h")
        }
    }

    fun reconnect() {
        viewModelScope.launch {
            repository.evaluateAndConnect()
        }
    }
}
