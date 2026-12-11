package com.smarthome.app.data.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin

enum class RelayCategory {
    FAN,
    LIGHT,
    SOCKET,
    MEDIA,
    SENSOR;

    companion object {
        fun classify(relay: RelayModel): RelayCategory {
            val fn = (relay.function ?: "").lowercase()
            val mode = (relay.pinMode ?: "").uppercase()
            if (mode == "SENSOR_INPUT" ||
                fn.contains("sensor") || fn.contains("voltage") || fn.contains("motion") || fn.contains("temp")
            ) {
                return SENSOR
            }
            val text = "${relay.name} ${relay.function ?: ""} ${relay.icon ?: ""}".lowercase()
            return when {
                text.contains("fan") || text.contains("exhaust") || text.contains("cooler") -> FAN
                text.contains("light") || text.contains("bulb") || text.contains("lamp") ||
                    text.contains("tube") || text.contains("led") || text.contains("chandelier") ||
                    text.contains("porch") || text.contains("night") -> LIGHT
                text.contains("tv") || text.contains("media") || text.contains("speaker") ||
                    text.contains("ac") || text.contains("aircon") || text.contains("projector") -> MEDIA
                text.contains("socket") || text.contains("plug") || text.contains("outlet") ||
                    text.contains("charger") || text.contains("geyser") || text.contains("heater") ||
                    text.contains("pump") -> SOCKET
                else -> SOCKET
            }
        }
    }
}

@Serializable
data class RoomDimensions(
    val width: Float = 5.0f,
    val depth: Float = 4.0f,
    val height: Float = 2.8f
)

@Serializable
data class AppliancePlacement3D(
    val nodeId: String,
    val channelId: Int,
    val x: Float,
    val y: Float,
    val z: Float,
    val scale: Float = 1.0f,
    val model: String? = null,
    val modelUrl: String? = null
) {
    val key: String get() = "${nodeId}:${channelId}"
}

@Serializable
data class RoomFurnitureItem(
    val id: String,
    val type: String, // "bed", "sofa", "wardrobe", "tv_console", "desk", "table", "ac_unit", "plant", "custom_box"
    val label: String,
    val x: Float,
    val y: Float = 0.0f,
    val z: Float,
    val widthM: Float = 1.2f,
    val depthM: Float = 0.8f,
    val heightM: Float = 0.75f,
    val rotationDeg: Float = 0f
)

@Serializable
data class RoomSceneAction(
    @SerialName("node_id") val nodeId: String,
    @SerialName("channel_id") val channelId: Int,
    @Serializable(with = FlexibleBooleanSerializer::class)
    val state: Boolean = false,
    @SerialName("delay_sec") val delaySec: Int = 0
)

@Serializable
data class RoomSceneModel(
    val id: String,
    val name: String,
    val icon: String = "sparkles",
    val builtin: Boolean = false,
    val actions: List<RoomSceneAction> = emptyList()
)

data class RoomLayoutState(
    val defaultView: String = "3d",
    val dimensions: RoomDimensions = RoomDimensions(),
    val appliances: Map<String, AppliancePlacement3D> = emptyMap(),
    val furniture: List<RoomFurnitureItem> = emptyList(),
    val scenes: List<RoomSceneModel> = emptyList()
)

@Serializable
data class SaveRoomLayoutResponse(
    val success: Boolean = false,
    val message: String? = null,
    @SerialName("layout_json") val layoutJson: String? = null,
    val error: String? = null
)

@Serializable
data class RelayAdvancedConfigRequest(
    val name: String,
    val room: String,
    val function: String = "Light",
    val icon: String = "bulb"
)

object RoomLayoutCodec {

