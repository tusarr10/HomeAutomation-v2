package com.smarthome.app.data.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class PinUpdateEvent(
    @SerialName("nodeId") val nodeId: String = "",
    @SerialName("node_id") val nodeIdSnake: String = "",
    @SerialName("channelId") val channelId: Int = 0,
    @SerialName("channel_id") val channelIdSnake: Int = 0,
    val pin: Int = 0,
    @Serializable(with = FlexibleBooleanSerializer::class)
    val state: Boolean = false,
    @Serializable(with = FlexibleBooleanSerializer::class)
    @SerialName("new_state") val newState: Boolean = false
) {
    val resolvedNodeId: String get() = nodeId.ifBlank { nodeIdSnake }
    val resolvedChannelId: Int get() = if (channelId > 0) channelId else channelIdSnake
    val resolvedState: Boolean get() = state || newState
}

@Serializable
data class NodeStatusEvent(
    @SerialName("nodeId") val nodeId: String = "",
    @SerialName("node_id") val nodeIdSnake: String = "",
    @Serializable(with = FlexibleBooleanSerializer::class)
    val isOnline: Boolean = false,
    @Serializable(with = FlexibleBooleanSerializer::class)
    @SerialName("is_online") val isOnlineSnake: Boolean = false,
    val status: String = ""
) {
    val resolvedNodeId: String get() = nodeId.ifBlank { nodeIdSnake }
    val resolvedOnline: Boolean get() = isOnline || isOnlineSnake || status.equals("Online", ignoreCase = true)
}

@Serializable
data class BreakerTelemetryEvent(
    val nodeId: String = "",
    @Serializable(with = FlexibleBooleanSerializer::class)
    val isOnline: Boolean = false,
    @Serializable(with = FlexibleBooleanSerializer::class)
    val online: Boolean = false,
    val reading: BreakerReadingDto? = null,
    val decoded: BreakerDecodedDto? = null,
    val config: BreakerConfigDto? = null,
    // Flat fallbacks if any
    @Serializable(with = FlexibleBooleanSerializer::class)
    val switchState: Boolean = false,
    @SerialName("voltageV") val voltageV: Double = 0.0,
    val voltage: Double = 0.0,
    @SerialName("currentA") val currentA: Double = 0.0,
    val current: Double = 0.0,
    @SerialName("powerW") val powerW: Double = 0.0,
    val power: Double = 0.0,
    @SerialName("totalKWh") val totalKWh: Double = 0.0,
    val energy: Double = 0.0,
    @SerialName("frequencyHz") val frequencyHz: Double = 50.0,
    @SerialName("leakageMA") val leakageMA: Double = 0.0,
    @SerialName("temperatureC") val temperatureC: Double = 0.0
) {
    private val effectiveDecoded: BreakerDecodedDto? get() = decoded ?: reading?.decoded
    val resolvedOnline: Boolean get() = isOnline || online || (reading?.online == true)
    val resolvedSwitchState: Boolean get() = effectiveDecoded?.switchState ?: switchState
    val resolvedVoltage: Double get() = effectiveDecoded?.voltageV?.takeIf { it > 0 } ?: voltageV.takeIf { it > 0 } ?: voltage
    val resolvedCurrent: Double get() = effectiveDecoded?.currentA ?: currentA.takeIf { it > 0 } ?: current
    val resolvedPower: Double get() = effectiveDecoded?.powerW ?: powerW.takeIf { it > 0 } ?: power
    val resolvedEnergy: Double get() = effectiveDecoded?.totalEnergyKwh?.takeIf { it > 0 } ?: totalKWh.takeIf { it > 0 } ?: energy
    val resolvedFrequency: Double get() = effectiveDecoded?.frequencyHz?.takeIf { it > 0 } ?: frequencyHz
    val resolvedLeakage: Double get() = effectiveDecoded?.leakageCurrentMa ?: leakageMA
    val resolvedTemperature: Double get() = effectiveDecoded?.temperatureC ?: temperatureC
}

@Serializable
data class TelemetryUpdateEvent(
    @SerialName("nodeId") val nodeId: String = "",
    @SerialName("node_id") val nodeIdSnake: String = "",
    val name: String = "",
    val ip: String = "",
    val rssi: Int = 0,
    @SerialName("uptime_sec") val uptimeSec: Long = 0,
    @SerialName("free_heap") val freeHeap: Long = 0,
    val channels: List<TelemetryChannelDto> = emptyList(),
    val sensors: List<SensorModel> = emptyList()
) {
    val resolvedNodeId: String get() = nodeId.ifBlank { nodeIdSnake }
}

@Serializable
data class TelemetryChannelDto(
    @SerialName("channelId") val channelId: Int = 0,
    @SerialName("channel_id") val channelIdSnake: Int = 0,
    val id: Int = 0,
    val pin: Int = 0,
    val name: String = "",
    val room: String = "",
    val function: String = "",
    @Serializable(with = FlexibleBooleanSerializer::class)
    val state: Boolean = false
) {
    val resolvedChannelId: Int get() = if (channelId > 0) channelId else if (channelIdSnake > 0) channelIdSnake else id
}

@Serializable
data class RelaySyncEvent(
    @SerialName("nodeId") val nodeId: String = "",
    @SerialName("node_id") val nodeIdSnake: String = "",
    val channels: List<TelemetryChannelDto> = emptyList()
) {
    val resolvedNodeId: String get() = nodeId.ifBlank { nodeIdSnake }
}

@Serializable
data class SensorTelemetryEvent(
    @SerialName("nodeId") val nodeId: String = "",
    val sensorType: String = "",
    @Serializable(with = FlexibleStringSerializer::class)
    val value: String = ""
)

@Serializable
data class ServerNotificationMetadata(
    @SerialName("nodeId") val nodeId: String = "",
    @SerialName("node_id") val nodeIdSnake: String = ""
) {
    val resolvedNodeId: String get() = nodeId.ifBlank { nodeIdSnake }
}

@Serializable
data class ServerNotificationEvent(
    @Serializable(with = FlexibleStringSerializer::class)
    val id: String = "",
    val title: String = "",
    val message: String = "",
    val type: String = "",
    val severity: String = "INFO",
    val category: String = "SYSTEM",
    @Serializable(with = FlexibleBooleanSerializer::class)
    val read: Boolean = false,
    val timestamp: String = "",
    @SerialName("created_at") val createdAt: String = "",
    val metadata: ServerNotificationMetadata? = null
)

@Serializable
data class SolarUpdateEvent(
    @SerialName("updated_at") val updatedAt: String = "",
    val plant: SolarPlantSummary = SolarPlantSummary(),
    val inverters: Map<String, InverterSnapshot> = emptyMap(),
    val history: List<SolarHistoryPoint> = emptyList()
)
