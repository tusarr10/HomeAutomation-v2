package com.smarthome.app.data.model

enum class ConnectionMode {
    AUTO,
    LOCAL_ONLY,
    REMOTE_ONLY
}

enum class ConnectionState {
    CONNECTED_LAN,
    CONNECTED_REMOTE,
    CONNECTING,
    DISCONNECTED,
    ERROR
}

data class ConnectionProfile(
    val localHost: String = "192.168.1.2",
    val localPort: Int = 9200,
    val useTlsLocal: Boolean = false,
    val remoteUrl: String = "",
    val authToken: String = "",
    val rememberMe: Boolean = true,
    val connectionMode: ConnectionMode = ConnectionMode.AUTO,
    val connectionState: ConnectionState = ConnectionState.CONNECTING,
    val latencyMs: Long = -1,
    val activeBaseUrl: String = "http://192.168.1.2:9200",
    val lastErrorMessage: String? = null
) {
    val localUrl: String
        get() = if (useTlsLocal) "https://$localHost:9443" else "http://$localHost:$localPort"

    val displayStatus: String
        get() = when (connectionState) {
            ConnectionState.CONNECTED_LAN -> "LAN (${latencyMs}ms)"
            ConnectionState.CONNECTED_REMOTE -> "Remote (${latencyMs}ms)"
            ConnectionState.CONNECTING -> "Connecting..."
            ConnectionState.DISCONNECTED -> "Offline"
            ConnectionState.ERROR -> "Error"
        }
}
