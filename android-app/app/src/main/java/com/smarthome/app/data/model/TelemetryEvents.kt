package com.smarthome.app.data.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class PinUpdateEvent(
    @SerialName("nodeId") val nodeId: String = "",
    @SerialName("channelId") val channelId: Int = 0,
    val state: Boolean = false
)

@Serializable
data class NodeStatusEvent(
    @SerialName("nodeId") val nodeId: String = "",
    val isOnline: Boolean = false
)

@Serializable
data class BreakerTelemetryEvent(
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
    @SerialName("frequencyHz") val frequencyHz: Double = 50.0,
    val frequency: Double = 50.0,
    @SerialName("leakageMA") val leakageMA: Double = 0.0,
    val leakage: Double = 0.0,
    @SerialName("temperatureC") val temperatureC: Double = 0.0,
    val temperature: Double = 0.0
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
data class SensorTelemetryEvent(
    @SerialName("nodeId") val nodeId: String = "",
    val sensorType: String = "",
    val value: String = ""
)
