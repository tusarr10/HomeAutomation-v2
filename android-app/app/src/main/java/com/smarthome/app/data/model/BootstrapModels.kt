package com.smarthome.app.data.model

import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.descriptors.PrimitiveKind
import kotlinx.serialization.descriptors.PrimitiveSerialDescriptor
import kotlinx.serialization.descriptors.SerialDescriptor
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlinx.serialization.json.JsonDecoder
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.intOrNull

object FlexibleStringSerializer : KSerializer<String> {
    override val descriptor: SerialDescriptor = PrimitiveSerialDescriptor("FlexibleString", PrimitiveKind.STRING)
    override fun serialize(encoder: Encoder, value: String) = encoder.encodeString(value)
    override fun deserialize(decoder: Decoder): String {
        val jsonDecoder = decoder as? JsonDecoder ?: return decoder.decodeString()
        val element = jsonDecoder.decodeJsonElement()
        return if (element is JsonPrimitive) element.content else element.toString()
    }
}

object FlexibleBooleanSerializer : KSerializer<Boolean> {
    override val descriptor: SerialDescriptor = PrimitiveSerialDescriptor("FlexibleBoolean", PrimitiveKind.BOOLEAN)
    override fun serialize(encoder: Encoder, value: Boolean) = encoder.encodeBoolean(value)
    override fun deserialize(decoder: Decoder): Boolean {
        val jsonDecoder = decoder as? JsonDecoder ?: return decoder.decodeBoolean()
        val element = jsonDecoder.decodeJsonElement()
        if (element is JsonPrimitive) {
            element.booleanOrNull?.let { return it }
            element.intOrNull?.let { return it != 0 }
            element.doubleOrNull?.let { return it != 0.0 }
            val c = element.content.trim().lowercase()
            return c == "true" || c == "1" || c == "on" || c == "yes"
        }
        return false
    }
}

@Serializable
data class MobileLoginRequest(
    val username: String,
    val password: String,
    @SerialName("remember_me") val rememberMe: Boolean = true
)

@Serializable
data class MobileLoginResponse(
    val success: Boolean = false,
    val token: String? = null,
    @SerialName("expires_at") val expiresAt: String? = null,
    val user: UserInfo? = null,
    val server: ServerInfo? = null,
    val error: String? = null
)

@Serializable
data class AuthMeResponse(
    val success: Boolean = false,
    val user: UserInfo? = null,
    val message: String? = null,
    val error: String? = null
)

@Serializable
data class UserScopeModel(
    val id: Int = 0,
    @SerialName("scope_type") val scopeType: String = "",
    @SerialName("scope_identifier") val scopeIdentifier: String = "",
    @SerialName("scope_value") val scopeValue: String = "",
    @SerialName("room_id") val roomId: Int? = null,
    @SerialName("home_id") val homeId: Int? = null,
    val name: String = "",
    val description: String = "",
    @SerialName("created_at") val createdAt: String = ""
) {
    val resolvedIdentifier: String
        get() = scopeIdentifier.trim()
            .ifBlank { scopeValue.trim() }
            .ifBlank { roomId?.toString() ?: homeId?.toString() ?: "" }

    val isGlobalScope: Boolean
        get() = scopeType.equals("GLOBAL", true) ||
            resolvedIdentifier == "*" ||
            resolvedIdentifier.equals("all", true)

    val isRoomScope: Boolean
        get() = scopeType.equals("ROOM", true)

    fun matchesRoom(room: RoomModel): Boolean {
        if (isGlobalScope) return true
        if (!isRoomScope) return false
        val targetId = room.id.trim()
        val targetName = room.name.trim()
        val ident = resolvedIdentifier
        val label = name.trim()
        return (targetId.isNotBlank() && (
            ident.equals(targetId, true) ||
                ident.equals("room:$targetId", true) ||
                ident.equals("room_$targetId", true) ||
                (roomId != null && roomId.toString() == targetId)
            )) ||
            (targetName.isNotBlank() && (
                ident.equals(targetName, true) ||
                    label.equals(targetName, true)
                ))
    }

    fun matchesRoomName(roomName: String): Boolean {
        if (isGlobalScope) return true
        if (!isRoomScope) return false
        val clean = roomName.trim()
        if (clean.isBlank()) return false
        return resolvedIdentifier.equals(clean, true) || name.trim().equals(clean, true)
    }
}

