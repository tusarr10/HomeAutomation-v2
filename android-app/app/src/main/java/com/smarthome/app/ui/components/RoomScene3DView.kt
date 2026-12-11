package com.smarthome.app.ui.components

import android.opengl.Matrix
import android.view.MotionEvent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CenterFocusStrong
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Fullscreen
import androidx.compose.material.icons.filled.PanTool
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.google.android.filament.IndirectLight
import com.google.android.filament.LightManager
import com.google.android.filament.Skybox
import com.smarthome.app.data.model.AppliancePlacement3D
import com.smarthome.app.data.model.ModelAssetSpec
import com.smarthome.app.data.model.RelayCategory
import com.smarthome.app.data.model.RelayModel
import com.smarthome.app.data.model.RoomDimensions
import com.smarthome.app.data.model.RoomLayoutCodec
import com.smarthome.app.data.model.RoomLayoutState
import com.smarthome.app.data.model.RoomModelLibrary
import com.smarthome.app.data.model.RoomStageProjection
import com.smarthome.app.ui.theme.BrandAmber
import com.smarthome.app.ui.theme.BrandBlueLight
import com.smarthome.app.ui.theme.BrandCyan
import com.smarthome.app.ui.theme.BrandGreen
import com.smarthome.app.ui.theme.BrandPurple
import com.smarthome.app.ui.theme.CardBorder
import com.smarthome.app.ui.theme.SwitchOffBg
import com.smarthome.app.ui.theme.SwitchOffThumb
import com.smarthome.app.ui.theme.TextMuted
import com.smarthome.app.ui.theme.TextPrimary
import com.smarthome.app.ui.theme.TextSecondary
import dev.romainguy.kotlin.math.Float3
import io.github.sceneview.Scene
import io.github.sceneview.environment.Environment
import io.github.sceneview.node.CubeNode
import io.github.sceneview.node.CylinderNode
import io.github.sceneview.node.LightNode
import io.github.sceneview.node.ModelNode
import io.github.sceneview.node.Node
import io.github.sceneview.rememberCameraManipulator
import io.github.sceneview.rememberCameraNode
import io.github.sceneview.rememberCollisionSystem
import io.github.sceneview.rememberEngine
import io.github.sceneview.rememberEnvironment
import io.github.sceneview.rememberMainLightNode
import io.github.sceneview.rememberMaterialLoader
import io.github.sceneview.rememberModelLoader
import io.github.sceneview.rememberNodes
import io.github.sceneview.rememberRenderer
import io.github.sceneview.rememberScene
import io.github.sceneview.rememberView
import java.util.Locale
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.math.sin

private data class ApplianceSceneHolder(
    val relayKey: String,
    val spec: ModelAssetSpec,
    val modelNode: ModelNode,
    val pointLight: LightNode?,
    val statusRing: CylinderNode,
    val stemNode: CylinderNode?,
    var animTimeSec: Float = 0f,
    var animSpeedMultiplier: Float = 0f,
    var spinAngleDeg: Float = 0f,
    var spinSpeedDegPerSec: Float = 0f,
    var oscPhaseRad: Float = 0f
)

private data class ArchitecturalPose(
    val worldPos: Float3,
    val rotationDeg: Float3,
    val isCeilingMounted: Boolean,
    val roomInwardNormal: Float3 = Float3(0f, 1f, 0f)
)

private data class ProjectedBadge(
    val relay: RelayModel,
    val anchorPos: Offset,
    val badgePos: Offset
)

/**
 * Hardware-accelerated Google Filament 3D Room Renderer using SceneView and PBR GLB assets.
 *
 * Room metric coordinates [0..width] × [0..height] × [0..depth] are mapped cleanly to Filament world
 * coordinates centered at (0, 0, 0) floor center:
 *   worldX = x - width / 2
 *   worldY = y
 *   worldZ = z - depth / 2
 */
