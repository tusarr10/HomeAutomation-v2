package com.smarthome.app.data.model

import android.content.Context
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.nio.ByteBuffer
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

data class ModelAssetSpec(
    val id: String,
    val displayName: String,
    val assetPath: String,
    val defaultRemoteUrl: String? = null,
    val defaultElevationM: Float = 0.0f,
    val nominalSpanM: Float = 0.6f,
    val emissiveOnRgb: Triple<Float, Float, Float>? = null,
    val spinAxisYWhenOn: Boolean = false,
    val isLightEmitter: Boolean = false
)

/**
 * Reusable library of optimized PBR GLB models for furniture and smart-home appliances.
 * Supports remote GLB downloading + local disk caching, with instant bundled asset fallback.
 */
object RoomModelLibrary {
    private const val TAG = "RoomModelLibrary"

    private val downloadClient: OkHttpClient by lazy {
        OkHttpClient.Builder()
            .connectTimeout(6, TimeUnit.SECONDS)
            .readTimeout(12, TimeUnit.SECONDS)
            .build()
    }

    private val memoryCache = ConcurrentHashMap<String, ByteArray>()

    val catalog: Map<String, ModelAssetSpec> = listOf(
        // Appliance models
        ModelAssetSpec(
            id = "ceiling_fan",
            displayName = "Ceiling Fan",
            assetPath = "models/ceiling_fan.glb",
            defaultElevationM = 2.55f,
            nominalSpanM = 1.05f,
            emissiveOnRgb = Triple(0.18f, 0.72f, 0.96f),
            spinAxisYWhenOn = true
        ),
        ModelAssetSpec(
            id = "stand_fan",
            displayName = "Stand Fan",
            assetPath = "models/stand_fan.glb",
            defaultElevationM = 0.0f,
            nominalSpanM = 1.10f,
            emissiveOnRgb = Triple(0.18f, 0.72f, 0.96f)
        ),
        ModelAssetSpec(
            id = "ceiling_light",
            displayName = "Ceiling Light",
            assetPath = "models/ceiling_light.glb",
            defaultElevationM = 2.72f,
            nominalSpanM = 0.44f,
            emissiveOnRgb = Triple(1.0f, 0.88f, 0.62f),
            isLightEmitter = true
        ),
        ModelAssetSpec(
            id = "wall_bulb",
            displayName = "Wall Sconce Bulb",
            assetPath = "models/wall_bulb.glb",
            defaultElevationM = 2.05f,
            nominalSpanM = 0.30f,
            emissiveOnRgb = Triple(1.0f, 0.88f, 0.62f),
            isLightEmitter = true
        ),
        ModelAssetSpec(
            id = "tube_light",
            displayName = "Tube Light",
            assetPath = "models/tube_light.glb",
            defaultElevationM = 2.55f,
            nominalSpanM = 1.15f,
            emissiveOnRgb = Triple(0.98f, 0.95f, 0.86f),
            isLightEmitter = true
        ),
        ModelAssetSpec(
            id = "bed_lamp",
            displayName = "Table Lamp",
            assetPath = "models/bed_lamp.glb",
            defaultElevationM = 0.52f,
            nominalSpanM = 0.30f,
            emissiveOnRgb = Triple(1.0f, 0.82f, 0.48f),
            isLightEmitter = true
        ),
        ModelAssetSpec(
            id = "split_ac",
            displayName = "Split AC",
            assetPath = "models/split_ac.glb",
            defaultElevationM = 2.15f,
            nominalSpanM = 1.02f,
            emissiveOnRgb = Triple(0.15f, 0.75f, 0.98f)
        ),
        ModelAssetSpec(
            id = "smart_tv",
            displayName = "Smart TV",
            assetPath = "models/smart_tv.glb",
            defaultElevationM = 0.55f,
            nominalSpanM = 1.24f,
            emissiveOnRgb = Triple(0.28f, 0.58f, 0.98f)
        ),
        ModelAssetSpec(
            id = "wall_socket",
            displayName = "Smart Socket",
            assetPath = "models/wall_socket.glb",
            defaultElevationM = 0.65f,
            nominalSpanM = 0.22f,
            emissiveOnRgb = Triple(0.14f, 0.85f, 0.42f)
        ),
        // Furniture models
        ModelAssetSpec(id = "bed", displayName = "Bed", assetPath = "models/bed.glb", nominalSpanM = 2.02f),
        ModelAssetSpec(id = "wardrobe", displayName = "Wardrobe", assetPath = "models/wardrobe.glb", nominalSpanM = 2.02f),
        ModelAssetSpec(id = "sofa", displayName = "Sofa", assetPath = "models/sofa.glb", nominalSpanM = 2.10f),
        ModelAssetSpec(id = "table", displayName = "Coffee Table", assetPath = "models/coffee_table.glb", nominalSpanM = 1.12f),
        ModelAssetSpec(id = "coffee_table", displayName = "Coffee Table", assetPath = "models/coffee_table.glb", nominalSpanM = 1.12f),
        ModelAssetSpec(id = "tv_console", displayName = "TV Console", assetPath = "models/tv_console.glb", nominalSpanM = 1.44f),
        ModelAssetSpec(id = "desk", displayName = "Study Desk", assetPath = "models/desk.glb", nominalSpanM = 1.35f),
        ModelAssetSpec(id = "plant", displayName = "Indoor Plant", assetPath = "models/plant.glb", nominalSpanM = 0.90f),
        ModelAssetSpec(id = "ac_unit", displayName = "Split AC", assetPath = "models/split_ac.glb", defaultElevationM = 2.15f, nominalSpanM = 1.02f),
        // Architectural fixtures
        ModelAssetSpec(id = "window", displayName = "Bay Window", assetPath = "models/window.glb", nominalSpanM = 2.26f),
        ModelAssetSpec(id = "door", displayName = "Timber Door", assetPath = "models/door.glb", nominalSpanM = 1.98f)
    ).associateBy { it.id }