@Serializable
data class UserInfo(
    @Serializable(with = FlexibleStringSerializer::class)
    val id: String? = null,
    val username: String = "",
    @SerialName("full_name") val fullName: String = "",
    val email: String = "",
    val role: String = "",
    val roles: List<String> = emptyList(),
    val permissions: List<String> = emptyList(),
    val scopes: List<UserScopeModel> = emptyList(),
    @Serializable(with = FlexibleBooleanSerializer::class)
    @SerialName("is_active") val isActive: Boolean = true,
    @Serializable(with = FlexibleBooleanSerializer::class)
    @SerialName("is_superuser") val isSuperuser: Boolean = false,
    @SerialName("active_sessions") val activeSessions: Int = 0,
    @SerialName("created_at") val createdAt: String = ""
) {
    val effectiveRoles: List<String>
        get() = (roles + listOfNotNull(role.takeIf { it.isNotBlank() }))
            .map { it.trim().uppercase() }
            .filter { it.isNotBlank() }
            .distinct()

    val effectivePermissions: Set<String>
        get() = permissions.map { it.trim().lowercase() }.filter { it.isNotBlank() }.toSet()

    val isAdmin: Boolean
        get() = isSuperuser ||
            effectiveRoles.any { it == "SUPER_ADMIN" || it == "ADMIN" || it == "HOME_OWNER" } ||
            effectivePermissions.any { it == "*" || it == "users:manage" || it == "roles:manage" || it == "scopes:manage" }

    val canManage: Boolean
        get() = isAdmin ||
            effectiveRoles.any { it == "HOME_ADMIN" || it == "DEVICE_MANAGER" || it == "DEVELOPER" } ||
            effectivePermissions.any {
                it == "*" || it == "rooms:manage" || it == "homes:manage" ||
                    it == "devices:manage" || it == "config:manage" ||
                    it == "firmware:deploy" || it == "system:manage"
            }

    val canControl: Boolean
        get() = canManage ||
            effectiveRoles.any { it == "FAMILY_MEMBER" || it == "GUEST" || it == "OPERATOR" } ||
            effectivePermissions.any { it == "*" || it == "devices:control" || it == "commands:execute" }

    val isViewerOnly: Boolean
        get() = !canControl

    val isFamilyOrGuestRestricted: Boolean
        get() = !canManage

    val displayName: String
        get() = fullName.ifBlank { username.ifBlank { "Account" } }

    val displayRole: String
        get() = when {
            isSuperuser || "SUPER_ADMIN" in effectiveRoles -> "Super Admin"
            "ADMIN" in effectiveRoles -> "Administrator"
            "HOME_OWNER" in effectiveRoles -> "Home Owner"
            "HOME_ADMIN" in effectiveRoles -> "Home Admin"
            "DEVICE_MANAGER" in effectiveRoles -> "Device Manager"
            "DEVELOPER" in effectiveRoles -> "Developer"
            "OPERATOR" in effectiveRoles -> "Operator"
            "FAMILY_MEMBER" in effectiveRoles -> "Family Member"
            "GUEST" in effectiveRoles -> "Guest"
            "VIEWER" in effectiveRoles -> "Read-Only Viewer"
            effectiveRoles.isNotEmpty() -> effectiveRoles.first()
            else -> "User"
        }

    fun hasRestrictedRoomScopes(): Boolean {
        if (canManage) return false
        val roomScopes = scopes.filter { it.isRoomScope }
        if (roomScopes.isEmpty()) return false
        return scopes.none { it.isGlobalScope }
    }

    fun canAccessRoom(room: RoomModel): Boolean {
        if (!hasRestrictedRoomScopes()) return true
        return scopes.any { it.matchesRoom(room) }
    }

    fun canAccessRoomName(roomName: String, allRooms: List<RoomModel> = emptyList()): Boolean {
        if (!hasRestrictedRoomScopes()) return true
        val matched = allRooms.find { it.name.trim().equals(roomName.trim(), ignoreCase = true) }
        if (matched != null) return canAccessRoom(matched)
        return scopes.any { it.matchesRoomName(roomName) }
    }

    fun filterAccessibleRooms(rooms: List<RoomModel>): List<RoomModel> {
        if (!hasRestrictedRoomScopes()) return rooms
        return rooms.filter { canAccessRoom(it) }
    }
}

enum class AuthSessionState {
    CHECKING,
    AUTHENTICATED,
    UNAUTHENTICATED
}

@Serializable
data class AuthSessionModel(
    val id: String = "",
    @SerialName("token_prefix") val tokenPrefix: String = "",
    @SerialName("user_id") val userId: Int = 0,
    @SerialName("ip_address") val ipAddress: String = "",
    @SerialName("user_agent") val userAgent: String = "",
    @SerialName("created_at") val createdAt: String = "",
    @SerialName("last_active_at") val lastActiveAt: String = "",
    @SerialName("expires_at") val expiresAt: String = "",
    @Serializable(with = FlexibleBooleanSerializer::class)
    @SerialName("is_revoked") val isRevoked: Boolean = false,
    @Serializable(with = FlexibleBooleanSerializer::class)
    @SerialName("is_current") val isCurrent: Boolean = false
) {
    val resolvedId: String
        get() = id.ifBlank { tokenPrefix }.ifBlank { "${userId}_${createdAt}_${ipAddress}" }
}

@Serializable
data class AuthSessionsResponse(
    val success: Boolean = false,
    val sessions: List<AuthSessionModel> = emptyList(),
    val error: String? = null
)

@Serializable
data class UpdateProfileRequest(
    @SerialName("full_name") val fullName: String,
    val email: String
)

@Serializable
data class ChangePasswordRequest(
    val oldPassword: String,
    val newPassword: String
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
    val breakerOnline: Boolean = false,
    val solarOnlineCount: Int = 0,
    val solarPowerW: Double = 0.0,
    val solarDailyKWh: Double = 0.0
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
    val breaker: BreakerModel = BreakerModel(),
    val solar: SolarPlantSummary = SolarPlantSummary(),
    val solarLive: SolarLiveSnapshot? = null,
    val solarBalance: SolarBalance? = null,
    val solarSettings: SolarSettings? = null
)

@Serializable
data class HomeModel(
    @Serializable(with = FlexibleStringSerializer::class)
    val id: String = "",
    val name: String = "Primary Residence",
    val description: String? = null,
    val timezone: String? = null,
    val address: String? = null,
    @SerialName("rooms_count") val roomsCount: Int = 0,
    @SerialName("nodes_count") val nodesCount: Int = 0,
    @Serializable(with = FlexibleStringSerializer::class)
    @SerialName("created_at") val createdAt: String? = null
)

@Serializable
data class RoomModel(
    @Serializable(with = FlexibleStringSerializer::class)
    val id: String = "",
    @Serializable(with = FlexibleStringSerializer::class)
    @SerialName("home_id") val homeId: String? = null,
    @SerialName("home_name") val homeName: String? = null,
    val name: String = "",
    val floor: String? = "Ground Floor",
    val icon: String? = null,
    @SerialName("nodes_count") val nodesCount: Int = 0,
    @SerialName("relays_count") val relaysCount: Int = 0,
    @SerialName("layout_json") val layoutJson: String? = null,
    @Serializable(with = FlexibleStringSerializer::class)
    @SerialName("created_at") val createdAt: String? = null
)

