package com.smarthome.app.data.repository

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.*
import androidx.datastore.preferences.preferencesDataStore
import com.smarthome.app.data.model.ConnectionMode
import com.smarthome.app.data.model.ConnectionProfile
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.map
import java.io.IOException

val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "smarthome_settings")

class SettingsRepository(private val context: Context) {

    private object PreferencesKeys {
        val LOCAL_HOST = stringPreferencesKey("local_host")
        val LOCAL_PORT = intPreferencesKey("local_port")
        val USE_TLS_LOCAL = booleanPreferencesKey("use_tls_local")
        val REMOTE_URL = stringPreferencesKey("remote_url")
        val AUTH_TOKEN = stringPreferencesKey("auth_token")
        val CONNECTION_MODE = stringPreferencesKey("connection_mode")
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
                connectionMode = mode,
                activeBaseUrl = defaultBaseUrl
            )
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