    private val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
        coerceInputValues = true
    }

    fun defaultElevationY(relay: RelayModel): Float {
        return when (RelayCategory.classify(relay)) {
            RelayCategory.FAN, RelayCategory.LIGHT -> 2.4f
            RelayCategory.MEDIA -> 1.6f
            RelayCategory.SOCKET, RelayCategory.SENSOR -> 0.8f
        }
    }

    fun defaultAppliancePosition(
        relay: RelayModel,
        index: Int,
        total: Int,
        dims: RoomDimensions
    ): AppliancePlacement3D {
        val w = dims.width
        val d = dims.depth
        val h = dims.height
        val lower = "${relay.name} ${relay.function ?: ""} ${relay.icon ?: ""}".lowercase()
        val cat = RelayCategory.classify(relay)
        val (rawX, rawY, rawZ) = when {
            Regex("\\bac\\b|aircon|air\\s*cond").containsMatchIn(lower) ->
                Triple(w * 0.78f, (h * 0.78f).coerceAtLeast(2.05f), 0.22f)
            lower.contains("tube") || lower.contains("batten") ->
                Triple(w * 0.64f, (h * 0.80f).coerceAtLeast(2.15f), 0.20f)
            lower.contains("lamp") ->
                Triple(if (index % 2 == 0) w * 0.19f else w * 0.55f, 0.54f, d * 0.44f)
            cat == RelayCategory.MEDIA || lower.contains("tv") ->
                Triple(w - 0.36f, 0.62f, d * 0.50f)
            cat == RelayCategory.FAN ->
                Triple(w * (0.42f + (index % 2) * 0.22f), defaultElevationY(relay), d * 0.45f)
            cat == RelayCategory.LIGHT -> {
                when (index % 3) {
                    0 -> Triple(0.24f, (h * 0.76f).coerceAtLeast(2.05f), d * 0.28f)
                    1 -> Triple(w * 0.52f, h - 0.14f, d * 0.36f)
                    else -> Triple(w * 0.68f, 0.58f, d * 0.74f)
                }
            }
            else -> {
                // Wall sockets / switches staggered cleanly along back & left architectural walls
                if (index % 2 == 0) {
                    Triple(0.22f + w * 0.16f + (index / 2) * 0.65f, 0.72f, 0.18f)
                } else {
                    Triple(0.18f, 0.72f, 0.35f + (index / 2) * 0.72f)
                }
            }
        }
        return AppliancePlacement3D(
            nodeId = relay.resolvedNodeId,
            channelId = relay.resolvedChannelId,
            x = rawX.round2().coerceIn(0.16f, max(0.5f, w - 0.18f)),
            y = rawY.round2().coerceIn(0.15f, max(0.5f, h - 0.08f)),
            z = rawZ.round2().coerceIn(0.16f, max(0.5f, d - 0.18f)),
            scale = 1.0f
        )
    }

    fun stagePixelsToMetric(
        pxLeft: Float,
        pxTop: Float,
        dims: RoomDimensions,
        yMeters: Float = 1.5f
    ): Triple<Float, Float, Float> {
        val padX = 36f
        val padZ = 34f
        val spanX = 448f
        val spanZ = 348f
        val nx = ((pxLeft - padX) / spanX).coerceIn(0.06f, 0.94f)
        val nz = ((pxTop - padZ) / spanZ).coerceIn(0.06f, 0.94f)
        return Triple((nx * dims.width).round2(), yMeters.round2(), (nz * dims.depth).round2())
    }

    fun defaultFurnitureForRoom(roomName: String, dims: RoomDimensions): List<RoomFurnitureItem> {
        val lower = roomName.lowercase()
        val w = dims.width
        val d = dims.depth
        return when {
            lower.contains("bed") -> listOf(
                RoomFurnitureItem("f_bed", "bed", "Bed", x = (w * 0.36f).round2(), y = 0f, z = (d * 0.62f).round2(), widthM = 1.75f, depthM = 2.0f, heightM = 0.58f),
                RoomFurnitureItem("f_wardrobe", "wardrobe", "Wardrobe", x = (w * 0.12f).round2(), y = 0f, z = (d * 0.26f).round2(), widthM = 0.62f, depthM = 1.55f, heightM = 2.05f),
                RoomFurnitureItem("f_tv_con", "tv_console", "TV & Console", x = (w * 0.88f).round2(), y = 0f, z = (d * 0.54f).round2(), widthM = 0.45f, depthM = 1.45f, heightM = 0.55f),
                RoomFurnitureItem("f_ac", "ac_unit", "Split AC", x = (w * 0.72f).round2(), y = 2.05f, z = 0.18f, widthM = 1.05f, depthM = 0.28f, heightM = 0.34f),
                RoomFurnitureItem("f_plant", "plant", "Plant", x = (w * 0.12f).round2(), y = 0f, z = (d * 0.84f).round2(), widthM = 0.42f, depthM = 0.42f, heightM = 0.95f)
            )
            lower.contains("kitchen") -> listOf(
                RoomFurnitureItem("f_counter", "desk", "Kitchen Counter", x = (w * 0.48f).round2(), y = 0f, z = (d * 0.16f).round2(), widthM = 2.6f, depthM = 0.72f, heightM = 0.9f),
                RoomFurnitureItem("f_table", "table", "Dining Island", x = (w * 0.52f).round2(), y = 0f, z = (d * 0.58f).round2(), widthM = 1.5f, depthM = 0.95f, heightM = 0.78f)
            )
            else -> listOf(
                RoomFurnitureItem("f_sofa", "sofa", "Modular Sofa", x = (w * 0.48f).round2(), y = 0f, z = (d * 0.72f).round2(), widthM = 2.2f, depthM = 0.92f, heightM = 0.82f),
                RoomFurnitureItem("f_table", "table", "Coffee Table", x = (w * 0.48f).round2(), y = 0f, z = (d * 0.46f).round2(), widthM = 1.15f, depthM = 0.65f, heightM = 0.42f),
                RoomFurnitureItem("f_tv_con", "tv_console", "TV Console", x = (w * 0.88f).round2(), y = 0f, z = (d * 0.48f).round2(), widthM = 0.45f, depthM = 1.6f, heightM = 0.55f),
                RoomFurnitureItem("f_plant", "plant", "Plant", x = (w * 0.14f).round2(), y = 0f, z = (d * 0.22f).round2(), widthM = 0.45f, depthM = 0.45f, heightM = 1.0f)
            )
        }
    }

    fun buildDefaultScenes(roomRelays: List<RelayModel>): List<RoomSceneModel> {
        val actuators = roomRelays.filter { RelayCategory.classify(it) != RelayCategory.SENSOR }
        if (actuators.isEmpty()) return emptyList()
        return listOf(
            RoomSceneModel(
                id = "builtin_sleep",
                name = "Sleep Mode",
                icon = "moon",
                builtin = true,
                actions = actuators.map {
                    RoomSceneAction(it.resolvedNodeId, it.resolvedChannelId, state = RelayCategory.classify(it) == RelayCategory.FAN)
                }
            ),
            RoomSceneModel(
                id = "builtin_movie",
                name = "Movie / TV",
                icon = "tv",
                builtin = true,
                actions = actuators.map {
                    val cat = RelayCategory.classify(it)
                    RoomSceneAction(it.resolvedNodeId, it.resolvedChannelId, state = cat == RelayCategory.MEDIA || cat == RelayCategory.FAN)
                }
            ),
            RoomSceneModel(
                id = "builtin_leave",
                name = "Leave Room",
                icon = "door",
                builtin = true,
                actions = actuators.map {
                    RoomSceneAction(it.resolvedNodeId, it.resolvedChannelId, state = false)
                }
            )
        )
    }

    fun parse(
        layoutJson: String?,
        roomName: String,
        roomRelays: List<RelayModel>
    ): RoomLayoutState {
        val rootObj = runCatching {
            if (layoutJson.isNullOrBlank() || layoutJson == "null") null
            else json.parseToJsonElement(layoutJson).jsonObject
        }.getOrNull()

        val dimsObj = rootObj?.get("dimensions")?.let { it as? JsonObject }
        val dims = RoomDimensions(
            width = (dimsObj?.get("width")?.jsonPrimitive?.doubleOrNull?.toFloat() ?: 5.0f).coerceIn(2.0f, 15.0f),
            depth = (dimsObj?.get("depth")?.jsonPrimitive?.doubleOrNull?.toFloat() ?: 4.0f).coerceIn(2.0f, 15.0f),
            height = (dimsObj?.get("height")?.jsonPrimitive?.doubleOrNull?.toFloat() ?: 2.8f).coerceIn(2.0f, 6.0f)
        )

        val defaultView = rootObj?.get("view")?.let { (it as? JsonPrimitive)?.content }
            ?: rootObj?.get("defaultView")?.let { (it as? JsonPrimitive)?.content }
            ?: "3d"

        val parsedApps = mutableMapOf<String, AppliancePlacement3D>()
        val rawApps = rootObj?.get("appliances")

        fun parseAppObj(obj: JsonObject, fallbackNid: String, fallbackCh: Int, fallbackY: Float): AppliancePlacement3D? {
            val nid = obj["nodeId"]?.let { (it as? JsonPrimitive)?.content }?.ifBlank { fallbackNid } ?: fallbackNid
            val ch = obj["channelId"]?.jsonPrimitive?.intOrNull ?: fallbackCh
            val scale = (obj["scale"]?.jsonPrimitive?.doubleOrNull?.toFloat() ?: 1.0f).coerceIn(0.6f, 2.0f)

            val xNum = obj["x"]?.jsonPrimitive?.doubleOrNull?.toFloat()
            val zNum = obj["z"]?.jsonPrimitive?.doubleOrNull?.toFloat()
            val yNum = obj["y"]?.jsonPrimitive?.doubleOrNull?.toFloat()
            val modelId = obj["model"]?.let { (it as? JsonPrimitive)?.content }?.takeIf { it.isNotBlank() }
            val modelUrl = obj["modelUrl"]?.let { (it as? JsonPrimitive)?.content }?.takeIf { it.isNotBlank() }

            return if (xNum != null && zNum != null && xNum <= dims.width + 1f && zNum <= dims.depth + 1f) {
                AppliancePlacement3D(
                    nodeId = nid,
                    channelId = ch,
                    x = xNum.coerceIn(0.2f, dims.width - 0.2f),
                    y = (yNum ?: fallbackY).coerceIn(0.0f, dims.height),
                    z = zNum.coerceIn(0.2f, dims.depth - 0.2f),
                    scale = scale,
                    model = modelId,
                    modelUrl = modelUrl
                )
            } else {
                val pxX = obj["posX"]?.jsonPrimitive?.doubleOrNull?.toFloat() ?: xNum ?: return null
                val pxY = obj["posY"]?.jsonPrimitive?.doubleOrNull?.toFloat() ?: yNum ?: return null
                val (mx, my, mz) = stagePixelsToMetric(pxX, pxY, dims, fallbackY)
                AppliancePlacement3D(
                    nodeId = nid,
                    channelId = ch,
                    x = mx,
                    y = my,
                    z = mz,
                    scale = scale,
                    model = modelId,
                    modelUrl = modelUrl
                )
            }
        }

        roomRelays.forEachIndexed { idx, relay ->
            val nid = relay.resolvedNodeId
            val cid = relay.resolvedChannelId
            val key = "$nid:$cid"
            val fallback = defaultAppliancePosition(relay, idx, roomRelays.size, dims)

            val matchObj: JsonObject? = when (rawApps) {
                is JsonObject -> {
                    (rawApps[key] ?: rawApps["${nid}_relay_${cid}"] ?: rawApps["relay_${cid}"]) as? JsonObject
                }
                is JsonArray -> {
                    rawApps.firstOrNull { el ->
                        val o = el as? JsonObject ?: return@firstOrNull false
                        val aNid = o["nodeId"]?.let { (it as? JsonPrimitive)?.content }.orEmpty()
                        val aCid = o["channelId"]?.jsonPrimitive?.intOrNull ?: -1
                        aNid == nid && aCid == cid
                    } as? JsonObject
                }
                else -> null
            }

            val resolved = matchObj?.let { parseAppObj(it, nid, cid, fallback.y) } ?: run {
                if (relay.posX != null && relay.posY != null) {
                    val (mx, my, mz) = stagePixelsToMetric(relay.posX.toFloat(), relay.posY.toFloat(), dims, fallback.y)
                    fallback.copy(x = mx, y = my, z = mz)
                } else fallback
            }
            parsedApps[key] = resolved
        }

        val rawFurniture = rootObj?.get("furniture") as? JsonArray
        val furniture = if (rawFurniture != null) {
            rawFurniture.mapNotNull { el ->
                runCatching { json.decodeFromJsonElement(RoomFurnitureItem.serializer(), el) }.getOrNull()
            }
        } else {
            defaultFurnitureForRoom(roomName, dims)
        }

        val rawScenes = rootObj?.get("scenes") as? JsonArray
        val customScenes = rawScenes?.mapNotNull { el ->
            runCatching { json.decodeFromJsonElement(RoomSceneModel.serializer(), el) }.getOrNull()
        }.orEmpty()
        val mergedScenes = buildDefaultScenes(roomRelays).toMutableList()
        customScenes.forEach { sc ->
            val idx = mergedScenes.indexOfFirst { it.id == sc.id || it.name.equals(sc.name, ignoreCase = true) }
            if (idx >= 0) mergedScenes[idx] = sc else mergedScenes.add(sc)
        }

        return RoomLayoutState(
            defaultView = defaultView,
            dimensions = dims,
            appliances = parsedApps,
            furniture = furniture,
            scenes = mergedScenes
        )
    }

    fun encodePatch(state: RoomLayoutState): JsonObject = buildJsonObject {
        put("view", JsonPrimitive(state.defaultView))
        put("dimensions", buildJsonObject {
            put("width", JsonPrimitive(state.dimensions.width.round2()))
            put("depth", JsonPrimitive(state.dimensions.depth.round2()))
            put("height", JsonPrimitive(state.dimensions.height.round2()))
        })
        put("appliances", buildJsonObject {
            state.appliances.forEach { (key, app) ->
                put(key, buildJsonObject {
                    put("nodeId", JsonPrimitive(app.nodeId))
                    put("channelId", JsonPrimitive(app.channelId))
                    put("x", JsonPrimitive(app.x.round2()))
                    put("y", JsonPrimitive(app.y.round2()))
                    put("z", JsonPrimitive(app.z.round2()))
                    put("scale", JsonPrimitive(app.scale.round2()))
                    app.model?.let { put("model", JsonPrimitive(it)) }
                    app.modelUrl?.let { put("modelUrl", JsonPrimitive(it)) }
                })
            }
        })
        put("furniture", buildJsonArray {
            state.furniture.forEach { item ->
                add(buildJsonObject {
                    put("id", JsonPrimitive(item.id))
                    put("type", JsonPrimitive(item.type))
                    put("label", JsonPrimitive(item.label))
                    put("x", JsonPrimitive(item.x.round2()))
                    put("y", JsonPrimitive(item.y.round2()))
                    put("z", JsonPrimitive(item.z.round2()))
                    put("widthM", JsonPrimitive(item.widthM.round2()))
                    put("depthM", JsonPrimitive(item.depthM.round2()))
                    put("heightM", JsonPrimitive(item.heightM.round2()))
                    put("rotationDeg", JsonPrimitive(item.rotationDeg.round2()))
                })
            }
        })
        val customOrOverriddenScenes = state.scenes.filter { !it.builtin || it.actions.any { a -> a.delaySec > 0 } }
        if (customOrOverriddenScenes.isNotEmpty()) {
            put("scenes", json.parseToJsonElement(json.encodeToString(customOrOverriddenScenes)))
        }
    }

    private fun Float.round2(): Float = (this * 100f).roundToInt() / 100f
}