@Composable
fun RoomScene3DView(
    layoutState: RoomLayoutState,
    relays: List<RelayModel>,
    boardIndexByNodeId: Map<String, Int>,
    isEditMode: Boolean,
    categoryFilter: RelayCategory?,
    selectedItem: StageSelection?,
    onSelectItem: (StageSelection?) -> Unit,
    onToggleRelay: (String, Int) -> Unit,
    onOpenFullscreen: (() -> Unit)? = null,
    showOverlaySelectedCard: Boolean = true,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val density = LocalDensity.current
    val dims = layoutState.dimensions

    var stageSize by remember { mutableStateOf(IntSize(1, 1)) }
    // 0 = Smart (ON/Selected pills + compact OFF icon dots), 1 = All named pills, 2 = Pure 3D
    var badgeMode by remember { mutableIntStateOf(0) }
    var projectedBadges by remember { mutableStateOf<List<ProjectedBadge>>(emptyList()) }
    var isLoadingModels by remember { mutableStateOf(true) }
    var loadErrorMessage by remember { mutableStateOf<String?>(null) }

    val visibleRelays = remember(relays, categoryFilter) {
        if (categoryFilter == null) relays
        else relays.filter { RelayCategory.classify(it) == categoryFilter }
    }
    val latestVisibleRelays by rememberUpdatedState(visibleRelays)
    val latestIsLoadingModels by rememberUpdatedState(isLoadingModels)
    val latestBadgeMode by rememberUpdatedState(badgeMode)
    val latestSelectedItem by rememberUpdatedState(selectedItem)
    val latestIsEditMode by rememberUpdatedState(isEditMode)
    val latestOnSelectItem by rememberUpdatedState(onSelectItem)
    val latestOnToggleRelay by rememberUpdatedState(onToggleRelay)
    val latestStageSize by rememberUpdatedState(stageSize)

    val roomCenterY = dims.height * 0.34f
    val cameraHomeDistance = max(dims.width, dims.depth) * 1.42f
    val homePos = Float3(cameraHomeDistance * 0.90f, dims.height * 1.48f, cameraHomeDistance * 0.98f)
    val targetPos = Float3(0f, roomCenterY, 0f)

    Box(
        modifier = modifier
            .fillMaxSize()
            .onSizeChanged { stageSize = it }
            .background(Color(0xFF0A101E))
    ) {
        val engine = rememberEngine()
        val modelLoader = rememberModelLoader(engine)
        val materialLoader = rememberMaterialLoader(engine)
        val view = rememberView(engine)
        val scene = rememberScene(engine)
        val renderer = rememberRenderer(engine)
        val collisionSystem = rememberCollisionSystem(view)

        val environment = rememberEnvironment(engine) {
            Environment(
                indirectLight = IndirectLight.Builder()
                    .irradiance(1, floatArrayOf(0.42f, 0.46f, 0.62f))
                    .intensity(15_500f)
                    .build(engine),
                skybox = Skybox.Builder()
                    .color(0.0045f, 0.0085f, 0.024f, 1.0f)
                    .build(engine)
            )
        }

        val mainLightNode = rememberMainLightNode(engine) {
            intensity = 34_000.0f
            position = Float3(dims.width * 0.5f, dims.height + 3.2f, dims.depth * 0.65f)
            rotation = Float3(-52f, -38f, 0f)
            isShadowCaster = true
        }

        val cameraNode = rememberCameraNode(engine) {
            position = homePos
            lookAt(eye = homePos, center = targetPos, up = Float3(0f, 1f, 0f))
        }

        val cameraManipulator = rememberCameraManipulator(
            orbitHomePosition = homePos,
            targetPosition = targetPos
        )

            val childNodes = rememberNodes { }
            val applianceHolders = remember { mutableStateMapOf<String, ApplianceSceneHolder>() }
            val furnitureHolders = remember { mutableStateMapOf<String, ModelNode>() }
            var selectionRingNode by remember { mutableStateOf<CylinderNode?>(null) }

            // Structural signature ensures GLB assets load once and never reload on ON/OFF state changes
            val structuralSignature = remember(
                dims.width,
                dims.depth,
                dims.height,
                layoutState.furniture.map { "${it.id}:${it.type}" },
                visibleRelays.map {
                    val key = "${it.resolvedNodeId}:${it.resolvedChannelId}"
                    val p = layoutState.appliances[key]
                    val nearWall = (p?.x ?: 2f) < 0.95f || (p?.z ?: 2f) < 0.95f
                    "$key:${it.icon}:${it.function}:${p?.model}:${p?.modelUrl}:$nearWall"
                }
            ) {
                "${dims.width}x${dims.depth}x${dims.height}|" +
                    layoutState.furniture.joinToString(",") { "${it.id}:${it.type}" } + "|" +
                    visibleRelays.joinToString(",") { r ->
                        val k = "${r.resolvedNodeId}:${r.resolvedChannelId}"
                        val p = layoutState.appliances[k]
                        val nearWall = (p?.x ?: 2f) < 0.95f || (p?.z ?: 2f) < 0.95f
                        "$k:${r.icon}:${p?.model}:$nearWall"
                    }
            }

            // Async model loading + architectural shell construction
            LaunchedEffect(structuralSignature) {
                isLoadingModels = true
                loadErrorMessage = null
                try {
                    childNodes.clear()
                    applianceHolders.clear()
                    furnitureHolders.clear()

                    // 1. Build Metric Architectural Room Shell + GLB Window & Timber Door
                    buildArchitecturalRoomNodes(engine, materialLoader, dims).forEach { node ->
                        childNodes.add(node)
                    }

                    // Load realistic bay window with curtains & glass mullions + cool evening window fill light
                    if (dims.width >= 2.5f) {
                        RoomModelLibrary.catalog["window"]?.let { winSpec ->
                            RoomModelLibrary.loadGlbBuffer(context, winSpec)?.let { buf ->
                                modelLoader.createModelInstance(buf)?.let { inst ->
                                    val wNode = ModelNode(
                                        modelInstance = inst,
                                        autoAnimate = false,
                                        scaleToUnits = (dims.width * 0.44f).coerceIn(1.55f, 2.45f)
                                    ).apply {
                                        position = Float3(-dims.width * 0.11f, dims.height * 0.56f, -dims.depth * 0.5f + 0.045f)
                                    }
                                    childNodes.add(wNode)
                                    childNodes.add(
                                        LightNode(
                                            engine = engine,
                                            type = LightManager.Type.POINT,
                                            apply = {
                                                color(0.35f, 0.62f, 1.0f)
                                                intensity(14_000f)
                                                falloff(4.8f)
                                            }
                                        ).apply {
                                            position = Float3(-dims.width * 0.11f, dims.height * 0.56f, -dims.depth * 0.5f + 0.45f)
                                        }
                                    )
                                }
                            }
                        }
                    }

                    // Load paneled walnut entry door on right-rear entrance so bed, sofa & TV stay completely clear
                    if (dims.width >= 2.8f) {
                        RoomModelLibrary.catalog["door"]?.let { doorSpec ->
                            RoomModelLibrary.loadGlbBuffer(context, doorSpec)?.let { buf ->
                                modelLoader.createModelInstance(buf)?.let { inst ->
                                    val dNode = ModelNode(
                                        modelInstance = inst,
                                        autoAnimate = false,
                                        scaleToUnits = (dims.height * 0.72f).coerceIn(1.75f, 2.15f)
                                    ).apply {
                                        isShadowCaster = true
                                        position = Float3(dims.width * 0.49f, 0f, -dims.depth * 0.30f)
                                        rotation = Float3(0f, -90f, 0f)
                                    }
                                    childNodes.add(dNode)
                                }
                            }
                        }
                    }

                    // Create clean selection halo ring (shown only when an item is selected)
                    val selMat = materialLoader.createColorInstance(
                        color = android.graphics.Color.rgb(99, 102, 241),
                        metallic = 0.05f,
                        roughness = 0.25f
                    )
                    val sRing = CylinderNode(
                        engine = engine,
                        radius = 0.30f,
                        height = 0.022f,
                        materialInstance = selMat
                    ).apply {
                        isVisible = false
                    }
                    selectionRingNode = sRing
                    childNodes.add(sRing)

                    // 2. Load & place Furniture GLBs asynchronously
                    layoutState.furniture.forEach { item ->
                        val spec = RoomModelLibrary.resolveFurnitureModel(item.type)
                        val buffer = spec?.let { RoomModelLibrary.loadGlbBuffer(context, it) }
                        val instance = buffer?.let { modelLoader.createModelInstance(it) }
                        if (instance != null) {
                            val resolvedSpec = spec!!
                            val span = max(item.widthM, max(item.depthM, item.heightM))
                            val mNode = ModelNode(
                                modelInstance = instance,
                                autoAnimate = false,
                                scaleToUnits = span
                            ).apply {
                                name = "furn:${item.id}"
                                isEditable = false
                                isShadowCaster = true
                                isShadowReceiver = true
                                position = metricToWorld(item.x, item.y, item.z, dims, resolvedSpec.defaultElevationM, groundAligned = true, modelHalfH = 0f)
                                rotation = Float3(0f, item.rotationDeg, 0f)
                            }
                            furnitureHolders[item.id] = mNode
                            childNodes.add(mNode)
                        } else {
                            // Graceful fallback mesh if model missing
                            val boxMat = materialLoader.createColorInstance(
                                color = android.graphics.Color.rgb(52, 65, 85),
                                metallic = 0.05f,
                                roughness = 0.7f
                            )
                            val fallbackBox = CubeNode(
                                engine = engine,
                                size = Float3(item.widthM, item.heightM, item.depthM),
                                center = Float3(0f, item.heightM * 0.5f, 0f),
                                materialInstance = boxMat
                            ).apply {
                                name = "furn:${item.id}"
                                position = Float3(item.x - dims.width * 0.5f, item.y, item.z - dims.depth * 0.5f)
                                rotation = Float3(0f, item.rotationDeg, 0f)
                            }
                            childNodes.add(fallbackBox)
                        }
                    }

                    // 3. Load & place Smart Appliance GLBs + Point Light emitters
                    visibleRelays.forEachIndexed { idx, relay ->
                        val key = "${relay.resolvedNodeId}:${relay.resolvedChannelId}"
                        val placement = layoutState.appliances[key]
                            ?: RoomLayoutCodec.defaultAppliancePosition(relay, idx, visibleRelays.size, dims)
                        val spec = RoomModelLibrary.resolveRenderModel(relay, placement, placement.model)
                        val buffer = RoomModelLibrary.loadGlbBuffer(context, spec, placement.modelUrl)
                        val instance = buffer?.let { modelLoader.createModelInstance(it) }

                        if (instance != null) {
                            val targetSize = spec.nominalSpanM * placement.scale.coerceIn(0.6f, 2.0f)
                            val pose = resolveArchitecturalPose(spec, placement, dims)
                            val worldPos = pose.worldPos
                            val aNode = ModelNode(
                                modelInstance = instance,
                                autoAnimate = false,
                                scaleToUnits = targetSize
                            ).apply {
                                name = "app:$key"
                                isTouchable = true
                                isShadowCaster = true
                                position = worldPos
                                rotation = pose.rotationDeg
                            }
                            applyApplianceEmissive(aNode, spec, relay.state)

                            var ptLight: LightNode? = null
                            if (spec.isLightEmitter) {
                                val lightPos = if (pose.isCeilingMounted) {
                                    Float3(worldPos.x, (worldPos.y - 0.18f).coerceAtLeast(0.2f), worldPos.z)
                                } else {
                                    Float3(
                                        worldPos.x + pose.roomInwardNormal.x * 0.18f,
                                        (worldPos.y + 0.08f).coerceIn(0.2f, dims.height - 0.12f),
                                        worldPos.z + pose.roomInwardNormal.z * 0.18f
                                    )
                                }
                                ptLight = LightNode(
                                    engine = engine,
                                    type = LightManager.Type.POINT,
                                    apply = {
                                        color(1.0f, 0.88f, 0.68f)
                                        intensity(if (relay.state) 26_000f else 0f)
                                        falloff(6.0f)
                                    }
                                ).apply {
                                    position = lightPos
                                }
                                childNodes.add(ptLight)
                            }

                            val statusRingMat = materialLoader.createColorInstance(
                                color = if (relay.state) android.graphics.Color.rgb(34, 197, 94) else android.graphics.Color.rgb(100, 116, 139),
                                metallic = 0.15f,
                                roughness = 0.35f
                            )
                            val ringPos = Float3(
                                worldPos.x + pose.roomInwardNormal.x * 0.08f,
                                (worldPos.y + 0.20f).coerceIn(0.12f, dims.height - 0.05f),
                                worldPos.z + pose.roomInwardNormal.z * 0.08f
                            )
                            val statusRing = CylinderNode(
                                engine = engine,
                                radius = 0.055f,
                                height = 0.015f,
                                materialInstance = statusRingMat
                            ).apply {
                                position = ringPos
                            }
                            childNodes.add(statusRing)

                            var stemNode: CylinderNode? = null
                            if (pose.isCeilingMounted && spec.id == "ceiling_light") {
                                val stemH = (dims.height - worldPos.y).coerceIn(0.08f, 0.90f)
                                val stemMat = materialLoader.createColorInstance(
                                    color = android.graphics.Color.rgb(148, 163, 184),
                                    metallic = 0.7f,
                                    roughness = 0.35f
                                )
                                stemNode = CylinderNode(
                                    engine = engine,
                                    radius = 0.012f,
                                    height = stemH,
                                    materialInstance = stemMat
                                ).apply {
                                    position = Float3(worldPos.x, worldPos.y + stemH * 0.5f, worldPos.z)
                                }
                                childNodes.add(stemNode)
                            }

                            applianceHolders[key] = ApplianceSceneHolder(key, spec, aNode, ptLight, statusRing, stemNode)
                            childNodes.add(aNode)
                        }
                    }
                } catch (t: Throwable) {
                    loadErrorMessage = t.message ?: "3D renderer error"
                } finally {
                    isLoadingModels = false
                }
            }

            // Fast reactive update of positions, scale, rotations, ON/OFF emission/lights, and selection halo
            LaunchedEffect(visibleRelays, layoutState.appliances, layoutState.furniture, selectedItem, isEditMode, isLoadingModels) {
                if (isLoadingModels) return@LaunchedEffect

                layoutState.furniture.forEach { item ->
                    furnitureHolders[item.id]?.let { node ->
                        val span = max(item.widthM, max(item.depthM, item.heightM))
                        node.position = Float3(item.x - dims.width * 0.5f, item.y, item.z - dims.depth * 0.5f)
                        node.rotation = Float3(0f, item.rotationDeg, 0f)
                        node.scale = Float3(span / max(node.extents.x, max(node.extents.y, node.extents.z)).coerceAtLeast(0.1f))
                    }
                }

                visibleRelays.forEach { relay ->
                    val key = "${relay.resolvedNodeId}:${relay.resolvedChannelId}"
                    val holder = applianceHolders[key] ?: return@forEach
                    val placement = layoutState.appliances[key] ?: return@forEach

                    val pose = resolveArchitecturalPose(holder.spec, placement, dims)
                    val wx = pose.worldPos.x
                    val wy = pose.worldPos.y
                    val wz = pose.worldPos.z
                    holder.modelNode.position = pose.worldPos
                    if (!holder.spec.spinAxisYWhenOn && holder.spec.id != "stand_fan") {
                        holder.modelNode.rotation = pose.rotationDeg
                    }
                    holder.pointLight?.position = if (pose.isCeilingMounted) {
                        Float3(wx, (wy - 0.18f).coerceAtLeast(0.2f), wz)
                    } else {
                        Float3(
                            wx + pose.roomInwardNormal.x * 0.18f,
                            (wy + 0.08f).coerceIn(0.2f, dims.height - 0.12f),
                            wz + pose.roomInwardNormal.z * 0.18f
                        )
                    }
                    holder.pointLight?.intensity = if (relay.state) 26_000f else 0f
                    holder.statusRing.position = Float3(
                        wx + pose.roomInwardNormal.x * 0.08f,
                        (wy + 0.20f).coerceIn(0.12f, dims.height - 0.05f),
                        wz + pose.roomInwardNormal.z * 0.08f
                    )
                    holder.stemNode?.let { stem ->
                        val stemH = (dims.height - wy).coerceIn(0.08f, 0.90f)
                        stem.isVisible = pose.isCeilingMounted
                        stem.position = Float3(wx, wy + stemH * 0.5f, wz)
                    }
                    val ringMat = holder.statusRing.materialInstance
                    val rgb = if (relay.state) floatArrayOf(0.13f, 0.77f, 0.37f, 1.0f) else floatArrayOf(0.39f, 0.45f, 0.55f, 1.0f)
                    when {
                        ringMat.material.hasParameter("color") ->
                            ringMat.setParameter("color", rgb[0], rgb[1], rgb[2], rgb[3])
                        ringMat.material.hasParameter("baseColorFactor") ->
                            ringMat.setParameter("baseColorFactor", rgb[0], rgb[1], rgb[2], rgb[3])
                    }

                    // Update PBR emissive factor & base tint cleanly for Emission / Screen materials
                    applyApplianceEmissive(holder.modelNode, holder.spec, relay.state)
                }

                // Update 3D selection beacon ring position cleanly
                val ring = selectionRingNode
                if (ring != null) {
                    when (selectedItem) {
                        is StageSelection.Appliance -> {
                            val holder = applianceHolders[selectedItem.key]
                            if (holder != null) {
                                val p = holder.modelNode.position
                                ring.position = Float3(p.x, p.y.coerceAtLeast(0.03f), p.z)
                                ring.scale = Float3(0.95f)
                                ring.isVisible = true
                            } else {
                                ring.isVisible = false
                            }
                        }
                        is StageSelection.Furniture -> {
                            val fNode = if (isEditMode) furnitureHolders[selectedItem.id] else null
                            if (fNode != null) {
                                val p = fNode.position
                                ring.position = Float3(p.x, 0.03f, p.z)
                                ring.scale = Float3(1.85f, 1.0f, 1.85f)
                                ring.isVisible = true
                            } else {
                                ring.isVisible = false
                            }
                        }
                        null -> ring.isVisible = false
                    }
                }
            }

            var tapStartX = 0f
            var tapStartY = 0f
            val animLastNsRef = remember { LongArray(1) }
            val animElapsedSecRef = remember { FloatArray(1) }
            val viewMatF = remember { FloatArray(16) }
            val projMatD = remember { DoubleArray(16) }
            val projMatF = remember { FloatArray(16) }
            val vpMatF = remember { FloatArray(16) }
            val worldPt = remember { FloatArray(4) }
            val clipPt = remember { FloatArray(4) }
            var lastProjectedCoords by remember { mutableStateOf<List<Pair<String, Pair<Float, Float>>>>(emptyList()) }

            Scene(
                modifier = Modifier.fillMaxSize(),
                engine = engine,
                view = view,
                renderer = renderer,
                scene = scene,
                modelLoader = modelLoader,
                materialLoader = materialLoader,
                collisionSystem = collisionSystem,
                environment = environment,
                mainLightNode = mainLightNode,
                cameraNode = cameraNode,
                cameraManipulator = cameraManipulator,
                childNodes = childNodes,
                onFrame = { frameTimeNs ->
                    if (!latestIsLoadingModels) {
                        val prevNs = animLastNsRef[0]
                        if (prevNs != 0L) {
                            val dtSec = ((frameTimeNs - prevNs) / 1_000_000_000.0f).coerceIn(0f, 0.05f)
                            animElapsedSecRef[0] += dtSec
                            latestVisibleRelays.forEach { relay ->
                                val key = "${relay.resolvedNodeId}:${relay.resolvedChannelId}"
                                val holder = applianceHolders[key] ?: return@forEach
                                val hasEmbeddedClip = holder.modelNode.animationCount > 0
                                if ((holder.spec.spinAxisYWhenOn || holder.spec.id == "stand_fan") && hasEmbeddedClip) {
                                    val targetMult = when {
                                        !relay.state -> 0f
                                        holder.spec.spinAxisYWhenOn -> 0.85f
                                        else -> 1.0f
                                    }
                                    val rate = if (relay.state) 2.2f else 0.9f
                                    val diff = targetMult - holder.animSpeedMultiplier
                                    val step = (rate * dtSec).coerceAtMost(kotlin.math.abs(diff))
                                    holder.animSpeedMultiplier += if (diff >= 0f) step else -step
                                    if (holder.animSpeedMultiplier > 0.005f) {
                                        val dur = holder.modelNode.animator.getAnimationDuration(0).takeIf { it > 0.01f } ?: 1.0f
                                        holder.animTimeSec = (holder.animTimeSec + holder.animSpeedMultiplier * dtSec) % dur
                                        holder.modelNode.animator.applyAnimation(0, holder.animTimeSec)
                                        holder.modelNode.animator.updateBoneMatrices()
                                    }
                                } else if (holder.spec.spinAxisYWhenOn) {
                                    val targetSpeed = if (relay.state) 414f else 0f
                                    val accel = if (relay.state) 520f else 260f
                                    val diff = targetSpeed - holder.spinSpeedDegPerSec
                                    val step = (accel * dtSec).coerceAtMost(kotlin.math.abs(diff))
                                    holder.spinSpeedDegPerSec += if (diff >= 0f) step else -step
                                    if (holder.spinSpeedDegPerSec > 0.5f) {
                                        holder.spinAngleDeg = (holder.spinAngleDeg + holder.spinSpeedDegPerSec * dtSec) % 360f
                                        holder.modelNode.rotation = Float3(0f, holder.spinAngleDeg, 0f)
                                    }
                                } else if (holder.spec.id == "stand_fan" && relay.state) {
                                    holder.oscPhaseRad = (holder.oscPhaseRad + dtSec * 1.6f) % (Math.PI.toFloat() * 2f)
                                    holder.modelNode.rotation = Float3(0f, sin(holder.oscPhaseRad) * 28f, 0f)
                                }
                                if (relay.state && holder.pointLight != null) {
                                    holder.pointLight.intensity = 46_000f * (1f + 0.06f * sin(animElapsedSecRef[0] * 2.4f))
                                }
                            }
                        }
                        animLastNsRef[0] = frameTimeNs
                    } else {
                        animLastNsRef[0] = 0L
                    }
                    // Project 3D appliance positions to 2D floating status badges
                    val sz = latestStageSize
                    val relList = latestVisibleRelays
                    val bMode = latestBadgeMode
                    val curSelKey = (latestSelectedItem as? StageSelection.Appliance)?.key
                    if (bMode != 2 && sz.width > 10 && sz.height > 10 && applianceHolders.isNotEmpty()) {
                        cameraNode.camera.getViewMatrix(viewMatF)
                        cameraNode.camera.getProjectionMatrix(projMatD)
                        for (k in 0 until 16) projMatF[k] = projMatD[k].toFloat()
                        Matrix.multiplyMM(vpMatF, 0, projMatF, 0, viewMatF, 0)

                        val rawEntries = mutableListOf<Pair<RelayModel, Pair<Float, Float>>>()
                        val initialCenters = mutableListOf<Pair<Float, Float>>()
                        val boxHalfSizes = mutableListOf<Pair<Float, Float>>()
                        val pillHalfW = with(density) { 46.dp.toPx() }
                        val pillHalfH = with(density) { 12.dp.toPx() }
                        val dotHalf = with(density) { 12.dp.toPx() }
                        val liftPx = with(density) { 18.dp.toPx() }

                        relList.forEach { relay ->
                            val key = "${relay.resolvedNodeId}:${relay.resolvedChannelId}"
                            val holder = applianceHolders[key] ?: return@forEach
                            val p = holder.modelNode.position
                            worldPt[0] = p.x
                            worldPt[1] = p.y + 0.14f
                            worldPt[2] = p.z
                            worldPt[3] = 1f
                            Matrix.multiplyMV(clipPt, 0, vpMatF, 0, worldPt, 0)
                            if (clipPt[3] > 0.1f) {
                                val sx = ((clipPt[0] / clipPt[3]) + 1f) * 0.5f * sz.width
                                val sy = (1f - (clipPt[1] / clipPt[3])) * 0.5f * sz.height
                                rawEntries.add(relay to (sx to sy))
                                initialCenters.add(sx to (sy - liftPx))
                                val isWide = bMode == 1 || relay.state || curSelKey == key
                                boxHalfSizes.add(if (isWide) (pillHalfW to pillHalfH) else (dotHalf to dotHalf))
                            }
                        }
                        if (rawEntries.isNotEmpty()) {
                            val padTop = with(density) { 42.dp.toPx() }
                            val padBot = with(density) { 14.dp.toPx() }
                            val resolved = RoomStageProjection.resolveBoxCollisions(
                                items = initialCenters,
                                halfSizes = boxHalfSizes,
                                stageWidthPx = sz.width.toFloat(),
                                stageHeightPx = sz.height.toFloat(),
                                padTopPx = padTop,
                                padBotPx = padBot,
                                padSidePx = with(density) { 10.dp.toPx() },
                                iterations = 26
                            )
                            val stateSig = rawEntries.mapIndexed { i, e ->
                                val k = "${e.first.resolvedNodeId}:${e.first.resolvedChannelId}"
                                Triple(k, e.first.state, resolved[i])
                            }
                            val changed = lastProjectedCoords.size != stateSig.size ||
                                stateSig.indices.any { i ->
                                    val prev = lastProjectedCoords[i].second
                                    hypot(prev.first - stateSig[i].third.first, prev.second - stateSig[i].third.second) > 1.5f
                                } ||
                                stateSig.indices.any { i -> lastProjectedCoords[i].first != "${stateSig[i].first}:${stateSig[i].second}:$bMode:$curSelKey" }
                            if (changed) {
                                lastProjectedCoords = stateSig.map { "${it.first}:${it.second}:$bMode:$curSelKey" to it.third }
                                projectedBadges = rawEntries.mapIndexed { idx, (rel, anc) ->
                                    ProjectedBadge(
                                        relay = rel,
                                        anchorPos = Offset(anc.first, anc.second),
                                        badgePos = Offset(resolved[idx].first, resolved[idx].second)
                                    )
                                }
                            }
                        }
                    } else if (projectedBadges.isNotEmpty()) {
                        lastProjectedCoords = emptyList()
                        projectedBadges = emptyList()
                    }
                },
                onTouchEvent = { event, hitResult ->
                    when (event.actionMasked) {
                        MotionEvent.ACTION_DOWN -> {
                            tapStartX = event.x
                            tapStartY = event.y
                        }
                        MotionEvent.ACTION_UP -> {
                            val dist = hypot(event.x - tapStartX, event.y - tapStartY)
                            if (dist < 22f) {
                                val hitNode = hitResult?.node ?: collisionSystem.hitTest(event.x, event.y).firstOrNull()?.node
                                val resolvedName = findTaggedNodeName(hitNode)
                                if (resolvedName != null) {
                                    when {
                                        resolvedName.startsWith("app:") -> {
                                            val appKey = resolvedName.removePrefix("app:")
                                            val curSel = latestSelectedItem
                                            if (curSel is StageSelection.Appliance && curSel.key == appKey && !latestIsEditMode) {
                                                val parts = appKey.split(":")
                                                val ch = parts.lastOrNull()?.toIntOrNull()
                                                val nid = appKey.substringBeforeLast(":")
                                                if (ch != null) latestOnToggleRelay(nid, ch)
                                            } else {
                                                latestOnSelectItem(StageSelection.Appliance(appKey))
                                            }
                                            return@Scene true
                                        }
                                        resolvedName.startsWith("furn:") && latestIsEditMode -> {
                                            val fId = resolvedName.removePrefix("furn:")
                                            latestOnSelectItem(StageSelection.Furniture(fId))
                                            return@Scene true
                                        }
                                    }
                                }
                            }
                        }
                    }
                    false
                }
            )

        // Floating Non-Overlapping Appliance Callout Badges projected directly onto the 3D scene
        if (badgeMode != 2 && projectedBadges.isNotEmpty() && !isLoadingModels) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                val dash = PathEffect.dashPathEffect(floatArrayOf(5f, 5f))
                projectedBadges.forEach { b ->
                    val isSel = selectedItem is StageSelection.Appliance && selectedItem.key == "${b.relay.resolvedNodeId}:${b.relay.resolvedChannelId}"
                    val lineCol = when {
                        isSel -> BrandPurple.copy(alpha = 0.85f)
                        b.relay.state -> Color(0xAA22C55E)
                        else -> Color(0x5594A3B8)
                    }
                    drawLine(
                        color = lineCol,
                        start = b.anchorPos,
                        end = b.badgePos,
                        strokeWidth = if (b.relay.state || isSel) 2.0f else 1.3f,
                        pathEffect = dash
                    )
                    drawCircle(
                        color = if (b.relay.state) BrandGreen else Color(0xFF94A3B8),
                        radius = if (b.relay.state) 4.5f else 3.2f,
                        center = b.anchorPos
                    )
                }
            }

            val pillHalfW = with(density) { 46.dp.toPx() }
            val pillHalfH = with(density) { 12.dp.toPx() }
            val dotHalf = with(density) { 12.dp.toPx() }

            projectedBadges.forEach { badge ->
                val relay = badge.relay
                val appKey = "${relay.resolvedNodeId}:${relay.resolvedChannelId}"
                val cat = RelayCategory.classify(relay)
                val isSel = selectedItem is StageSelection.Appliance && selectedItem.key == appKey
                val isExpanded = badgeMode == 1 || relay.state || isSel
                val activeColor = when {
                    !relay.state -> Color(0xFF94A3B8)
                    cat == RelayCategory.LIGHT -> BrandAmber
                    cat == RelayCategory.FAN -> BrandCyan
                    cat == RelayCategory.MEDIA -> BrandBlueLight
                    else -> BrandGreen
                }
                val bgTint = if (relay.state) Color(0xEB0D251C) else Color(0xD40B1324)
                val borderCol = when {
                    isSel -> BrandPurple
                    relay.state -> activeColor.copy(alpha = 0.90f)
                    else -> Color(0x70475569)
                }

                if (isExpanded) {
                    val shortLabel = if (relay.name.length > 10) relay.name.take(9) + "…" else relay.name
                    Row(
                        modifier = Modifier
                            .offset {
                                IntOffset(
                                    (badge.badgePos.x - pillHalfW).roundToInt(),
                                    (badge.badgePos.y - pillHalfH).roundToInt()
                                )
                            }
                            .clip(RoundedCornerShape(10.dp))
                            .background(bgTint)
                            .border(if (isSel) 1.7.dp else 1.dp, borderCol, RoundedCornerShape(10.dp))
                            .clickable {
                                if (isSel && !isEditMode) {
                                    onToggleRelay(relay.resolvedNodeId, relay.resolvedChannelId)
                                } else {
                                    onSelectItem(StageSelection.Appliance(appKey))
                                }
                            }
                            .padding(horizontal = 6.dp, vertical = 3.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(
                            imageVector = categoryVectorIcon(cat, relay),
                            contentDescription = relay.name,
                            tint = if (relay.state) activeColor else TextSecondary,
                            modifier = Modifier.size(12.dp)
                        )
                        Text(
                            text = shortLabel,
                            color = TextPrimary,
                            fontSize = 9.sp,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 1
                        )
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(4.dp))
                                .background(if (relay.state) BrandGreen.copy(alpha = 0.25f) else Color(0x3364748B))
                                .padding(horizontal = 3.dp, vertical = 1.dp)
                        ) {
                            Text(
                                text = if (relay.state) "ON" else "OFF",
                                color = if (relay.state) BrandGreen else TextMuted,
                                fontSize = 8.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                } else {
                    Box(
                        modifier = Modifier
                            .offset {
                                IntOffset(
                                    (badge.badgePos.x - dotHalf).roundToInt(),
                                    (badge.badgePos.y - dotHalf).roundToInt()
                                )
                            }
                            .size(24.dp)
                            .clip(CircleShape)
                            .background(bgTint)
                            .border(1.dp, borderCol, CircleShape)
                            .clickable { onSelectItem(StageSelection.Appliance(appKey)) },
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = categoryVectorIcon(cat, relay),
                            contentDescription = relay.name,
                            tint = activeColor,
                            modifier = Modifier.size(13.dp)
                        )
                    }
                }
            }
        }

        // Loading indicator while async GLBs instantiate
        if (isLoadingModels) {
            Box(
                modifier = Modifier
                    .align(Alignment.Center)
                    .clip(RoundedCornerShape(12.dp))
                    .background(Color(0xD90A101E))
                    .border(1.dp, CardBorder, RoundedCornerShape(12.dp))
                    .padding(horizontal = 14.dp, vertical = 10.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    CircularProgressIndicator(color = BrandBlueLight, strokeWidth = 2.dp, modifier = Modifier.size(16.dp))
                    Text("Loading 3D Room & GLB Models...", color = TextPrimary, fontSize = 11.sp)
                }
            }
        }

        loadErrorMessage?.let { err ->
            Box(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .padding(10.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(Color(0xE03B1418))
                    .padding(horizontal = 10.dp, vertical = 6.dp)
            ) {
                Text("3D Notice: $err", color = Color(0xFFFCA5A5), fontSize = 10.sp)
            }
        }

        // Top-right Labels Toggle + Reset Camera + Fullscreen buttons
        Row(
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(10.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(30.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(if (badgeMode != 2) BrandPurple.copy(alpha = 0.28f) else Color(0xCC0F172A))
                    .border(1.dp, if (badgeMode != 2) BrandPurple else CardBorder, RoundedCornerShape(8.dp))
                    .clickable { badgeMode = (badgeMode + 1) % 3 },
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = if (badgeMode == 2) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                    contentDescription = "Cycle Labels",
                    tint = if (badgeMode != 2) TextPrimary else TextSecondary,
                    modifier = Modifier.size(16.dp)
                )
            }

            Box(
                modifier = Modifier
                    .size(30.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(Color(0xCC0F172A))
                    .border(1.dp, CardBorder, RoundedCornerShape(8.dp))
                    .clickable {
                        runCatching {
                            cameraManipulator.jumpToBookmark(cameraManipulator.homeBookmark)
                        }
                    },
                contentAlignment = Alignment.Center
            ) {
                Icon(Icons.Default.CenterFocusStrong, contentDescription = "Reset Camera", tint = TextSecondary, modifier = Modifier.size(17.dp))
            }

            if (onOpenFullscreen != null) {
                Box(
                    modifier = Modifier
                        .size(30.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(Color(0xCC0F172A))
                        .border(1.dp, CardBorder, RoundedCornerShape(8.dp))
                        .clickable(onClick = onOpenFullscreen),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.Default.Fullscreen, contentDescription = "Fullscreen 3D", tint = TextPrimary, modifier = Modifier.size(18.dp))
                }
            }
        }

        // Bottom Left Hint & Floating Info Card when an Appliance is Tapped
        val selectedRelayPair = remember(selectedItem, visibleRelays, layoutState.appliances) {
            val appSel = selectedItem as? StageSelection.Appliance ?: return@remember null
            val relay = visibleRelays.find { "${it.resolvedNodeId}:${it.resolvedChannelId}" == appSel.key } ?: return@remember null
            val placement = layoutState.appliances[appSel.key]
            relay to placement
        }

        if (showOverlaySelectedCard) {
            if (selectedRelayPair == null) {
                Row(
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(10.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(Color(0xCC0A101E))
                        .border(1.dp, CardBorder, RoundedCornerShape(10.dp))
                        .padding(horizontal = 10.dp, vertical = 5.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    Icon(Icons.Default.PanTool, contentDescription = null, tint = TextSecondary, modifier = Modifier.size(12.dp))
                    Text("Drag: Orbit  |  Pinch: Zoom  |  Tap Object: Control", color = TextSecondary, fontSize = 10.sp)
                }
            }

            AnimatedVisibility(
                visible = selectedRelayPair != null,
                enter = fadeIn(),
                exit = fadeOut(),
                modifier = Modifier
                    .align(Alignment.BottomStart)
                    .padding(10.dp)
            ) {
            selectedRelayPair?.let { (relay, placement) ->
                val cat = RelayCategory.classify(relay)
                val bIdx = boardIndexByNodeId[relay.resolvedNodeId] ?: 1
                val posLabel = placement?.let { "(${fmt1f(it.x)}, ${fmt1f(it.z)}m)" }.orEmpty()
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(12.dp))
                        .background(Color(0xF0111827))
                        .border(1.dp, BrandBlueLight.copy(alpha = 0.6f), RoundedCornerShape(12.dp))
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(32.dp)
                            .clip(CircleShape)
                            .background(if (relay.state) Color(0xFF102A21) else SwitchOffBg),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = categoryVectorIcon(cat, relay),
                            contentDescription = null,
                            tint = if (relay.state) BrandGreen else TextSecondary,
                            modifier = Modifier.size(17.dp)
                        )
                    }
                    Column(modifier = Modifier.weight(1f, fill = false)) {
                        Text(
                            text = relay.name,
                            color = TextPrimary,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "Board $bIdx • CH${relay.resolvedChannelId} $posLabel",
                            color = TextSecondary,
                            fontSize = 10.sp
                        )
                    }
                    Switch(
                        checked = relay.state,
                        onCheckedChange = { onToggleRelay(relay.resolvedNodeId, relay.resolvedChannelId) },
                        colors = SwitchDefaults.colors(
                            checkedThumbColor = Color.White,
                            checkedTrackColor = BrandGreen,
                            uncheckedThumbColor = SwitchOffThumb,
                            uncheckedTrackColor = SwitchOffBg
                        )
                    )
                    IconButton(onClick = { onSelectItem(null) }, modifier = Modifier.size(24.dp)) {
                        Icon(Icons.Default.Close, contentDescription = "Close", tint = TextMuted, modifier = Modifier.size(15.dp))
                    }
                }
            }
            }
        }
    }
}