@Serializable
data class NodeModel(
    @SerialName("nodeId") val nodeId: String = "",
    @SerialName("node_id") val nodeIdSnake: String = "",
    val name: String = "",
    @SerialName("node_name") val nodeNameAlt: String = "",
    val ip: String = "",
    @SerialName("ip_address") val ipAddressAlt: String = "",
    val mac: String = "",
    @SerialName("mac_address") val macAddressAlt: String = "",
    val rssi: Int = 0,
    @Serializable(with = FlexibleBooleanSerializer::class)
    val isOnline: Boolean = false,
    @Serializable(with = FlexibleBooleanSerializer::class)
    @SerialName("is_online") val isOnlineSnake: Boolean = false,
    val freeHeap: Long = 0,
    @SerialName("free_heap") val freeHeapSnake: Long = 0,
    val uptimeSec: Long = 0,
    @SerialName("uptime_sec") val uptimeSecSnake: Long = 0,
    val firmwareVersion: String? = null,
    @SerialName("firmware_version") val firmwareVersionSnake: String? = null,
    @SerialName("hardware_type") val hardwareType: String? = null,
    @SerialName("mcu_type") val mcuType: String? = null,
    val room: String? = null,
    @SerialName("room_name") val roomName: String? = null,
    @SerialName("room_id") val roomId: Int = 0,
    @SerialName("home_id") val homeId: Int = 0,
    @SerialName("home_name") val homeName: String? = null,
    @Serializable(with = FlexibleBooleanSerializer::class)
    @SerialName("is_paired") val isPaired: Boolean = false,
    @SerialName("relays_count") val relaysCount: Int = 0,
    @SerialName("flash_capacity") val flashCapacity: Long = 0,
    @SerialName("device_group") val deviceGroup: String? = null,
    @SerialName("auth_username") val authUsername: String? = null,
    @SerialName("auth_password") val authPassword: String? = null,
    @SerialName("last_seen_str") val lastSeenStr: String? = null
) {
    val resolvedNodeId: String get() = nodeId.ifBlank { nodeIdSnake }
    val resolvedName: String get() = name.ifBlank { nodeNameAlt.ifBlank { resolvedNodeId } }
    val resolvedIp: String get() = ip.ifBlank { ipAddressAlt }
    val resolvedMac: String get() = mac.ifBlank { macAddressAlt }
    val resolvedOnline: Boolean get() = isOnline || isOnlineSnake
    val resolvedHeap: Long get() = if (freeHeap > 0) freeHeap else freeHeapSnake
    val resolvedUptime: Long get() = if (uptimeSec > 0) uptimeSec else uptimeSecSnake
    val resolvedFirmware: String get() = firmwareVersion?.takeIf { it.isNotBlank() } ?: firmwareVersionSnake ?: "1.0"
    val resolvedRoom: String get() = room?.takeIf { it.isNotBlank() } ?: roomName?.takeIf { it.isNotBlank() } ?: "Unassigned"
    val resolvedHome: String get() = homeName?.takeIf { it.isNotBlank() } ?: "Primary Residence"
}

@Serializable
data class RelayModel(
    @Serializable(with = FlexibleStringSerializer::class)
    val id: String = "",
    @SerialName("nodeId") val nodeId: String = "",
    @SerialName("node_id") val nodeIdSnake: String = "",
    @SerialName("node_name") val nodeName: String? = null,
    @SerialName("channelId") val channelId: Int = 0,
    @SerialName("channel_id") val channelIdSnake: Int = 0,
    val pin: Int = 0,
    val name: String = "Relay",
    val room: String = "General",
    @SerialName("home_name") val homeName: String? = null,
    val function: String? = "Light",
    @Serializable(with = FlexibleBooleanSerializer::class)
    val state: Boolean = false,
    @SerialName("current_state") val currentState: Int = 0,
    @Serializable(with = FlexibleBooleanSerializer::class)
    @SerialName("node_online") val nodeOnline: Boolean = false,
    @SerialName("node_ip") val nodeIp: String? = null,
    val icon: String? = null,
    @SerialName("pin_mode") val pinMode: String? = null,
    @SerialName("pos_x") val posX: Double? = null,
    @SerialName("pos_y") val posY: Double? = null
) {
    val resolvedNodeId: String get() = nodeId.ifBlank { nodeIdSnake }
    val resolvedChannelId: Int get() = if (channelId > 0) channelId else channelIdSnake
    val gpioPin: Int get() = if (pin > 0) pin else resolvedChannelId
    val deviceType: String get() = function?.lowercase() ?: "light"
}

@Serializable
data class SensorModel(
    @Serializable(with = FlexibleStringSerializer::class)
    val id: String = "",
    @SerialName("nodeId") val nodeId: String = "",
    @SerialName("node_name") val nodeName: String? = null,
    val type: String = "sensor",
    @SerialName("sensor_type") val sensorType: String? = null,
    val name: String = "Sensor",
    val room: String = "General",
    @Serializable(with = FlexibleStringSerializer::class)
    val value: String = "0",
    val unit: String = "",
    @SerialName("updated_at") val updatedAt: String? = null
) {
    val resolvedType: String get() = sensorType?.takeIf { it.isNotBlank() } ?: type
}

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
    val ipAddress: String = "192.168.1.25",
    val deviceName: String = "Wi-Fi Smart Circuit Breaker (Main)",
    val overcurrentLimitA: Double = 63.0,
    val overvoltageThreshold: Double = 265.0,
    val leakageThresholdMa: Double = 30.0,
    val highTempThresholdC: Double = 70.0,
    val powerFactor: Double = 0.0,
    val apparentPowerVa: Double = 0.0,
    val autoRecloseEnabled: Boolean = false,
    val autoRecloseDelayS: Double = 30.0,
    val powerOnBehavior: String = "on",
    val modelStr: String = "",
    val faults: Map<String, Boolean> = emptyMap(),
    val childLock: Boolean = false,
    val hasAlarm: Boolean = false,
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
data class BreakerFullResponse(
    val success: Boolean = false,
    val nodeId: String = "",
    val macAddress: String = "",
    val config: BreakerConfigDto? = null,
    val reading: BreakerReadingDto? = null,
    val energySummary: EnergySummaryModel? = null
)