/**
 * True 3D isometric orthographic projection & inverse floor unprojection.
 * Uses right-handed metric room coordinates:
 *   x in [0..width], y in [0..height] (elevation up), z in [0..depth].
 */
object RoomStageProjection {

    data class ProjectedPoint(val sx: Float, val sy: Float, val depthOrder: Float)

    fun projectToScreen(
        x: Float,
        y: Float,
        z: Float,
        dims: RoomDimensions,
        yawDeg: Float,
        pitchDeg: Float,
        pxPerMeter: Float,
        originX: Float,
        originY: Float
    ): ProjectedPoint {
        val cx = x - dims.width / 2f
        val cz = z - dims.depth / 2f
        val cy = y

        val yawRad = Math.toRadians(yawDeg.toDouble())
        val pitchRad = Math.toRadians(pitchDeg.toDouble())

        val cosY = cos(yawRad).toFloat()
        val sinY = sin(yawRad).toFloat()
        val sinP = sin(pitchRad).toFloat()
        val cosP = cos(pitchRad).toFloat()

        // Rotate around vertical Y axis
        val rx = cx * cosY - cz * sinY
        val rz = cx * sinY + cz * cosY

        // Tilt camera downward by pitchDeg (90deg = top-down 2D, ~32deg = isometric 3D)
        val screenX = originX + rx * pxPerMeter
        val screenY = originY + (rz * sinP - cy * cosP) * pxPerMeter
        val depthOrder = rz
        return ProjectedPoint(screenX, screenY, depthOrder)
    }