private fun buildArchitecturalRoomNodes(
    engine: com.google.android.filament.Engine,
    materialLoader: io.github.sceneview.loaders.MaterialLoader,
    dims: RoomDimensions
): List<Node> {
    val w = dims.width
    val d = dims.depth
    val h = dims.height
    val wallThick = 0.10f

    fun wallColor() = materialLoader.createColorInstance(
        color = android.graphics.Color.rgb(206, 212, 224),
        metallic = 0.02f,
        roughness = 0.86f
    )

    fun curbColor() = materialLoader.createColorInstance(
        color = android.graphics.Color.rgb(92, 104, 126),
        metallic = 0.08f,
        roughness = 0.68f
    )

    val list = mutableListOf<Node>()
    // Warm Timber / Stone Main Floor Slab
    list.add(
        CubeNode(
            engine = engine,
            size = Float3(w + wallThick * 2f, 0.08f, d + wallThick * 2f),
            center = Float3(0f, -0.04f, 0f),
            materialInstance = materialLoader.createColorInstance(
                color = android.graphics.Color.rgb(210, 194, 168),
                metallic = 0.03f,
                roughness = 0.62f
            )
        ).apply { isShadowReceiver = true }
    )
    // Rich Slate-Indigo Area Rug
    list.add(
        CubeNode(
            engine = engine,
            size = Float3(w * 0.48f, 0.015f, d * 0.44f),
            center = Float3(0f, 0.008f, d * 0.05f),
            materialInstance = materialLoader.createColorInstance(
                color = android.graphics.Color.rgb(54, 65, 92),
                metallic = 0.0f,
                roughness = 0.94f
            )
        ).apply { isShadowReceiver = true }
    )
    // Back Wall (z = -d/2) + Left Wall (x = -w/2) — L-cutaway preserves interior visibility
    list.add(
        CubeNode(
            engine = engine,
            size = Float3(w + wallThick, h, wallThick),
            center = Float3(-wallThick * 0.5f, h * 0.5f, -d * 0.5f - wallThick * 0.5f),
            materialInstance = wallColor()
        ).apply { isShadowCaster = true; isShadowReceiver = true }
    )
    list.add(
        CubeNode(
            engine = engine,
            size = Float3(wallThick, h, d + wallThick),
            center = Float3(-w * 0.5f - wallThick * 0.5f, h * 0.5f, -wallThick * 0.5f),
            materialInstance = wallColor()
        ).apply { isShadowCaster = true; isShadowReceiver = true }
    )
    // Low architectural curb along Front & Right edges so room silhouette is unambiguous
    list.add(
        CubeNode(
            engine = engine,
            size = Float3(w, 0.09f, 0.05f),
            center = Float3(0f, 0.045f, d * 0.5f),
            materialInstance = curbColor()
        )
    )
    list.add(
        CubeNode(
            engine = engine,
            size = Float3(0.05f, 0.09f, d),
            center = Float3(w * 0.5f, 0.045f, 0f),
            materialInstance = curbColor()
        )
    )
    // Architectural Baseboard & Wall Crown Trim along Back & Left Cutaway Walls
    list.add(
        CubeNode(
            engine = engine,
            size = Float3(w + wallThick, 0.11f, 0.025f),
            center = Float3(-wallThick * 0.5f, 0.055f, -d * 0.5f + 0.012f),
            materialInstance = curbColor()
        )
    )
    list.add(
        CubeNode(
            engine = engine,
            size = Float3(0.025f, 0.11f, d + wallThick),
            center = Float3(-w * 0.5f + 0.012f, 0.055f, -wallThick * 0.5f),
            materialInstance = curbColor()
        )
    )
    list.add(
        CubeNode(
            engine = engine,
            size = Float3(w + wallThick + 0.04f, 0.05f, wallThick + 0.04f),
            center = Float3(-wallThick * 0.5f, h + 0.02f, -d * 0.5f - wallThick * 0.5f),
            materialInstance = curbColor()
        )
    )
    list.add(
        CubeNode(
            engine = engine,
            size = Float3(wallThick + 0.04f, 0.05f, d + wallThick + 0.04f),
            center = Float3(-w * 0.5f - wallThick * 0.5f, h + 0.02f, -wallThick * 0.5f),
            materialInstance = curbColor()
        )
    )
    return list
}