    fun resolveApplianceModel(relay: RelayModel, explicitModel: String? = null): ModelAssetSpec {
        val cleanExplicit = explicitModel?.trim()?.removeSuffix(".glb")?.lowercase().orEmpty()
        catalog[cleanExplicit]?.let { return it }

        val nameLower = relay.name.lowercase()
        val fullText = "$nameLower ${relay.function ?: ""} ${relay.icon ?: ""}".lowercase()
        val acWord = Regex("\\bac\\b|aircon|air\\s*cond")
        return when {
            fullText.contains("tube") || fullText.contains("batten") -> catalog.getValue("tube_light")
            fullText.contains("lamp") -> catalog.getValue("bed_lamp")
            fullText.contains("wall fan") || fullText.contains("stand fan") || fullText.contains("pedestal") -> catalog.getValue("stand_fan")
            fullText.contains("fan") || fullText.contains("exhaust") -> catalog.getValue("ceiling_fan")
            acWord.containsMatchIn(nameLower) || acWord.containsMatchIn(fullText) -> catalog.getValue("split_ac")
            fullText.contains("tv") || fullText.contains("projector") -> catalog.getValue("smart_tv")
            fullText.contains("socket") || fullText.contains("plug") || fullText.contains("outlet") -> catalog.getValue("wall_socket")
            fullText.contains("light") || fullText.contains("bulb") || fullText.contains("chandelier") || fullText.contains("led") -> catalog.getValue("ceiling_light")
            else -> catalog.getValue("wall_socket")
        }
    }

    /**
     * Resolves wall-mounted bulbs ("ceiling_light" near Back/Left walls) to dedicated flush
     * [wall_bulb.glb] sconce hardware so lights fit cleanly against the wall without clipping.
     */
    fun resolveRenderModel(
        relay: RelayModel,
        placement: AppliancePlacement3D,
        explicitModel: String? = null
    ): ModelAssetSpec {
        val base = resolveApplianceModel(relay, explicitModel)
        if (base.id == "ceiling_light") {
            val isNearWall = placement.x < 0.95f || placement.z < 0.95f
            if (isNearWall) {
                return catalog["wall_bulb"] ?: base
            }
        }
        return base
    }

    fun resolveFurnitureModel(type: String): ModelAssetSpec? {
        return catalog[type.trim().lowercase()]
    }

    /**
     * Loads a GLB binary asynchronously, checking memory cache -> remote URL disk cache -> bundled assets.
     * Returns null safely if no model can be found so UI can degrade gracefully.
     */
    suspend fun loadGlbBuffer(
        context: Context,
        spec: ModelAssetSpec,
        remoteUrlOverride: String? = null
    ): ByteBuffer? = withContext(Dispatchers.IO) {
        val cacheKey = remoteUrlOverride?.takeIf { it.isNotBlank() } ?: spec.assetPath
        memoryCache[cacheKey]?.let { return@withContext ByteBuffer.wrap(it) }

        val targetUrl = remoteUrlOverride?.takeIf { it.startsWith("http", ignoreCase = true) }
            ?: spec.defaultRemoteUrl?.takeIf { it.startsWith("http", ignoreCase = true) }

        if (targetUrl != null) {
            val cacheDir = File(context.cacheDir, "glb_models").apply { mkdirs() }
            val safeName = "${spec.id}_${targetUrl.hashCode().toUInt()}.glb"
            val diskFile = File(cacheDir, safeName)
            if (diskFile.exists() && diskFile.length() > 64L) {
                runCatching {
                    val bytes = diskFile.readBytes()
                    memoryCache[cacheKey] = bytes
                    return@withContext ByteBuffer.wrap(bytes)
                }
            }
            runCatching {
                val req = Request.Builder().url(targetUrl).build()
                downloadClient.newCall(req).execute().use { resp ->
                    if (resp.isSuccessful) {
                        val bytes = resp.body?.bytes()
                        if (bytes != null && bytes.size > 64) {
                            diskFile.writeBytes(bytes)
                            memoryCache[cacheKey] = bytes
                            return@withContext ByteBuffer.wrap(bytes)
                        }
                    }
                }
            }.onFailure { err ->
                Log.w(TAG, "Remote GLB fetch failed ($targetUrl), falling back to bundled asset: ${err.message}")
            }
        }

        runCatching {
            context.assets.open(spec.assetPath).use { stream ->
                val bytes = stream.readBytes()
                memoryCache[cacheKey] = bytes
                ByteBuffer.wrap(bytes)
            }
        }.onFailure { err ->
            Log.e(TAG, "Bundled GLB load failed (${spec.assetPath}): ${err.message}")
        }.getOrNull()
    }
}