    /**
     * Converts a 2D screen drag delta (dx, dy) into horizontal metric room deltas (dX, dZ)
     * along the floor plane for the current yawDeg, pitchDeg, and pxPerMeter.
     */
    fun unprojectFloorDelta(
        screenDx: Float,
        screenDy: Float,
        yawDeg: Float,
        pitchDeg: Float,
        pxPerMeter: Float
    ): Pair<Float, Float> {
        if (pxPerMeter <= 0.001f) return 0f to 0f
        val yawRad = Math.toRadians(yawDeg.toDouble())
        val pitchRad = Math.toRadians(pitchDeg.toDouble())

        val cosY = cos(yawRad).toFloat()
        val sinY = sin(yawRad).toFloat()
        val sinP = sin(pitchRad).toFloat().let { if (kotlin.math.abs(it) < 0.15f) 0.15f else it }

        val dRx = screenDx / pxPerMeter
        val dRz = screenDy / (pxPerMeter * sinP)

        // Inverse of [rx; rz] = [cosY -sinY; sinY cosY] * [cx; cz]
        val dX = dRx * cosY + dRz * sinY
        val dZ = -dRx * sinY + dRz * cosY
        return dX to dZ
    }

    /**
     * Pushes overlapping 2D blueprint markers/labels apart iteratively while keeping them
     * close to their true metric anchor coordinates.
     */
    fun resolveMarkerCollisions(
        anchors: List<Pair<Float, Float>>,
        minDistancePx: Float,
        boundsMinX: Float,
        boundsMaxX: Float,
        boundsMinY: Float,
        boundsMaxY: Float,
        iterations: Int = 14
    ): List<Pair<Float, Float>> {
        if (anchors.size <= 1) return anchors
        if (boundsMaxX <= boundsMinX || boundsMaxY <= boundsMinY) return anchors
        val safeMinX = minOf(boundsMinX, boundsMaxX)
        val safeMaxX = maxOf(boundsMinX, boundsMaxX)
        val safeMinY = minOf(boundsMinY, boundsMaxY)
        val safeMaxY = maxOf(boundsMinY, boundsMaxY)
        val xs = FloatArray(anchors.size) { anchors[it].first }
        val ys = FloatArray(anchors.size) { anchors[it].second }
        repeat(iterations) {
            for (i in anchors.indices) {
                for (j in i + 1 until anchors.size) {
                    var dx = xs[j] - xs[i]
                    var dy = ys[j] - ys[i]
                    val dist = kotlin.math.hypot(dx.toDouble(), dy.toDouble()).toFloat()
                    if (dist < minDistancePx) {
                        if (dist < 0.001f) {
                            val ang = (i * 1.7f + j * 2.3f)
                            dx = cos(ang.toDouble()).toFloat()
                            dy = sin(ang.toDouble()).toFloat()
                        } else {
                            dx /= dist
                            dy /= dist
                        }
                        val push = (minDistancePx - dist) * 0.52f
                        xs[i] = (xs[i] - dx * push).coerceIn(safeMinX, safeMaxX)
                        ys[i] = (ys[i] - dy * push).coerceIn(safeMinY, safeMaxY)
                        xs[j] = (xs[j] + dx * push).coerceIn(safeMinX, safeMaxX)
                        ys[j] = (ys[j] + dy * push).coerceIn(safeMinY, safeMaxY)
                    }
                }
            }
        }
        return List(anchors.size) { xs[it] to ys[it] }
    }

