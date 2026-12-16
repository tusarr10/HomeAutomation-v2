package com.smarthome.app.data.repository

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.*
import androidx.datastore.preferences.preferencesDataStore
import com.smarthome.app.data.model.BootstrapResponse
import com.smarthome.app.data.model.ConnectionMode
import com.smarthome.app.data.model.ConnectionProfile
import com.smarthome.app.data.model.UserInfo
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.io.IOException

val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "smarthome_settings")

@Serializable
data class AlertPreferences(
    val notifyCriticalFaults: Boolean = true,
    val notifyBreakerPowerLoss: Boolean = true,
    val notifyPowerRestored: Boolean = true,
    val notifyNodeOffline: Boolean = true,
    val notifyRoutineWarnings: Boolean = true
)

@Serializable
data class AlertThresholds(
    val highVoltageV: Double = 265.0,
    val lowVoltageV: Double = 185.0,
    val leakageWarnMa: Double = 15.0,
    val highTempC: Double = 65.0
)

class SettingsRepository(private val context: Context) {

    private val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
        encodeDefaults = true
        coerceInputValues = true
    }

    private object PreferencesKeys {
        val LOCAL_HOST = stringPreferencesKey("local_host")
        val LOCAL_PORT = intPreferencesKey("local_port")
        val USE_TLS_LOCAL = booleanPreferencesKey("use_tls_local")
        val REMOTE_URL = stringPreferencesKey("remote_url")
        val AUTH_TOKEN = stringPreferencesKey("auth_token")
        val CURRENT_USER_JSON = stringPreferencesKey("current_user_json")
        val REMEMBER_ME = booleanPreferencesKey("remember_me")
        val CONNECTION_MODE = stringPreferencesKey("connection_mode")
        val NOTIFICATIONS_ENABLED = booleanPreferencesKey("notifications_enabled")
        val BACKGROUND_MONITOR_ENABLED = booleanPreferencesKey("background_monitor_enabled")
        val ALERT_PREFERENCES_JSON = stringPreferencesKey("alert_preferences_json")
        val ALERT_THRESHOLDS_JSON = stringPreferencesKey("alert_thresholds_json")
        val CACHED_BOOTSTRAP_JSON = stringPreferencesKey("cached_bootstrap_json")
        val CACHED_ALERTS_JSON = stringPreferencesKey("cached_alerts_json")
    }

    val notificationsEnabledFlow: Flow<Boolean> = context.dataStore.data
        .catch { exception ->
            if (exception is IOException) emit(emptyPreferences()) else throw exception
        }
        .map { preferences ->
            preferences[PreferencesKeys.NOTIFICATIONS_ENABLED] ?: true
        }
        .distinctUntilChanged()

    val backgroundMonitorEnabledFlow: Flow<Boolean> = context.dataStore.data
        .catch { exception ->
            if (exception is IOException) emit(emptyPreferences()) else throw exception
        }
        .map { preferences ->
            preferences[PreferencesKeys.BACKGROUND_MONITOR_ENABLED] ?: true
        }
        .distinctUntilChanged()

    suspend fun setNotificationsEnabled(enabled: Boolean) {
        context.dataStore.edit { preferences ->
            preferences[PreferencesKeys.NOTIFICATIONS_ENABLED] = enabled
        }
    }

    suspend fun setBackgroundMonitorEnabled(enabled: Boolean) {
        context.dataStore.edit { preferences ->
            preferences[PreferencesKeys.BACKGROUND_MONITOR_ENABLED] = enabled
        }
    }

    val alertPreferencesFlow: Flow<AlertPreferences> = context.dataStore.data
        .catch { exception ->
            if (exception is IOException) emit(emptyPreferences()) else throw exception
        }
        .map { preferences ->
            val raw = preferences[PreferencesKeys.ALERT_PREFERENCES_JSON]
            if (raw.isNullOrBlank()) AlertPreferences()
            else runCatching { json.decodeFromString<AlertPreferences>(raw) }.getOrDefault(AlertPreferences())
        }
        .distinctUntilChanged()

    suspend fun saveAlertPreferences(prefs: AlertPreferences) {
        context.dataStore.edit { preferences ->
            preferences[PreferencesKeys.ALERT_PREFERENCES_JSON] = json.encodeToString(prefs)
        }
    }

    val alertThresholdsFlow: Flow<AlertThresholds> = context.dataStore.data
        .catch { exception ->
            if (exception is IOException) emit(emptyPreferences()) else throw exception
        }
        .map { preferences ->
            val raw = preferences[PreferencesKeys.ALERT_THRESHOLDS_JSON]
            if (raw.isNullOrBlank()) AlertThresholds()
            else runCatching { json.decodeFromString<AlertThresholds>(raw) }.getOrDefault(AlertThresholds())
        }
        .distinctUntilChanged()

    suspend fun saveAlertThresholds(thresholds: AlertThresholds) {
        context.dataStore.edit { preferences ->
            preferences[PreferencesKeys.ALERT_THRESHOLDS_JSON] = json.encodeToString(thresholds)
        }
    }

    suspend fun loadCachedBootstrap(): BootstrapResponse? {
        val raw = runCatching { context.dataStore.data.first()[PreferencesKeys.CACHED_BOOTSTRAP_JSON] }.getOrNull()
        if (raw.isNullOrBlank()) return null
        return runCatching { json.decodeFromString<BootstrapResponse>(raw) }.getOrNull()
    }

    suspend fun saveCachedBootstrap(bootstrap: BootstrapResponse) {
        if (bootstrap.nodes.isEmpty() && bootstrap.rooms.isEmpty() && bootstrap.relays.isEmpty()) return
        val encoded = json.encodeToString(bootstrap)
        context.dataStore.edit { preferences ->
            if (preferences[PreferencesKeys.CACHED_BOOTSTRAP_JSON] != encoded) {
                preferences[PreferencesKeys.CACHED_BOOTSTRAP_JSON] = encoded
            }
        }
    }

    suspend fun loadCachedAlertsJson(): String? {
        return runCatching { context.dataStore.data.first()[PreferencesKeys.CACHED_ALERTS_JSON] }.getOrNull()
    }

    suspend fun saveCachedAlertsJson(alertsJson: String) {
        context.dataStore.edit { preferences ->
            if (preferences[PreferencesKeys.CACHED_ALERTS_JSON] != alertsJson) {
                preferences[PreferencesKeys.CACHED_ALERTS_JSON] = alertsJson
            }
        }
    }

    val connectionProfileFlow: Flow<ConnectionProfile> = context.dataStore.data
        .catch { exception ->
            if (exception is IOException) {
                emit(emptyPreferences())
            } else {
                throw exception
            }
        }
        .map { preferences ->
            val localHost = preferences[PreferencesKeys.LOCAL_HOST] ?: "192.168.1.2"
            val localPort = preferences[PreferencesKeys.LOCAL_PORT] ?: 9200
            val useTlsLocal = preferences[PreferencesKeys.USE_TLS_LOCAL] ?: false
            val remoteUrl = preferences[PreferencesKeys.REMOTE_URL] ?: ""
            val authToken = preferences[PreferencesKeys.AUTH_TOKEN] ?: ""
            val rememberMe = preferences[PreferencesKeys.REMEMBER_ME] ?: true
            val modeStr = preferences[PreferencesKeys.CONNECTION_MODE] ?: ConnectionMode.AUTO.name
            val mode = try {
                ConnectionMode.valueOf(modeStr)
            } catch (e: Exception) {
                ConnectionMode.AUTO
            }

            val defaultBaseUrl = if (useTlsLocal) "https://$localHost:9443" else "http://$localHost:$localPort"

            ConnectionProfile(
                localHost = localHost,
                localPort = localPort,
                useTlsLocal = useTlsLocal,
                remoteUrl = remoteUrl,
                authToken = authToken,
                rememberMe = rememberMe,
                connectionMode = mode,
                activeBaseUrl = defaultBaseUrl
            )
        }
        .distinctUntilChanged()

    val currentUserFlow: Flow<UserInfo?> = context.dataStore.data
        .catch { exception ->
            if (exception is IOException) emit(emptyPreferences()) else throw exception
        }
        .map { preferences ->
            val raw = preferences[PreferencesKeys.CURRENT_USER_JSON]
            if (raw.isNullOrBlank()) null
            else runCatching { json.decodeFromString<UserInfo>(raw) }.getOrNull()
        }
        .distinctUntilChanged()

    suspend fun loadCurrentUser(): UserInfo? {
        val raw = runCatching { context.dataStore.data.first()[PreferencesKeys.CURRENT_USER_JSON] }.getOrNull()
        if (raw.isNullOrBlank()) return null
        return runCatching { json.decodeFromString<UserInfo>(raw) }.getOrNull()
    }

    suspend fun loadAuthToken(): String {
        return runCatching { context.dataStore.data.first()[PreferencesKeys.AUTH_TOKEN] }.getOrNull().orEmpty()
    }

    suspend fun saveAuthSession(token: String, user: UserInfo, rememberMe: Boolean) {
        val encodedUser = json.encodeToString(user)
        context.dataStore.edit { preferences ->
            preferences[PreferencesKeys.AUTH_TOKEN] = token.trim()
            preferences[PreferencesKeys.CURRENT_USER_JSON] = encodedUser
            preferences[PreferencesKeys.REMEMBER_ME] = rememberMe
        }
    }

    suspend fun saveCurrentUser(user: UserInfo) {
        val encodedUser = json.encodeToString(user)
        context.dataStore.edit { preferences ->
            preferences[PreferencesKeys.CURRENT_USER_JSON] = encodedUser
        }
    }

    suspend fun clearAuthSession() {
        context.dataStore.edit { preferences ->
            preferences.remove(PreferencesKeys.AUTH_TOKEN)
            preferences.remove(PreferencesKeys.CURRENT_USER_JSON)
            preferences.remove(PreferencesKeys.CACHED_BOOTSTRAP_JSON)
        }
    }

    suspend fun saveConnectionSettings(
        localHost: String,
        localPort: Int,
        useTlsLocal: Boolean,
        remoteUrl: String,
        authToken: String,
        mode: ConnectionMode
    ) {
        context.dataStore.edit { preferences ->
            preferences[PreferencesKeys.LOCAL_HOST] = localHost.trim()
            preferences[PreferencesKeys.LOCAL_PORT] = localPort
            preferences[PreferencesKeys.USE_TLS_LOCAL] = useTlsLocal
            preferences[PreferencesKeys.REMOTE_URL] = remoteUrl.trim().removeSuffix("/")
            preferences[PreferencesKeys.AUTH_TOKEN] = authToken.trim()
            preferences[PreferencesKeys.CONNECTION_MODE] = mode.name
        }
    }
}
