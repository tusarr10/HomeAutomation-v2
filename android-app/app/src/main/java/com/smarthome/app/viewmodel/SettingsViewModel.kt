package com.smarthome.app.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.smarthome.app.SmartHomeApplication
import com.smarthome.app.data.model.ConnectionMode
import com.smarthome.app.data.model.ConnectionProfile
import com.smarthome.app.data.repository.SettingsRepository
import com.smarthome.app.data.repository.SmartHomeRepository
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class SettingsViewModel(
    private val settingsRepository: SettingsRepository = SmartHomeApplication.instance.settingsRepository,
    private val smartHomeRepository: SmartHomeRepository = SmartHomeApplication.instance.smartHomeRepository
) : ViewModel() {

    private val _localHost = MutableStateFlow("192.168.1.2")
    val localHost: StateFlow<String> = _localHost.asStateFlow()

    private val _localPort = MutableStateFlow("9200")
    val localPort: StateFlow<String> = _localPort.asStateFlow()

    private val _useTlsLocal = MutableStateFlow(false)
    val useTlsLocal: StateFlow<Boolean> = _useTlsLocal.asStateFlow()

    private val _remoteUrl = MutableStateFlow("")
    val remoteUrl: StateFlow<String> = _remoteUrl.asStateFlow()

    private val _authToken = MutableStateFlow("")
    val authToken: StateFlow<String> = _authToken.asStateFlow()

    private val _connectionMode = MutableStateFlow(ConnectionMode.AUTO)
    val connectionMode: StateFlow<ConnectionMode> = _connectionMode.asStateFlow()

    private val _testResult = MutableStateFlow<String?>(null)
    val testResult: StateFlow<String?> = _testResult.asStateFlow()

    private val _isTesting = MutableStateFlow(false)
    val isTesting: StateFlow<Boolean> = _isTesting.asStateFlow()

    val currentProfile: StateFlow<ConnectionProfile> = smartHomeRepository.connectionProfile

    init {
        viewModelScope.launch {
            settingsRepository.connectionProfileFlow.collect { profile ->
                _localHost.value = profile.localHost
                _localPort.value = profile.localPort.toString()
                _useTlsLocal.value = profile.useTlsLocal
                _remoteUrl.value = profile.remoteUrl
                _authToken.value = profile.authToken
                _connectionMode.value = profile.connectionMode
            }
        }
    }

    fun setLocalHost(value: String) { _localHost.value = value }
    fun setLocalPort(value: String) { _localPort.value = value }
    fun setUseTlsLocal(value: Boolean) { _useTlsLocal.value = value }
    fun setRemoteUrl(value: String) { _remoteUrl.value = value }
    fun setAuthToken(value: String) { _authToken.value = value }
    fun setConnectionMode(mode: ConnectionMode) { _connectionMode.value = mode }
    fun clearTestResult() { _testResult.value = null }

    fun testConnection() {
        viewModelScope.launch {
            _isTesting.value = true
            _testResult.value = null

            val host = _localHost.value.trim()
            val port = _localPort.value.trim().toIntOrNull() ?: 9200
            val remote = _remoteUrl.value.trim()
            val testUrl = if (_useTlsLocal.value) "https://$host:9443" else "http://$host:$port"

            _testResult.value = withContext(Dispatchers.IO) {
                if (_connectionMode.value == ConnectionMode.REMOTE_ONLY) {
                    if (remote.isBlank()) {
                        "Failed: Remote Web URL is empty."
                    } else {
                        val (remoteOk, remoteLat) = smartHomeRepository.networkClient.pingUrl(remote)
                        if (remoteOk) {
                            "Success! Connected to $remote (${remoteLat}ms)"
                        } else {
                            "Failed: Could not reach $remote. Check URL or internet."
                        }
                    }
                } else {
                    val (localOk, localLat) = smartHomeRepository.networkClient.pingUrl(testUrl)
                    if (localOk) {
                        "Success! Connected to $testUrl (${localLat}ms)"
                    } else if (_connectionMode.value == ConnectionMode.AUTO && remote.isNotBlank()) {
                        val (remoteOk, remoteLat) = smartHomeRepository.networkClient.pingUrl(remote)
                        if (remoteOk) {
                            "Success! Connected to remote $remote (${remoteLat}ms)"
                        } else {
                            "Failed: Could not reach $testUrl or $remote"
                        }
                    } else {
                        "Failed: Could not reach $testUrl. Check IP, Wi-Fi or router."
                    }
                }
            }
            _isTesting.value = false
        }
    }

    fun saveSettings() {
        viewModelScope.launch {
            val port = _localPort.value.toIntOrNull() ?: 9200
            settingsRepository.saveConnectionSettings(
                localHost = _localHost.value,
                localPort = port,
                useTlsLocal = _useTlsLocal.value,
                remoteUrl = _remoteUrl.value,
                authToken = _authToken.value,
                mode = _connectionMode.value
            )
            smartHomeRepository.evaluateAndConnect()
        }
    }
}