@Serializable
data class BreakerConfigDto(
    @SerialName("device_name") val deviceName: String = "Wi-Fi Smart Circuit Breaker",
    @SerialName("device_id") val deviceId: String = "",
    @SerialName("ip_address") val ipAddress: String = "",
    @SerialName("mac_address") val macAddress: String = ""
)

@Serializable
data class BreakerReadingDto(
    val online: Boolean = false,
    val source: String = "",
    val timestamp: String = "",
    val decoded: BreakerDecodedDto? = null
)

@Serializable
data class BreakerDecodedDto(
    @Serializable(with = FlexibleBooleanSerializer::class)
    @SerialName("switch_state") val switchState: Boolean = false,
    @SerialName("voltage_v") val voltageV: Double = 0.0,
    @SerialName("current_a") val currentA: Double = 0.0,
    @SerialName("power_w") val powerW: Double = 0.0,
    @SerialName("power_kw") val powerKw: Double = 0.0,
    @SerialName("frequency_hz") val frequencyHz: Double = 50.0,
    @SerialName("temperature_c") val temperatureC: Double = 0.0,
    @SerialName("total_energy_kwh") val totalEnergyKwh: Double = 0.0,
    @SerialName("leakage_current_ma") val leakageCurrentMa: Double = 0.0,
    @SerialName("overcurrent_limit_a") val overcurrentLimitA: Double = 63.0,
    @SerialName("overvoltage_threshold") val overvoltageThreshold: Double = 265.0,
    @SerialName("leakage_threshold_ma") val leakageThresholdMa: Double = 30.0,
    @SerialName("high_temp_threshold_c") val highTempThresholdC: Double = 70.0,
    @SerialName("power_factor") val powerFactor: Double = 0.0,
    @SerialName("apparent_power_va") val apparentPowerVa: Double = 0.0,
    @SerialName("auto_reclose_delay_s") val autoRecloseDelayS: Double = 30.0,
    @SerialName("power_on_behavior") val powerOnBehavior: String = "on",
    @SerialName("model_str") val modelStr: String = "",
    val faults: Map<String, Boolean> = emptyMap(),
    @Serializable(with = FlexibleBooleanSerializer::class)
    @SerialName("auto_reclose_enabled") val autoRecloseEnabled: Boolean = false,
    @Serializable(with = FlexibleBooleanSerializer::class)
    @SerialName("child_lock") val childLock: Boolean = false,
    @Serializable(with = FlexibleBooleanSerializer::class)
    @SerialName("has_alarm") val hasAlarm: Boolean = false
)

@Serializable
data class AutomationModel(
    @Serializable(with = FlexibleStringSerializer::class)
    val id: String = "",
    val name: String = "",
    val description: String = "",
    val trigger: String = "",
    @SerialName("trigger_type") val triggerType: String = "",
    val condition: String = "",
    @SerialName("condition_logic") val conditionLogic: String = "",
    val action: String = "",
    @Serializable(with = FlexibleBooleanSerializer::class)
    val enabled: Boolean = true,
    @SerialName("execution_count") val executionCount: Int = 0,
    @Serializable(with = FlexibleStringSerializer::class)
    @SerialName("created_at") val createdAt: String? = null
) {
    val resolvedTrigger: String get() = triggerType.ifBlank { trigger }
    val triggerDescription: String
        get() = description.ifBlank { condition.ifBlank { resolvedTrigger } }
}

@Serializable
data class CreateAutomationRequest(
    val name: String,
    val trigger: String = "time",
    val condition: String = "",
    val action: String = "",
    val enabled: Boolean = true
)