    /**
     * Resolves rectangular axis-aligned bounding box collisions for variable-width 3D HUD badges
     * (wide ON/selected pills + compact circular icon dots) within viewport bounds.
     */
    fun resolveBoxCollisions(
        items: List<Pair<Float, Float>>,
        halfSizes: List<Pair<Float, Float>>,
        stageWidthPx: Float,
        stageHeightPx: Float,
        padTopPx: Float,
        padBotPx: Float,
        padSidePx: Float = 8f,
        iterations: Int = 22
    ): List<Pair<Float, Float>> {
        if (items.size <= 1) return items
        if (stageWidthPx <= padSidePx * 2f + 10f || stageHeightPx <= padTopPx + padBotPx + 10f) return items
        val xs = FloatArray(items.size) { items[it].first }
        val ys = FloatArray(items.size) { items[it].second }
        val gap = 6f
        repeat(iterations) {
            for (i in items.indices) {
                val hwi = halfSizes[i].first
                val hhi = halfSizes[i].second
                for (j in i + 1 until items.size) {
                    val hwj = halfSizes[j].first
                    val hhj = halfSizes[j].second
                    val reqX = hwi + hwj + gap
                    val reqY = hhi + hhj + gap
                    var dx = xs[j] - xs[i]
                    var dy = ys[j] - ys[i]
                    if (kotlin.math.abs(dx) < reqX && kotlin.math.abs(dy) < reqY) {
                        val penX = reqX - kotlin.math.abs(dx)
                        val penY = reqY - kotlin.math.abs(dy)
                        if (penX < penY) {
                            val dir = if (dx >= 0f) 1f else -1f
                            val push = penX * 0.52f
                            xs[i] -= dir * push
                            xs[j] += dir * push
                        } else {
                            val dir = if (dy >= 0f) 1f else -1f
                            val push = penY * 0.52f
                            ys[i] -= dir * push
                            ys[j] += dir * push
                        }
                        if (kotlin.math.abs(dx) < 0.1f && kotlin.math.abs(dy) < 0.1f) {
                            xs[i] -= 10f
                            xs[j] += 10f
                        }
                    }
                }
                val minX = padSidePx + hwi
                val maxX = (stageWidthPx - padSidePx - hwi).coerceAtLeast(minX)
                val minY = padTopPx + hhi
                val maxY = (stageHeightPx - padBotPx - hhi).coerceAtLeast(minY)
                xs[i] = xs[i].coerceIn(minX, maxX)
                ys[i] = ys[i].coerceIn(minY, maxY)
            }
        }
        return List(items.size) { xs[it] to ys[it] }
    }
}
