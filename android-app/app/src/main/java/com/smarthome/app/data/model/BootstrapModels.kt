package com.smarthome.app.data.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class MobileLoginRequest(
    val username: String = "admin",
    val password: String = "admin123"
)

@Serializable
data class MobileLoginResponse(
    val success: Boolean = false,
    val token: String? = null,
    val user: UserInfo? = null,
    val server: ServerInfo? = null,
    val error: String? = null
)

@Serializable
data class UserInfo(
    val id: String? = null,
    val username: String = "Admin",
    val role: String = "mobile_admin"
)

@Serializable
data class ServerInfo(
    val name: String = "SmartHome Go Edge Gateway",
    val version: String = "2.0.0",
    val mode: String = "edge_relay",
    val centralOnline: Boolean = false
)

@Serializable
data class MobileStatusResponse(
    val online: Boolean = false,
    val server: String = "",
    val uptimeSec: Long = 0,
    val centralOnline: Boolean = false,
    val nodesCount: Int = 0,
    val breakerOnline: Boolean = false
)

@Serializable
data class BootstrapResponse(
    val success: Boolean = false,
    val serverTime: Long = 0,
    val centralOnline: Boolean = false,
    val homes: List<HomeModel> = emptyList(),
    val rooms: List<RoomModel> = emptyList(),
    val nodes: List<NodeModel> = emptyList(),
    val relays: List<RelayModel> = emptyList(),
    val sensors: List<SensorModel> = emptyList(),
    val breaker: BreakerModel = BreakerModel()
)

@Serializable
data class HomeModel(
    val id: String = "",
    val name: String = "Home",
    val address: String? = null,
    @SerialName("created_at") val createdAt: String? = null
)

@Serializable
data class RoomModel(
    val id: String = "",
    @SerialName("home_id") val homeId: String? = null,
    val name: String = "",
    val floor: String? = "Ground Floor",
    val icon: String? = null,
    @SerialName("created_at") val createdAt: String? = null
)

@Serializable
data class NodeModel(
    @SerialName("nodeId") val nodeId: String = "",
    val name: String = "",
    val ip: String = "",
    val rssi: Int = 0,
    val isOnline: Boolean = false,
    val freeHeap: Long = 0,
    val firmwareVersion: String? = null
)

@Serializable
data class RelayModel(
    val id: String = "",
    @SerialName("nodeId") val nodeId: String = "",
    @SerialName("node_name") val nodeName: String? = null,
    @SerialName("channelId") val channelId: Int = 0,
    val pin: Int = 0,
    val name: String = "Relay",
    val room: String = "General",
    val function: String? = "Light",
    val state: Boolean = false,
    @SerialName("current_state") val currentState: Int = 0,
    @SerialName("node_online") val nodeOnline: Boolean = false,
    @SerialName("node_ip") val nodeIp: String? = null
) {
    val gpioPin: Int get() = if (pin > 0) pin else channelId
    val deviceType: String get() = function?.lowercase() ?: "light"
}

@Serializable
data class SensorModel(
    val id: String = "",
    @SerialName("nodeId") val nodeId: String = "",
    @SerialName("node_name") val nodeName: String? = null,
    val type: String = "sensor",
    val name: String = "Sensor",
    val room: String = "General",
    val value: String = "0",
    val unit: String = "",
    @SerialName("updated_at") val updatedAt: String? = null
)