@Serializable
data class AutomationToggleResponse(
    val success: Boolean = false,
    @Serializable(with = FlexibleBooleanSerializer::class)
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
data class UsersListResponse(
    val success: Boolean = false,
    val users: List<UserRecordModel> = emptyList(),
    val error: String? = null
)

@Serializable
data class UserRecordModel(
    @Serializable(with = FlexibleStringSerializer::class)
    val id: String = "",
    val username: String = "",
    @SerialName("full_name") val fullName: String = "",
    val email: String = "",
    val role: String = "",
    val roles: List<String> = emptyList(),
    val permissions: List<String> = emptyList(),
    val scopes: List<UserScopeModel> = emptyList(),
    @SerialName("active_sessions") val activeSessions: Int = 0,
    @Serializable(with = FlexibleBooleanSerializer::class)
    @SerialName("is_active") val isActive: Boolean = true,
    @Serializable(with = FlexibleBooleanSerializer::class)
    @SerialName("is_superuser") val isSuperuser: Boolean = false,
    @SerialName("created_at") val createdAt: String = ""
) {
    val displayName: String get() = fullName.ifBlank { username }
    val primaryRole: String
        get() = when {
            isSuperuser -> "SUPER_ADMIN"
            roles.isNotEmpty() -> roles.first()
            role.isNotBlank() -> role
            else -> "FAMILY_MEMBER"
        }
    val displayRole: String
        get() = UserInfo(
            id = id,
            username = username,
            fullName = fullName,
            email = email,
            role = role,
            roles = roles,
            permissions = permissions,
            scopes = scopes,
            isActive = isActive,
            isSuperuser = isSuperuser
        ).displayRole
}

@Serializable
data class AdminCreateUserRequest(
    val username: String,
    val password: String,
    @SerialName("full_name") val fullName: String = "",
    val email: String = "",
    @SerialName("is_superuser") val isSuperuser: Boolean = false,
    @SerialName("role_names") val roleNames: List<String> = emptyList(),
    @SerialName("scope_ids") val scopeIds: List<Int> = emptyList()
)

@Serializable
data class AdminUpdateUserRequest(
    @SerialName("full_name") val fullName: String? = null,
    val email: String? = null,
    @SerialName("is_active") val isActive: Boolean? = null,
    @SerialName("is_superuser") val isSuperuser: Boolean? = null,
    @SerialName("role_names") val roleNames: List<String>? = null,
    @SerialName("scope_ids") val scopeIds: List<Int>? = null
)

@Serializable
data class AdminResetPasswordRequest(
    val newPassword: String
)

@Serializable
data class AdminUserMutationResponse(
    val success: Boolean = false,
    val user: UserRecordModel? = null,
    val message: String? = null,
    val error: String? = null
)

@Serializable
data class RoleRecordModel(
    val id: Int = 0,
    val name: String = "",
    val description: String = "",
    @SerialName("is_system") val isSystem: Boolean = false,
    val permissions: List<String> = emptyList()
)

@Serializable
data class AdminRolesResponse(
    val success: Boolean = false,
    val roles: List<RoleRecordModel> = emptyList(),
    val error: String? = null
)

@Serializable
data class AdminScopesResponse(
    val success: Boolean = false,
    val scopes: List<UserScopeModel> = emptyList(),
    val error: String? = null
)

@Serializable
data class CreateScopeRequest(
    @SerialName("scope_type") val scopeType: String = "ROOM",
    @SerialName("scope_identifier") val scopeIdentifier: String,
    val name: String,
    val description: String = ""
)

@Serializable
data class CreateScopeResponse(
    val success: Boolean = false,
    val scope: UserScopeModel? = null,
    val id: Int = 0,
    val message: String? = null,
    val error: String? = null
)

@Serializable
data class BatchRoomRequest(
    val room: String,
    val state: Boolean
)

@Serializable
data class BatchHomeRequest(
    val homeId: Int = 1,
    val state: Boolean
)

@Serializable
data class BreakerDpRequest(
    val dp: Int,
    val value: kotlinx.serialization.json.JsonElement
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
    val switchState: Boolean = false,
    val state: Boolean = false,
    val message: String? = null,
    val error: String? = null
) {
    val resolvedState: Boolean get() = switchState || state
}

@Serializable
data class GenericSuccessResponse(
    val success: Boolean = false,
    val message: String? = null,
    val error: String? = null
)

@Serializable
data class HomesListResponse(
    val success: Boolean = false,
    val homes: List<HomeModel> = emptyList()
)

@Serializable
data class RoomsListResponse(
    val success: Boolean = false,
    val rooms: List<RoomModel> = emptyList()
)

@Serializable
data class CreateHomeRequest(
    val name: String,
    val address: String = ""
)

@Serializable
data class CreateRoomRequest(
    @SerialName("home_id") val homeId: Int = 1,
    val name: String,
    val floor: String = "Ground",
    val icon: String = "room"
)

@Serializable
data class AssignNodeRequest(
    val homeId: Int = 1,
    val roomId: Int = 1,
    val targetRoom: String = "",
    val isCommon: Boolean = false
)

@Serializable
data class UpdateNodeSettingsRequest(
    val name: String,
    val ip: String = "",
    val room: String = "",
    @SerialName("home_id") val homeId: Int = 1,
    @SerialName("room_id") val roomId: Int = 1,
    @SerialName("auth_username") val authUsername: String = "admin",
    @SerialName("auth_password") val authPassword: String = "admin"
)

@Serializable
data class RelayAssignmentItem(
    val nodeId: String,
    val channelId: Int,
    val assigned: Boolean = true,
    val targetRoom: String
)

@Serializable
data class AssignRoomDevicesRequest(
    val nodeId: String = "",
    val targetRoom: String = "",
    val relayAssignments: List<RelayAssignmentItem> = emptyList()
)

@Serializable
data class NodeActionResponse(
    val success: Boolean = false,
    val status: String? = null,
    val message: String? = null,
    val error: String? = null,
    val count: Int = 0
)

@Serializable
data class NodeLogEntry(
    val uptimeMs: Long = 0,
    val msg: String = ""
)

@Serializable
data class I2cScanResponse(
    val count: Int = 0,
    val devices: List<kotlinx.serialization.json.JsonElement> = emptyList()
)

@Serializable
data class UnreadCountResponse(
    val count: Int = 0,
    val unread: Int = 0,
    val unreadCount: Int = 0
) {
    val resolvedCount: Int get() = if (unreadCount > 0) unreadCount else if (unread > 0) unread else count
}

@Serializable
data class ScheduledTaskModel(
    val id: Long = 0,
    val title: String = "",
    @SerialName("source_type") val sourceType: String = "TIMER",
    @SerialName("source_id") val sourceId: Int = 0,
    @SerialName("node_id") val nodeId: String = "",
    @SerialName("channel_id") val channelId: Int = 1,
    @Serializable(with = FlexibleBooleanSerializer::class)
    @SerialName("target_state") val targetState: Boolean = false,
    @SerialName("execute_at") val executeAt: Long = 0,
    @SerialName("delay_seconds") val delaySeconds: Int = 0,
    val attempt: Int = 0,
    @SerialName("max_attempts") val maxAttempts: Int = 2,
    @SerialName("retry_delay_sec") val retryDelaySec: Int = 15,
    val status: String = "PENDING",
    @SerialName("last_error") val lastError: String = "",
    @Serializable(with = FlexibleBooleanSerializer::class)
    @SerialName("notify_on_fail") val notifyOnFail: Boolean = true,
    @SerialName("created_at") val createdAt: String = "",
    @SerialName("updated_at") val updatedAt: String = "",
    @SerialName("completed_at") val completedAt: String? = null
)

@Serializable
data class TasksListResponse(
    val success: Boolean = false,
    val tasks: List<ScheduledTaskModel> = emptyList(),
    val nowEpoch: Long = 0,
    @SerialName("pending_count") val pendingCount: Int = 0,
    @SerialName("retrying_count") val retryingCount: Int = 0,
    @SerialName("failed_count") val failedCount: Int = 0,
    @SerialName("completed_count") val completedCount: Int = 0
)

@Serializable
data class CreateScheduledTaskRequest(
    val title: String = "",
    @SerialName("source_type") val sourceType: String = "TIMER",
    @SerialName("node_id") val nodeId: String,
    @SerialName("channel_id") val channelId: Int,
    val state: Boolean,
    @SerialName("delay_seconds") val delaySeconds: Int = 0,
    @SerialName("execute_at_time") val executeAtTime: String = "",
    @SerialName("max_attempts") val maxAttempts: Int = 2,
    @SerialName("retry_delay_sec") val retryDelaySec: Int = 15,
    @SerialName("notify_on_fail") val notifyOnFail: Boolean = true
)

@Serializable
data class CreateTaskResponse(
    val success: Boolean = false,
    val task: ScheduledTaskModel? = null,
    val message: String? = null,
    val error: String? = null
)

// ==================== Phase 8: Solar System & Utility Bill Models ====================

@Serializable
data class SolarAlertItem(
    val inverter: String = "",
    val message: String = ""
)

@Serializable
data class SolarPlantSummary(
    @SerialName("total_ac_power_w") val totalAcPowerW: Double = 0.0,
    @SerialName("total_pv_power_w") val totalPvPowerW: Double = 0.0,
    @SerialName("total_daily_kwh") val totalDailyKwh: Double = 0.0,
    @SerialName("total_lifetime_kwh") val totalLifetimeKwh: Double = 0.0,
    @SerialName("efficiency_pct") val efficiencyPct: Double = 0.0,
    @SerialName("online_count") val onlineCount: Int = 0,
    @SerialName("fault_count") val faultCount: Int = 0,
    @SerialName("warning_count") val warningCount: Int = 0,
    val faults: List<SolarAlertItem> = emptyList(),
    val warnings: List<SolarAlertItem> = emptyList()
)

@Serializable
data class InverterConnection(
    @SerialName("logger_ip") val loggerIp: String = "",
    val port: Int = 0,
    val protocol: String = "",
    @SerialName("logger_sn") val loggerSn: String = "",
    @SerialName("logger_fw") val loggerFw: String = "",
    @SerialName("wifi_ssid") val wifiSsid: String = "",
    @SerialName("wifi_rssi") val wifiRssi: String = "",
    @SerialName("cloud_status") val cloudStatus: String = "",
    @SerialName("ap_node") val apNode: String = ""
)

@Serializable
data class InverterDevice(
    val brand: String = "",
    val model: String = "",
    @SerialName("serial_number") val serialNumber: String = "",
    val firmware: String = "",
    val country: String = ""
)

@Serializable
data class InverterStatus(
    val code: Int = 0,
    val label: String = "Standby",
    @Serializable(with = FlexibleBooleanSerializer::class)
    @SerialName("has_fault") val hasFault: Boolean = false,
    val faults: List<String> = emptyList(),
    val warnings: List<String> = emptyList(),
    @SerialName("fault_registers") val faultRegisters: Map<String, JsonElement?> = emptyMap()
)

@Serializable
data class InverterSnapshot(
    val id: String = "",
    val name: String = "",
    @Serializable(with = FlexibleBooleanSerializer::class)
    val online: Boolean = false,
    @Serializable(with = FlexibleBooleanSerializer::class)
    val stale: Boolean = false,
    @SerialName("latency_ms") val latencyMs: Double = 0.0,
    val timestamp: String = "",
    @SerialName("inverter_rtc") val inverterRtc: String = "",
    val error: String = "",
    @SerialName("last_error") val lastError: String = "",
    val connection: InverterConnection = InverterConnection(),
    val device: InverterDevice = InverterDevice(),
    val status: InverterStatus = InverterStatus(),
    val metrics: Map<String, JsonElement?> = emptyMap()
) {
    fun metricDouble(key: String): Double? {
        val prim = metrics[key] as? JsonPrimitive ?: return null
        return prim.doubleOrNull ?: prim.contentOrNull?.toDoubleOrNull()
    }

    fun metricText(key: String): String? {
        val el = metrics[key] ?: return null
        val prim = el as? JsonPrimitive ?: return el.toString()
        return prim.contentOrNull?.takeIf { it.isNotBlank() && it != "null" }
    }
}

@Serializable
data class SolarHistoryPoint(
    val t: String = "",
    @SerialName("sm_w") val smW: Double = 0.0,
    @SerialName("gw_w") val gwW: Double = 0.0,
    @SerialName("total_w") val totalW: Double = 0.0,
    @SerialName("sm_v") val smV: Double? = null,
    @SerialName("gw_v") val gwV: Double? = null
)

@Serializable
data class SolarLiveSnapshot(
    val success: Boolean = true,
    @SerialName("updated_at") val updatedAt: String = "",
    val plant: SolarPlantSummary = SolarPlantSummary(),
    val inverters: Map<String, InverterSnapshot> = emptyMap(),
    val history: List<SolarHistoryPoint> = emptyList()
)

@Serializable
data class SolarBalance(
    @SerialName("solar_ac_power_w") val solarAcPowerW: Double = 0.0,
    @SerialName("solar_pv_power_w") val solarPvPowerW: Double = 0.0,
    @SerialName("conversion_efficiency_pct") val conversionEfficiencyPct: Double = 0.0,
    @SerialName("load_power_w") val loadPowerW: Double = 0.0,
    @SerialName("net_grid_power_w") val netGridPowerW: Double = 0.0,
    @SerialName("self_consumed_w") val selfConsumedW: Double = 0.0,
    @SerialName("exported_w") val exportedW: Double = 0.0,
    @SerialName("imported_w") val importedW: Double = 0.0,
    @SerialName("self_consumption_pct") val selfConsumptionPct: Double = 0.0,
    @SerialName("grid_independence_pct") val gridIndependencePct: Double = 0.0,
    @SerialName("today_solar_kwh") val todaySolarKwh: Double = 0.0,
    @SerialName("today_load_kwh") val todayLoadKwh: Double = 0.0,
    @SerialName("today_self_consumed_kwh") val todaySelfConsumedKwh: Double = 0.0,
    @SerialName("today_exported_kwh") val todayExportedKwh: Double = 0.0,
    @SerialName("today_estimated_savings") val todayEstimatedSavings: Double = 0.0,
    @SerialName("co2_offset_today_kg") val co2OffsetTodayKg: Double = 0.0,
    @SerialName("co2_offset_lifetime_kg") val co2OffsetLifetimeKg: Double = 0.0
)

@Serializable
data class SolarSettings(
    @SerialName("solar_capacity_kwp") val capacityKwp: Double = 6.0,
    @SerialName("tariff_rate") val importTariff: Double = 7.5,
    @SerialName("solar_export_tariff") val exportTariff: Double = 3.5,
    @SerialName("solar_system_cost") val systemCost: Double = 250000.0,
    @SerialName("solar_peak_sun_hours") val peakSunHours: Double = 5.0,
    @SerialName("solar_derate_factor") val derateFactor: Double = 0.82,
    @SerialName("solar_fixed_charge") val fixedCharge: Double = 0.0,
    @SerialName("solar_tax_pct") val taxPct: Double = 0.0,
    val currency: String = "₹"
)

@Serializable
data class SolarProjection(
    @SerialName("est_daily_kwh") val estDailyKwh: Double = 0.0,
    @SerialName("est_monthly_kwh") val estMonthlyKwh: Double = 0.0,
    @SerialName("est_annual_kwh") val estAnnualKwh: Double = 0.0,
    @SerialName("est_monthly_savings") val estMonthlySavings: Double = 0.0,
    @SerialName("est_annual_savings") val estAnnualSavings: Double = 0.0,
    @SerialName("payback_years") val paybackYears: Double = 0.0,
    @SerialName("annual_roi_pct") val annualRoiPct: Double = 0.0
)

@Serializable
data class SolarCalculateResponse(
    val success: Boolean = false,
    val settings: SolarSettings = SolarSettings(),
    @SerialName("live_balance") val liveBalance: SolarBalance = SolarBalance(),
    val projection: SolarProjection = SolarProjection()
)

@Serializable
data class SolarCalculateRequest(
    val save: Boolean = true,
    @SerialName("solar_capacity_kwp") val capacityKwp: Double,
    @SerialName("tariff_rate") val importTariff: Double,
    @SerialName("solar_export_tariff") val exportTariff: Double,
    @SerialName("solar_system_cost") val systemCost: Double,
    @SerialName("solar_peak_sun_hours") val peakSunHours: Double,
    @SerialName("solar_derate_factor") val derateFactor: Double,
    @SerialName("solar_fixed_charge") val fixedCharge: Double = 0.0,
    @SerialName("solar_tax_pct") val taxPct: Double = 0.0,
    val currency: String = "₹"
)

@Serializable
data class SolarHourlyRow(
    @SerialName("time_slot") val timeSlot: String = "",
    val label: String = "",
    @SerialName("inv1_kwh") val inv1Kwh: Double = 0.0,
    @SerialName("inv1_avg_w") val inv1AvgW: Double = 0.0,
    @SerialName("inv1_peak_w") val inv1PeakW: Double = 0.0,
    @SerialName("inv2_kwh") val inv2Kwh: Double = 0.0,
    @SerialName("inv2_avg_w") val inv2AvgW: Double = 0.0,
    @SerialName("inv2_peak_w") val inv2PeakW: Double = 0.0,
    @SerialName("combined_solar_kwh") val combinedSolarKwh: Double = 0.0,
    @SerialName("combined_avg_w") val combinedAvgW: Double = 0.0,
    @SerialName("combined_peak_w") val combinedPeakW: Double = 0.0,
    @SerialName("consumption_kwh") val consumptionKwh: Double = 0.0,
    @SerialName("self_consumed_kwh") val selfConsumedKwh: Double = 0.0,
    @SerialName("exported_kwh") val exportedKwh: Double = 0.0,
    @SerialName("grid_import_kwh") val gridImportKwh: Double = 0.0,
    @SerialName("bill_without_solar") val billWithoutSolar: Double = 0.0,
    @SerialName("net_bill_with_solar") val netBillWithSolar: Double = 0.0,
    @SerialName("savings_amount") val savingsAmount: Double = 0.0
)

@Serializable
data class SolarCompareTotals(
    @SerialName("inv1_kwh") val inv1Kwh: Double = 0.0,
    @SerialName("inv2_kwh") val inv2Kwh: Double = 0.0,
    @SerialName("combined_solar_kwh") val combinedSolarKwh: Double = 0.0,
    @SerialName("consumption_kwh") val consumptionKwh: Double = 0.0,
    @SerialName("bill_without_solar") val billWithoutSolar: Double = 0.0,
    @SerialName("net_bill_with_solar") val netBillWithSolar: Double = 0.0,
    @SerialName("savings_amount") val savingsAmount: Double = 0.0,
    @SerialName("peak_hour_label") val peakHourLabel: String = "—",
    @SerialName("peak_solar_kwh") val peakSolarKwh: Double = 0.0
)

@Serializable
data class SolarHourlyResponse(
    val success: Boolean = false,
    val settings: SolarSettings = SolarSettings(),
    val hours: List<SolarHourlyRow> = emptyList(),
    val totals: SolarCompareTotals = SolarCompareTotals()
)

@Serializable
data class SolarDailyRow(
    val date: String = "",
    @SerialName("inv1_kwh") val inv1Kwh: Double = 0.0,
    @SerialName("inv1_peak_w") val inv1PeakW: Double = 0.0,
    @SerialName("inv2_kwh") val inv2Kwh: Double = 0.0,
    @SerialName("inv2_peak_w") val inv2PeakW: Double = 0.0,
    @SerialName("combined_solar_kwh") val combinedSolarKwh: Double = 0.0,
    @SerialName("combined_peak_w") val combinedPeakW: Double = 0.0,
    @SerialName("consumption_kwh") val consumptionKwh: Double = 0.0,
    @SerialName("self_consumed_kwh") val selfConsumedKwh: Double = 0.0,
    @SerialName("exported_kwh") val exportedKwh: Double = 0.0,
    @SerialName("grid_import_kwh") val gridImportKwh: Double = 0.0,
    @SerialName("bill_without_solar") val billWithoutSolar: Double = 0.0,
    @SerialName("net_bill_with_solar") val netBillWithSolar: Double = 0.0,
    @SerialName("savings_amount") val savingsAmount: Double = 0.0
)

@Serializable
data class SolarDailyResponse(
    val success: Boolean = false,
    val days: Int = 30,
    val settings: SolarSettings = SolarSettings(),
    val rows: List<SolarDailyRow> = emptyList(),
    val totals: SolarCompareTotals = SolarCompareTotals()
)

@Serializable
data class UtilityBillRecord(
    val id: Long = 0,
    @SerialName("billing_period") val billingPeriod: String = "",
    @SerialName("start_date") val startDate: String = "",
    @SerialName("end_date") val endDate: String = "",
    @SerialName("grid_import_kwh") val gridImportKwh: Double = 0.0,
    @SerialName("grid_export_kwh") val gridExportKwh: Double = 0.0,
    @SerialName("fixed_charges") val fixedCharges: Double = 0.0,
    @SerialName("taxes_fees") val taxesFees: Double = 0.0,
    @SerialName("actual_bill_amount") val actualBillAmount: Double = 0.0,
    @SerialName("import_rate") val importRate: Double = 0.0,
    @SerialName("export_rate") val exportRate: Double = 0.0,
    val notes: String = "",
    @SerialName("created_at") val createdAt: String = "",
    @SerialName("recorded_inv1_kwh") val recordedInv1Kwh: Double = 0.0,
    @SerialName("recorded_inv2_kwh") val recordedInv2Kwh: Double = 0.0,
    @SerialName("recorded_solar_kwh") val recordedSolarKwh: Double = 0.0,
    @SerialName("recorded_consumption_kwh") val recordedConsumptionKwh: Double = 0.0,
    @SerialName("est_bill_without_solar") val estBillWithoutSolar: Double = 0.0,
    @SerialName("est_net_bill_with_solar") val estNetBillWithSolar: Double = 0.0,
    @SerialName("est_savings") val estSavings: Double = 0.0,
    @SerialName("variance_vs_actual") val varianceVsActual: Double = 0.0
)

@Serializable
data class CreateUtilityBillRequest(
    @SerialName("billing_period") val billingPeriod: String,
    @SerialName("start_date") val startDate: String,
    @SerialName("end_date") val endDate: String,
    @SerialName("grid_import_kwh") val gridImportKwh: Double,
    @SerialName("grid_export_kwh") val gridExportKwh: Double,
    @SerialName("fixed_charges") val fixedCharges: Double = 0.0,
    @SerialName("taxes_fees") val taxesFees: Double = 0.0,
    @SerialName("actual_bill_amount") val actualBillAmount: Double,
    @SerialName("import_rate") val importRate: Double = 0.0,
    @SerialName("export_rate") val exportRate: Double = 0.0,
    val notes: String = ""
)

@Serializable
data class UtilityBillsResponse(
    val success: Boolean = false,
    val id: Long = 0,
    val bills: List<UtilityBillRecord> = emptyList(),
    val error: String? = null
)

@Serializable
data class MobileSolarResponse(
    val success: Boolean = false,
    @SerialName("updated_at") val updatedAt: String = "",
    val plant: SolarPlantSummary = SolarPlantSummary(),
    val inverters: Map<String, InverterSnapshot> = emptyMap(),
    val history: List<SolarHistoryPoint> = emptyList(),
    @SerialName("hourly_24h") val hourly24h: List<SolarHourlyRow> = emptyList(),
    @SerialName("daily_7d") val daily7d: List<SolarDailyRow> = emptyList(),
    val settings: SolarSettings = SolarSettings(),
    val calculate: SolarCalculateResponse = SolarCalculateResponse(),
    val bills: List<UtilityBillRecord> = emptyList()
)