private fun applyApplianceEmissive(
    modelNode: ModelNode,
    spec: ModelAssetSpec,
    isOn: Boolean
) {
    val emissive = if (isOn) spec.emissiveOnRgb else null
    modelNode.materialInstances.forEach { matList ->
        matList.forEach { mat ->
            val mName = mat.name.orEmpty()
            if (mName.contains("Emission", ignoreCase = true) || mName.contains("Screen", ignoreCase = true)) {
                if (mat.material.hasParameter("emissiveFactor")) {
                    if (emissive != null) {
                        mat.setParameter("emissiveFactor", emissive.first * 2.4f, emissive.second * 2.4f, emissive.third * 2.4f)
                    } else {
                        mat.setParameter("emissiveFactor", 0f, 0f, 0f)
                    }
                }
                if (mat.material.hasParameter("baseColorFactor")) {
                    if (emissive != null) {
                        mat.setParameter("baseColorFactor", emissive.first, emissive.second, emissive.third, 1.0f)
                    } else {
                        mat.setParameter("baseColorFactor", 0.38f, 0.42f, 0.48f, 1.0f)
                    }
                }
            }
        }
    }
}

private fun resolveArchitecturalPose(
    spec: ModelAssetSpec,
    placement: AppliancePlacement3D,
    dims: RoomDimensions
): ArchitecturalPose {
    val w = dims.width
    val d = dims.depth
    val h = dims.height
    val halfW = w * 0.5f
    val halfD = d * 0.5f
    val rawWx = placement.x - halfW
    val rawWz = placement.z - halfD
    val rawY = placement.y.coerceIn(0.05f, h - 0.08f)

    val distBack = placement.z
    val distLeft = placement.x
    val attachToBack = distBack <= distLeft

    // Keep wall fixtures clear of the Back Wall bay window glass & curtain drapes
    val hasWindow = w >= 2.5f
    val winCx = -w * 0.11f
    val winSpan = (w * 0.44f).coerceIn(1.55f, 2.45f)
    val winHalfW = winSpan * 0.54f
    val winRodTopY = h * 0.56f + 0.78f
    fun safeBackWallY(desiredY: Float, floorMin: Float, ceilMax: Float): Float {
        val clamped = desiredY.coerceIn(floorMin, ceilMax)
        if (!hasWindow) return clamped
        val inWindowX = rawWx in (winCx - winHalfW)..(winCx + winHalfW)
        val inWindowY = clamped in (h * 0.56f - 0.72f)..winRodTopY
        return if (inWindowX && inWindowY) {
            (winRodTopY + 0.08f).coerceIn(floorMin, ceilMax)
        } else {
            clamped
        }
    }

    return when (spec.id) {
        "split_ac", "ac_unit" -> {
            if (attachToBack) {
                ArchitecturalPose(
                    worldPos = Float3(rawWx.coerceIn(-halfW + 0.65f, halfW - 0.65f), safeBackWallY(rawY, 1.95f, h - 0.25f), -halfD + 0.112f),
                    rotationDeg = Float3(0f, 0f, 0f),
                    isCeilingMounted = false,
                    roomInwardNormal = Float3(0f, 0f, 1f)
                )
            } else {
                ArchitecturalPose(
                    worldPos = Float3(-halfW + 0.112f, rawY.coerceIn(1.95f, h - 0.25f), rawWz.coerceIn(-halfD + 0.65f, halfD - 0.65f)),
                    rotationDeg = Float3(0f, 90f, 0f),
                    isCeilingMounted = false,
                    roomInwardNormal = Float3(1f, 0f, 0f)
                )
            }
        }
        "tube_light" -> {
            if (attachToBack) {
                ArchitecturalPose(
                    worldPos = Float3(rawWx.coerceIn(-halfW + 0.72f, halfW - 0.72f), safeBackWallY(rawY, 2.0f, h - 0.14f), -halfD + 0.036f),
                    rotationDeg = Float3(0f, 0f, 0f),
                    isCeilingMounted = false,
                    roomInwardNormal = Float3(0f, 0f, 1f)
                )
            } else {
                ArchitecturalPose(
                    worldPos = Float3(-halfW + 0.036f, rawY.coerceIn(2.0f, h - 0.14f), rawWz.coerceIn(-halfD + 0.72f, halfD - 0.72f)),
                    rotationDeg = Float3(0f, 90f, 0f),
                    isCeilingMounted = false,
                    roomInwardNormal = Float3(1f, 0f, 0f)
                )
            }
        }
        "wall_socket" -> {
            if (attachToBack) {
                ArchitecturalPose(
                    worldPos = Float3(rawWx.coerceIn(-halfW + 0.28f, halfW - 0.28f), rawY.coerceIn(0.45f, 0.78f), -halfD + 0.013f),
                    rotationDeg = Float3(0f, 0f, 0f),
                    isCeilingMounted = false,
                    roomInwardNormal = Float3(0f, 0f, 1f)
                )
            } else {
                ArchitecturalPose(
                    worldPos = Float3(-halfW + 0.013f, rawY.coerceIn(0.45f, 0.85f), rawWz.coerceIn(-halfD + 0.28f, halfD - 0.28f)),
                    rotationDeg = Float3(0f, 90f, 0f),
                    isCeilingMounted = false,
                    roomInwardNormal = Float3(1f, 0f, 0f)
                )
            }
        }
        "wall_bulb" -> {
            // Backplate at local z=0.0 locks 100% flush onto the inner wall surface with zero gap or roll parallax
            if (distLeft <= distBack) {
                ArchitecturalPose(
                    worldPos = Float3(-halfW + 0.002f, rawY.coerceIn(1.88f, h - 0.24f), rawWz.coerceIn(-halfD + 0.34f, halfD - 0.34f)),
                    rotationDeg = Float3(0f, 90f, 0f),
                    isCeilingMounted = false,
                    roomInwardNormal = Float3(1f, 0f, 0f)
                )
            } else {
                ArchitecturalPose(
                    worldPos = Float3(rawWx.coerceIn(-halfW + 0.34f, halfW - 0.34f), safeBackWallY(rawY, 1.88f, h - 0.22f), -halfD + 0.002f),
                    rotationDeg = Float3(0f, 0f, 0f),
                    isCeilingMounted = false,
                    roomInwardNormal = Float3(0f, 0f, 1f)
                )
            }
        }
        "ceiling_light" -> ArchitecturalPose(
            worldPos = Float3(rawWx.coerceIn(-halfW + 0.45f, halfW - 0.45f), (h - 0.24f).coerceAtLeast(2.0f), rawWz.coerceIn(-halfD + 0.45f, halfD - 0.45f)),
            rotationDeg = Float3(0f, 0f, 0f),
            isCeilingMounted = true,
            roomInwardNormal = Float3(0f, -1f, 0f)
        )
        "ceiling_fan" -> ArchitecturalPose(
            worldPos = Float3(rawWx.coerceIn(-halfW + 0.72f, halfW - 0.72f), (h - 0.28f).coerceAtLeast(2.0f), rawWz.coerceIn(-halfD + 0.72f, halfD - 0.72f)),
            rotationDeg = Float3(0f, 0f, 0f),
            isCeilingMounted = true
        )
        "bed_lamp" -> ArchitecturalPose(
            worldPos = Float3(rawWx.coerceIn(-halfW + 0.32f, halfW - 0.32f), rawY.coerceIn(0.46f, 0.78f), rawWz.coerceIn(-halfD + 0.32f, halfD - 0.32f)),
            rotationDeg = Float3(0f, 0f, 0f),
            isCeilingMounted = false
        )
        "stand_fan" -> ArchitecturalPose(
            worldPos = Float3(rawWx.coerceIn(-halfW + 0.35f, halfW - 0.35f), 0.0f, rawWz.coerceIn(-halfD + 0.35f, halfD - 0.35f)),
            rotationDeg = Float3(0f, 0f, 0f),
            isCeilingMounted = false
        )
        "smart_tv" -> {
            if (distBack < 0.85f) {
                ArchitecturalPose(
                    worldPos = Float3(rawWx.coerceIn(-halfW + 0.75f, halfW - 0.75f), rawY.coerceIn(0.95f, 1.55f), -halfD + 0.05f),
                    rotationDeg = Float3(0f, -90f, 0f),
                    isCeilingMounted = false
                )
            } else {
                ArchitecturalPose(
                    worldPos = Float3(rawWx.coerceAtLeast(halfW - 0.55f), 0.48f, rawWz.coerceIn(-halfD + 0.75f, halfD - 0.75f)),
                    rotationDeg = Float3(0f, 0f, 0f),
                    isCeilingMounted = false
                )
            }
        }
        else -> ArchitecturalPose(
            worldPos = Float3(rawWx, rawY, rawWz),
            rotationDeg = Float3(0f, 0f, 0f),
            isCeilingMounted = false
        )
    }
}

private fun findTaggedNodeName(startNode: Node?): String? {
    var cur = startNode
    var depth = 0
    while (cur != null && depth < 12) {
        val n = cur.name
        if (n != null && (n.startsWith("app:") || n.startsWith("furn:"))) {
            return n
        }
        cur = cur.parent
        depth++
    }
    return null
}

private fun metricToWorld(
    x: Float,
    y: Float,
    z: Float,
    dims: RoomDimensions,
    defaultElev: Float,
    groundAligned: Boolean,
    modelHalfH: Float
): Float3 {
    val effY = if (groundAligned) y else (y + defaultElev).coerceAtMost(dims.height)
    return Float3(x - dims.width * 0.5f, effY + modelHalfH, z - dims.depth * 0.5f)
}

private fun fmt1f(v: Float): String = String.format(Locale.US, "%.1f", v)