@Serializable
data class BreakerModel(
    val online: Boolean = false,
    val switchState: Boolean = false,
    @SerialName("voltageV") val voltageV: Double = 0.0,
    val voltage: Double = 0.0,
    @SerialName("currentA") val currentA: Double = 0.0,
    val current: Double = 0.0,
    @SerialName("powerW") val powerW: Double = 0.0,
    val power: Double = 0.0,
    @SerialName("totalKWh") val totalKWh: Double = 0.0,
    val energy: Double = 0.0,
    @SerialName("leakageMA") val leakageMA: Double = 0.0,
    val leakage: Double = 0.0,
    @SerialName("frequencyHz") val frequencyHz: Double = 50.0,
    val frequency: Double = 50.0,
    @SerialName("temperatureC") val temperatureC: Double = 0.0,
    val temperature: Double = 0.0,
    val autoCountdownMinutes: Int = 0,
    val maintenanceLocked: Boolean = false,
    val lastUpdated: Long = 0
) {
    val displayVoltage: Double get() = if (voltageV > 0) voltageV else voltage
    val displayCurrent: Double get() = if (currentA > 0) currentA else current
    val displayPower: Double get() = if (powerW > 0) powerW else power
    val displayEnergy: Double get() = if (totalKWh > 0) totalKWh else energy
    val displayLeakage: Double get() = if (leakageMA > 0) leakageMA else leakage
    val displayFrequency: Double get() = if (frequencyHz > 0) frequencyHz else frequency
    val displayTemperature: Double get() = if (temperatureC > 0) temperatureC else temperature
}

@Serializable
data class AutomationModel(
    val id: String = "",
    val name: String = "",
    val trigger: String = "",
    val condition: String = "",
    val action: String = "",
    val enabled: Boolean = true,
    @SerialName("created_at") val createdAt: String? = null
) {
    val triggerDescription: String
        get() = if (condition.isNotBlank()) condition else trigger
}

@Serializable
data class AutomationToggleResponse(
    val success: Boolean = false,
    val enabled: Boolean = false
)

@Serializable
data class EnergyHistoryResponse(
    val success: Boolean = false,
    val range: String = "24h",
    val history: List<EnergyHistorySlotModel> = emptyList(),
    val summary: EnergySummaryModel? = null
)

@Serializable
data class EnergyHistorySlotModel(
    val slot: String = "",
    val lbl: String = "",
    val kwh: Double = 0.0,
    @SerialName("avg_w") val avgW: Double = 0.0,
    @SerialName("peak_w") val peakW: Double = 0.0,
    @SerialName("avg_v") val avgV: Double = 0.0
)

@Serializable
data class EnergySummaryResponse(
    val success: Boolean = false,
    val summary: EnergySummaryModel? = null
)

@Serializable
data class EnergySummaryModel(
    val today: EnergyMetricDayModel? = null,
    val yesterday: EnergyMetricDayModel? = null,
    @SerialName("last24h") val last24h: EnergyMetricDayModel? = null,
    @SerialName("this_month") val thisMonth: EnergyMetricMonthModel? = null,
    val settings: EnergySettingsModel? = null
)

@Serializable
data class EnergyMetricDayModel(
    val kwh: Double = 0.0,
    @SerialName("total_kwh") val totalKwh: Double = 0.0,
    val cost: Double = 0.0,
    @SerialName("peak_w") val peakW: Double = 0.0,
    @SerialName("avg_w") val avgW: Double = 0.0,
    @SerialName("mean_power_w") val meanPowerW: Double = 0.0,
    @SerialName("avg_v") val avgV: Double = 0.0,
    @SerialName("mean_voltage_v") val meanVoltageV: Double = 0.0
) {
    val displayKwh: Double get() = if (kwh > 0) kwh else totalKwh
}

@Serializable
data class EnergyMetricMonthModel(
    val kwh: Double = 0.0,
    @SerialName("projected_kwh") val projectedKwh: Double = 0.0,
    @SerialName("projected_cost") val projectedCost: Double = 0.0
)

@Serializable
data class EnergySettingsModel(
    val currency: String = "₹",
    @SerialName("tariff_rate") val tariffRate: Double = 7.5
)

@Serializable
data class RelayToggleRequest(
    val state: Boolean? = null
)

@Serializable
data class RelayToggleResponse(
    val success: Boolean = false,
    val nodeId: String = "",
    val channelId: Int = 0,
    val state: Boolean = false,
    val pin: Int = 0,
    val error: String? = null
)

@Serializable
data class BreakerSwitchRequest(
    val state: Boolean
)

@Serializable
data class BreakerSwitchResponse(
    val success: Boolean = false,
    val state: Boolean = false,
    val message: String? = null,
    val error: String? = null
)

@Serializable
data class GenericSuccessResponse(
    val success: Boolean = false,
    val message: String? = null,
    val error: String? = null
)
