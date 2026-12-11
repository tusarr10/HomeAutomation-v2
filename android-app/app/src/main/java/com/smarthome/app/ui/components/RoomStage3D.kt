package com.smarthome.app.ui.components

import android.graphics.Paint
import android.graphics.Typeface
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AcUnit
import androidx.compose.material.icons.filled.Lightbulb
import androidx.compose.material.icons.filled.Outlet
import androidx.compose.material.icons.filled.Sensors
import androidx.compose.material.icons.filled.Toys
import androidx.compose.material.icons.filled.Tv
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChanged
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.util.lerp
import com.smarthome.app.data.model.AppliancePlacement3D
import com.smarthome.app.data.model.RelayCategory
import com.smarthome.app.data.model.RelayModel
import com.smarthome.app.data.model.RoomDimensions
import com.smarthome.app.data.model.RoomFurnitureItem
import com.smarthome.app.data.model.RoomLayoutCodec
import com.smarthome.app.data.model.RoomLayoutState
import com.smarthome.app.data.model.RoomStageProjection
import com.smarthome.app.ui.theme.BrandAmber
import com.smarthome.app.ui.theme.BrandBlueLight
import com.smarthome.app.ui.theme.BrandCyan
import com.smarthome.app.ui.theme.BrandGreen
import com.smarthome.app.ui.theme.BrandPurple
import com.smarthome.app.ui.theme.TextMuted
import com.smarthome.app.ui.theme.TextPrimary
import com.smarthome.app.ui.theme.TextSecondary
import java.util.Locale
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin

sealed interface StageSelection {
    data class Furniture(val id: String) : StageSelection
    data class Appliance(val key: String) : StageSelection
}

private data class ScreenApplianceNode(
    val relay: RelayModel,
    val placement: AppliancePlacement3D,
    val category: RelayCategory,
    val boardIndex: Int,
    val floorPt: RoomStageProjection.ProjectedPoint,
    val headPt: RoomStageProjection.ProjectedPoint,
    val radiusPx: Float
)

private data class ScreenFurnitureNode(
    val item: RoomFurnitureItem,
    val centerDepth: Float,
    val baseCorners: List<Offset>,
    val centerScreen: Offset,
    val resizeHandle: Offset
)

private enum class ActiveDragKind {
    NONE,
    ORBIT,
    MOVE_FURNITURE,
    RESIZE_FURNITURE,
    MOVE_APPLIANCE,
    RESIZE_APPLIANCE
}

@Composable
fun RoomStage3D(
    layoutState: RoomLayoutState,
    relays: List<RelayModel>,
    boardIndexByNodeId: Map<String, Int>,
    is3D: Boolean,
    isEditMode: Boolean,
    categoryFilter: RelayCategory?,
    selectedItem: StageSelection?,
    yawDeg: Float,
    pitchDeg: Float,
    zoomScale: Float,
    onOrbitDelta: (Float, Float) -> Unit,
    onZoomDelta: (Float) -> Unit,
    onSelectItem: (StageSelection?) -> Unit,
    onMoveFurniture: (String, Float, Float) -> Unit,
    onResizeFurniture: (String, Float, Float) -> Unit,
    onMoveAppliance: (String, Float, Float) -> Unit,
    onResizeAppliance: (String, Float) -> Unit,
    onToggleRelay: (String, Int) -> Unit,
    compactLabelsIn3D: Boolean = true,
    showDimensionRulers: Boolean = !is3D,
    modifier: Modifier = Modifier
) {
    val dims = layoutState.dimensions
    val effectiveYaw = if (is3D) yawDeg else 0f
    val effectivePitch = if (is3D) pitchDeg else 90f

    val density = LocalDensity.current
    var canvasSize by remember { mutableStateOf(IntSize(1, 1)) }

    val hasActiveFan = remember(relays) {
        relays.any { it.state && RelayCategory.classify(it) == RelayCategory.FAN }
    }
    val hasActiveMedia = remember(relays) {
        relays.any { it.state && RelayCategory.classify(it) == RelayCategory.MEDIA }
    }

    val infiniteTransition = rememberInfiniteTransition(label = "fanSpin")
    val fanSpinDeg by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "fanBladeAngle"
    )

    val wPx = canvasSize.width.toFloat().coerceAtLeast(100f)
    val hPx = canvasSize.height.toFloat().coerceAtLeast(100f)
    val fittedPxPerMeter = if (is3D) {
        val projectedSpanW = (dims.width + dims.depth) * 0.72f
        val projectedSpanH = dims.height * 0.85f + (dims.width + dims.depth) * 0.42f
        min((wPx * 0.92f) / projectedSpanW, (hPx * 0.88f) / projectedSpanH)
    } else {
        min((wPx * 0.83f) / dims.width, (hPx * 0.78f) / dims.depth)
    }
    val pxPerMeter = fittedPxPerMeter * zoomScale.coerceIn(0.6f, 2.2f)
    val originX = if (is3D) wPx * 0.50f else wPx * 0.54f
    val originY = if (is3D) hPx * 0.62f else hPx * 0.53f

    val visibleRelays = remember(relays, categoryFilter) {
        if (categoryFilter == null) relays
        else relays.filter { RelayCategory.classify(it) == categoryFilter }
    }

    val furnitureNodes = remember(
        layoutState.furniture,
        dims,
        effectiveYaw,
        effectivePitch,
        pxPerMeter,
        originX,
        originY
    ) {
        layoutState.furniture.map { item ->
            val basePts = furnitureBaseCorners(item).map { (cx, cz) ->
                RoomStageProjection.projectToScreen(
                    cx, item.y, cz, dims, effectiveYaw, effectivePitch, pxPerMeter, originX, originY
                )
            }
            val centerProj = RoomStageProjection.projectToScreen(
                item.x, item.y + item.heightM * 0.5f, item.z,
                dims, effectiveYaw, effectivePitch, pxPerMeter, originX, originY
            )
            val handleProj = RoomStageProjection.projectToScreen(
                cornerPointX(item, +1f, +1f),
                if (is3D) item.y + item.heightM else item.y,
                cornerPointZ(item, +1f, +1f),
                dims, effectiveYaw, effectivePitch, pxPerMeter, originX, originY
            )
            ScreenFurnitureNode(
                item = item,
                centerDepth = centerProj.depthOrder,
                baseCorners = basePts.map { Offset(it.sx, it.sy) },
                centerScreen = Offset(centerProj.sx, centerProj.sy),
                resizeHandle = Offset(handleProj.sx, handleProj.sy)
            )
        }.sortedBy { it.centerDepth }
    }

    val applianceBaseRadiusPx = with(density) { 15.dp.toPx() }
    val applianceNodes = remember(
        visibleRelays,
        layoutState.appliances,
        boardIndexByNodeId,
        dims,
        effectiveYaw,
        effectivePitch,
        pxPerMeter,
        originX,
        originY,
        is3D
    ) {
        visibleRelays.mapIndexed { idx, relay ->
            val key = "${relay.resolvedNodeId}:${relay.resolvedChannelId}"
            val placement = layoutState.appliances[key]
                ?: RoomLayoutCodec.defaultAppliancePosition(
                    relay, idx, visibleRelays.size, dims
                )
            val elev = if (is3D) placement.y else 0f
            val floorPt = RoomStageProjection.projectToScreen(
                placement.x, 0f, placement.z, dims, effectiveYaw, effectivePitch, pxPerMeter, originX, originY
            )
            val headPt = RoomStageProjection.projectToScreen(
                placement.x, elev, placement.z, dims, effectiveYaw, effectivePitch, pxPerMeter, originX, originY
            )
            ScreenApplianceNode(
                relay = relay,
                placement = placement,
                category = RelayCategory.classify(relay),
                boardIndex = boardIndexByNodeId[relay.resolvedNodeId] ?: 1,
                floorPt = floorPt,
                headPt = headPt,
                radiusPx = applianceBaseRadiusPx * placement.scale.coerceIn(0.6f, 2.0f)
            )
        }.sortedBy { it.headPt.depthOrder }
    }

    val latestFurniture by rememberUpdatedState(furnitureNodes)
    val latestAppliances by rememberUpdatedState(applianceNodes)
    val latestSelected by rememberUpdatedState(selectedItem)
    val latestEditMode by rememberUpdatedState(isEditMode)
    val latestIs3D by rememberUpdatedState(is3D)
    val latestYaw by rememberUpdatedState(effectiveYaw)
    val latestPitch by rememberUpdatedState(effectivePitch)
    val latestPxPerMeter by rememberUpdatedState(pxPerMeter)
    val latestDims by rememberUpdatedState(dims)

    val handleHitPx = with(density) { 28.dp.toPx() }
    val tapSlopPx = with(density) { 8.dp.toPx() }

    val rulerTextPaint = remember(density) {
        Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.parseColor("#E2E8F0")
            textSize = with(density) { 11.sp.toPx() }
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
    }

    Box(
        modifier = modifier
            .onSizeChanged { canvasSize = it }
            .background(
                Brush.radialGradient(
                    colors = listOf(Color(0xFF0E1832), Color(0xFF050A14)),
                    radius = max(canvasSize.width, canvasSize.height).toFloat().coerceAtLeast(400f)
                )
            )
            .pointerInput(Unit) {
                awaitEachGesture {
                    val firstDown = awaitFirstDown(requireUnconsumed = false)
                    val startPos = firstDown.position
                    var totalMoved = 0f
                    var dragKind = ActiveDragKind.NONE
                    var activeFurnitureId: String? = null
                    var activeApplianceKey: String? = null

                    if (latestEditMode) {
                        when (val sel = latestSelected) {
                            is StageSelection.Furniture -> {
                                val fNode = latestFurniture.find { it.item.id == sel.id }
                                if (fNode != null && hypot(startPos.x - fNode.resizeHandle.x, startPos.y - fNode.resizeHandle.y) <= handleHitPx) {
                                    dragKind = ActiveDragKind.RESIZE_FURNITURE
                                    activeFurnitureId = fNode.item.id
                                }
                            }
                            is StageSelection.Appliance -> {
                                val aNode = latestAppliances.find { it.placement.key == sel.key }
                                if (aNode != null) {
                                    val hx = aNode.headPt.sx + aNode.radiusPx * 0.9f
                                    val hy = aNode.headPt.sy + aNode.radiusPx * 0.9f
                                    if (hypot(startPos.x - hx, startPos.y - hy) <= handleHitPx) {
                                        dragKind = ActiveDragKind.RESIZE_APPLIANCE
                                        activeApplianceKey = aNode.placement.key
                                    }
                                }
                            }
                            null -> Unit
                        }
                    }

                    if (dragKind == ActiveDragKind.NONE) {
                        val hitApp = latestAppliances.asReversed().firstOrNull { app ->
                            hypot(startPos.x - app.headPt.sx, startPos.y - app.headPt.sy) <= app.radiusPx + 14f
                        }
                        if (hitApp != null) {
                            activeApplianceKey = hitApp.placement.key
                            if (latestEditMode) {
                                dragKind = ActiveDragKind.MOVE_APPLIANCE
                                onSelectItem(StageSelection.Appliance(hitApp.placement.key))
                            }
                        } else if (latestEditMode) {
                            val hitFurn = latestFurniture.asReversed().firstOrNull { f ->
                                pointInPolygon(startPos, f.baseCorners) ||
                                    hypot(startPos.x - f.centerScreen.x, startPos.y - f.centerScreen.y) <= max(
                                        34f,
                                        max(f.item.widthM, f.item.depthM) * latestPxPerMeter * 0.36f
                                    )
                            }
                            if (hitFurn != null) {
                                activeFurnitureId = hitFurn.item.id
                                dragKind = ActiveDragKind.MOVE_FURNITURE
                                onSelectItem(StageSelection.Furniture(hitFurn.item.id))
                            } else {
                                dragKind = ActiveDragKind.ORBIT
                            }
                        } else {
                            dragKind = ActiveDragKind.ORBIT
                        }
                    }

                    var lastPointerCount = 1
                    while (true) {
                        val event = awaitPointerEvent()
                        val pressed = event.changes.filter { it.pressed }
                        if (pressed.isEmpty()) break

                        if (pressed.size >= 2) {
                            val zoomChange = event.calculateZoom()
                            val pan = event.calculatePan()
                            if (abs(zoomChange - 1f) > 0.005f) {
                                onZoomDelta(zoomChange)
                            }
                            if (latestIs3D && pan != Offset.Zero) {
                                onOrbitDelta(pan.x * 0.25f, pan.y * 0.2f)
                            }
                            event.changes.forEach { if (it.positionChanged()) it.consume() }
                            lastPointerCount = pressed.size
                            continue
                        }

                        if (lastPointerCount >= 2) {
                            lastPointerCount = 1
                            continue
                        }

                        val change = pressed.first()
                        val delta = change.position - change.previousPosition
                        totalMoved += hypot(delta.x, delta.y)

                        if (delta != Offset.Zero) {
                            when (dragKind) {
                                ActiveDragKind.MOVE_FURNITURE -> {
                                    val target = latestFurniture.find { it.item.id == activeFurnitureId }?.item
                                    if (target != null) {
                                        val (dxM, dzM) = RoomStageProjection.unprojectFloorDelta(
                                            delta.x, delta.y, latestYaw, latestPitch, latestPxPerMeter
                                        )
                                        val nx = (target.x + dxM).coerceIn(0.2f, latestDims.width - 0.2f)
                                        val nz = (target.z + dzM).coerceIn(0.2f, latestDims.depth - 0.2f)
                                        onMoveFurniture(target.id, nx, nz)
                                    }
                                    change.consume()
                                }
                                ActiveDragKind.RESIZE_FURNITURE -> {
                                    val target = latestFurniture.find { it.item.id == activeFurnitureId }?.item
                                    if (target != null) {
                                        val (dxM, dzM) = RoomStageProjection.unprojectFloorDelta(
                                            delta.x, delta.y, latestYaw, latestPitch, latestPxPerMeter
                                        )
                                        val rad = Math.toRadians(target.rotationDeg.toDouble())
                                        val c = cos(rad).toFloat()
                                        val s = sin(rad).toFloat()
                                        val localDx = dxM * c + dzM * s
                                        val localDz = -dxM * s + dzM * c
                                        val newW = (target.widthM + localDx * 1.4f).coerceIn(0.28f, latestDims.width)
                                        val newD = (target.depthM + localDz * 1.4f).coerceIn(0.28f, latestDims.depth)
                                        onResizeFurniture(target.id, newW, newD)
                                    }
                                    change.consume()
                                }
                                ActiveDragKind.MOVE_APPLIANCE -> {
                                    val app = latestAppliances.find { it.placement.key == activeApplianceKey }?.placement
                                    if (app != null) {
                                        val (dxM, dzM) = RoomStageProjection.unprojectFloorDelta(
                                            delta.x, delta.y, latestYaw, latestPitch, latestPxPerMeter
                                        )
                                        val nx = (app.x + dxM).coerceIn(0.18f, latestDims.width - 0.18f)
                                        val nz = (app.z + dzM).coerceIn(0.18f, latestDims.depth - 0.18f)
                                        onMoveAppliance(app.key, nx, nz)
                                    }
                                    change.consume()
                                }
                                ActiveDragKind.RESIZE_APPLIANCE -> {
                                    val app = latestAppliances.find { it.placement.key == activeApplianceKey }
                                    if (app != null) {
                                        val distNow = hypot(change.position.x - app.headPt.sx, change.position.y - app.headPt.sy)
                                        val newScale = (distNow / (applianceBaseRadiusPx * 1.25f)).coerceIn(0.6f, 2.0f)
                                        onResizeAppliance(app.placement.key, newScale)
                                    }
                                    change.consume()
                                }
                                ActiveDragKind.ORBIT -> {
                                    if (latestIs3D) {
                                        onOrbitDelta(delta.x * 0.35f, delta.y * 0.25f)
                                        change.consume()
                                    }
                                }
                                ActiveDragKind.NONE -> Unit
                            }
                        }
                    }

                    if (totalMoved < tapSlopPx) {
                        if (!latestEditMode && activeApplianceKey != null) {
                            val app = latestAppliances.find { it.placement.key == activeApplianceKey }
                            if (app != null && app.category != RelayCategory.SENSOR) {
                                onToggleRelay(app.relay.resolvedNodeId, app.relay.resolvedChannelId)
                            }
                        } else if (latestEditMode && activeApplianceKey == null && activeFurnitureId == null) {
                            onSelectItem(null)
                        }
                    }
                }
            }
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            // 1. Warm Architectural Tiled Floor, Cut-away Walls, Bay Window & Door
            drawRoomFloorAndWalls(
                dims = dims,
                is3D = is3D,
                showDimensionRulers = showDimensionRulers,
                rulerTextPaint = rulerTextPaint,
                yawDeg = effectiveYaw,
                pitchDeg = effectivePitch,
                pxPerMeter = pxPerMeter,
                originX = originX,
                originY = originY
            )

            // 2. Depth-Sorted Shaded Furniture
            furnitureNodes.forEach { fNode ->
                val isSelected = selectedItem is StageSelection.Furniture && selectedItem.id == fNode.item.id
                drawFurnitureObject(
                    item = fNode.item,
                    dims = dims,
                    is3D = is3D,
                    yawDeg = effectiveYaw,
                    pitchDeg = effectivePitch,
                    pxPerMeter = pxPerMeter,
                    originX = originX,
                    originY = originY,
                    isSelected = isSelected && isEditMode,
                    mediaActive = hasActiveMedia
                )
            }

            // 3. Ambient Warm Golden Light Cones, Cyan Rotating Fan Blades, and Selection Knobs
            applianceNodes.forEach { node ->
                val active = node.relay.state
                val color = categoryColor(node.category, active)

                if (active) {
                    val glowRadius = (if (node.category == RelayCategory.LIGHT) 68f else 48f) * node.placement.scale
                    val glowCenter = if (is3D) Offset(node.floorPt.sx, node.floorPt.sy) else Offset(node.headPt.sx, node.headPt.sy)
                    drawCircle(
                        brush = Brush.radialGradient(
                            colors = listOf(
                                if (node.category == RelayCategory.LIGHT) Color(0x88FDE047) else color.copy(alpha = 0.45f),
                                Color.Transparent
                            ),
                            center = glowCenter,
                            radius = glowRadius
                        ),
                        radius = glowRadius,
                        center = glowCenter
                    )
                }

                if (is3D && node.placement.y > 0.2f && (isEditMode || node.category == RelayCategory.FAN)) {
                    drawLine(
                        color = if (node.category == RelayCategory.FAN) Color(0xAA475569) else color.copy(alpha = 0.42f),
                        start = Offset(node.floorPt.sx, node.floorPt.sy),
                        end = Offset(node.headPt.sx, node.headPt.sy),
                        strokeWidth = if (node.category == RelayCategory.FAN) 4f else 2f,
                        pathEffect = if (node.category == RelayCategory.FAN) null else PathEffect.dashPathEffect(floatArrayOf(6f, 6f))
                    )
                }

                // Glowing Cyan 3-blade ceiling fan visual
                if (node.category == RelayCategory.FAN) {
                    val bladeAngleOffset = if (active && hasActiveFan) fanSpinDeg else 22f
                    val bladeLen = node.radiusPx * (if (is3D) 1.85f else 1.75f)
                    val center = Offset(node.headPt.sx, node.headPt.sy)
                    if (active) {
                        drawCircle(
                            brush = Brush.radialGradient(
                                colors = listOf(Color(0x6638BDF8), Color.Transparent),
                                center = center,
                                radius = bladeLen * 1.3f
                            ),
                            radius = bladeLen * 1.3f,
                            center = center
                        )
                    }
                    drawCircle(
                        color = if (active) Color(0x9938BDF8) else Color(0x55475569),
                        radius = bladeLen * 1.05f,
                        center = center,
                        style = Stroke(width = 1.6f, pathEffect = PathEffect.dashPathEffect(floatArrayOf(5f, 5f)))
                    )
                    for (b in 0 until 3) {
                        val aRad = Math.toRadians((bladeAngleOffset + b * 120f).toDouble())
                        val bx = center.x + (cos(aRad) * bladeLen).toFloat()
                        val by = center.y + (sin(aRad) * bladeLen * if (is3D) 0.58f else 1f).toFloat()
                        drawLine(
                            color = if (active) Color(0xFF38BDF8) else Color(0xFF475569),
                            start = center,
                            end = Offset(bx, by),
                            strokeWidth = 9f * node.placement.scale,
                            cap = StrokeCap.Round
                        )
                    }
                }

                // Edit Mode Selection Ring + Corner Resize Knob
                val isAppSelected = isEditMode && selectedItem is StageSelection.Appliance && selectedItem.key == node.placement.key
                if (isAppSelected) {
                    val c = Offset(node.headPt.sx, node.headPt.sy)
                    drawCircle(
                        color = BrandCyan,
                        radius = node.radiusPx + 7f,
                        center = c,
                        style = Stroke(width = 3f, pathEffect = PathEffect.dashPathEffect(floatArrayOf(8f, 6f)))
                    )
                    val handlePos = Offset(c.x + node.radiusPx * 0.9f, c.y + node.radiusPx * 0.9f)
                    drawResizeHandleKnob(handlePos, BrandAmber)
                }
            }

            // 4. Furniture Corner Resize Knob on Top
            if (isEditMode && selectedItem is StageSelection.Furniture) {
                val fNode = furnitureNodes.find { it.item.id == selectedItem.id }
                if (fNode != null) {
                    drawResizeHandleKnob(fNode.resizeHandle, BrandCyan)
                }
            }
        }

        // Compose Crisp Circular Vector Nodes + Clean Dark/Green Status Badges
        applianceNodes.forEach { node ->
            val isSelected = isEditMode && selectedItem is StageSelection.Appliance && selectedItem.key == node.placement.key
            val active = node.relay.state
            val accent = categoryColor(node.category, active)
            val nodeDiameterDp = ((if (is3D && !isEditMode) 30f else 32f) * node.placement.scale).coerceIn(24f, 64f).dp
            val iconSizeDp = (15.5f * node.placement.scale).coerceIn(12f, 32f).dp
            val halfPx = with(density) { (nodeDiameterDp / 2).toPx() }
            val showPill = !is3D || isEditMode || !compactLabelsIn3D

            Box(
                modifier = Modifier
                    .offset {
                        IntOffset(
                            (node.headPt.sx - halfPx).roundToInt(),
                            (node.headPt.sy - halfPx).roundToInt()
                        )
                    }
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Box(
                        modifier = Modifier
                            .size(nodeDiameterDp)
                            .clip(CircleShape)
                            .background(
                                if (active) Color(0xF00B261C) else Color(0xE80F172A)
                            )
                            .border(
                                width = if (isSelected) 2.5.dp else if (active) 2.dp else 1.4.dp,
                                color = if (isSelected) BrandCyan else if (active) Color(0xFF22C55E) else Color(0xFF64748B),
                                shape = CircleShape
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = when (node.category) {
                                RelayCategory.FAN -> Icons.Default.Toys
                                RelayCategory.LIGHT -> Icons.Default.Lightbulb
                                RelayCategory.MEDIA -> if ((node.relay.name + (node.relay.function ?: "")).contains("ac", true)) Icons.Default.AcUnit else Icons.Default.Tv
                                RelayCategory.SOCKET -> Icons.Default.Outlet
                                RelayCategory.SENSOR -> Icons.Default.Sensors
                            },
                            contentDescription = node.relay.name,
                            tint = if (active) accent else Color(0xFFE2E8F0),
                            modifier = Modifier.size(iconSizeDp)
                        )
                    }

                    if (showPill) {
                        Row(
                            modifier = Modifier
                                .padding(top = 2.dp)
                                .clip(RoundedCornerShape(5.dp))
                                .background(
                                    if (active) Color(0xEB0E3B25) else Color(0xE00C1322)
                                )
                                .border(
                                    0.8.dp,
                                    if (active) Color(0xFF22C55E) else Color(0xFF334155),
                                    RoundedCornerShape(5.dp)
                                )
                                .padding(horizontal = 4.dp, vertical = 1.5.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = node.relay.name,
                                color = Color.White,
                                fontSize = 8.5.sp,
                                fontWeight = FontWeight.Bold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Spacer(modifier = Modifier.width(3.dp))
                            Text(
                                text = if (active) "ON" else "OFF",
                                color = if (active) Color(0xFF4ADE80) else Color(0xFF94A3B8),
                                fontSize = 7.5.sp,
                                fontWeight = FontWeight.ExtraBold
                            )
                        }
                    }
                }
            }
        }

        // Selected Furniture Edit Dimension Tag
        if (isEditMode && selectedItem is StageSelection.Furniture) {
            val fNode = furnitureNodes.find { it.item.id == selectedItem.id }
            if (fNode != null) {
                Box(
                    modifier = Modifier
                        .offset {
                            IntOffset(
                                (fNode.centerScreen.x - 58f).roundToInt(),
                                (fNode.centerScreen.y - 44f).roundToInt()
                            )
                        }
                        .clip(RoundedCornerShape(8.dp))
                        .background(Color(0xEB091529))
                        .border(1.dp, BrandCyan, RoundedCornerShape(8.dp))
                        .padding(horizontal = 7.dp, vertical = 3.dp)
                ) {
                    Text(
                        text = "${fNode.item.label} (${String.format(Locale.US, "%.1f", fNode.item.widthM)}×${String.format(Locale.US, "%.1f", fNode.item.depthM)}m)",
                        color = BrandCyan,
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }
    }
}

private fun DrawScope.drawResizeHandleKnob(pos: Offset, ringColor: Color) {
    drawCircle(color = Color(0xFF070E1A), radius = 15f, center = pos)
    drawCircle(color = ringColor, radius = 14f, center = pos, style = Stroke(width = 3.5f))
    drawLine(
        color = TextPrimary,
        start = Offset(pos.x - 5f, pos.y - 5f),
        end = Offset(pos.x + 5f, pos.y + 5f),
        strokeWidth = 2.5f,
        cap = StrokeCap.Round
    )
    drawCircle(color = ringColor, radius = 3.5f, center = pos)
}

private fun DrawScope.drawRoomFloorAndWalls(
    dims: RoomDimensions,
    is3D: Boolean,
    showDimensionRulers: Boolean,
    rulerTextPaint: Paint,
    yawDeg: Float,
    pitchDeg: Float,
    pxPerMeter: Float,
    originX: Float,
    originY: Float
) {
    fun p(x: Float, y: Float, z: Float): RoomStageProjection.ProjectedPoint =
        RoomStageProjection.projectToScreen(x, y, z, dims, yawDeg, pitchDeg, pxPerMeter, originX, originY)

    val w = dims.width
    val d = dims.depth
    val h = dims.height

    val c00 = p(0f, 0f, 0f)
    val cW0 = p(w, 0f, 0f)
    val cWD = p(w, 0f, d)
    val c0D = p(0f, 0f, d)

    // 3D Cutaway Floor Slab Edge
    if (is3D) {
        val slab = -0.15f
        val b00 = p(0f, slab, 0f)
        val bW0 = p(w, slab, 0f)
        val bWD = p(w, slab, d)
        val b0D = p(0f, slab, d)
        val centerDepth = p(w / 2f, 0f, d / 2f).depthOrder

        val edges = listOf(
            QuadEdge(c00, cW0, bW0, b00, Color(0xFF64748B)),
            QuadEdge(cW0, cWD, bWD, bW0, Color(0xFF475569)),
            QuadEdge(cWD, c0D, b0D, bWD, Color(0xFF94A3B8)),
            QuadEdge(c0D, c00, b00, b0D, Color(0xFF64748B))
        )
        edges.forEach { edge ->
            val midDepth = (edge.a.depthOrder + edge.b.depthOrder) / 2f
            if (midDepth >= centerDepth - 0.05f) {
                drawQuad(
                    Offset(edge.a.sx, edge.a.sy),
                    Offset(edge.b.sx, edge.b.sy),
                    Offset(edge.c.sx, edge.c.sy),
                    Offset(edge.d.sx, edge.d.sy),
                    edge.color,
                    borderColor = Color(0xFFCBD5E1),
                    borderWidth = 1.2f
                )
            }
        }
    }

    // Warm Sunlit Cream Tiled Interior Floor (2D & 3D parity!)
    drawQuad(
        Offset(c00.sx, c00.sy),
        Offset(cW0.sx, cW0.sy),
        Offset(cWD.sx, cWD.sy),
        Offset(c0D.sx, c0D.sy),
        fillColor = if (is3D) Color(0xFFDCD2C4) else Color(0xFFE5D7C6),
        borderColor = if (is3D) Color(0xFFF1F5F9) else Color(0xFF9E8A75),
        borderWidth = if (is3D) 2.5f else 7f
    )

    // Subtle 1-meter ceramic tile lines
    val gridColor = if (is3D) Color(0xFFCBBFAD) else Color(0xFFD2C1AD)
    var gx = 0.8f
    while (gx < w - 0.1f) {
        val s = p(gx, 0.004f, 0f)
        val e = p(gx, 0.004f, d)
        drawLine(gridColor, Offset(s.sx, s.sy), Offset(e.sx, e.sy), strokeWidth = 1.2f)
        gx += 0.8f
    }
    var gz = 0.8f
    while (gz < d - 0.1f) {
        val s = p(0f, 0.004f, gz)
        val e = p(w, 0.004f, gz)
        drawLine(gridColor, Offset(s.sx, s.sy), Offset(e.sx, e.sy), strokeWidth = 1.2f)
        gz += 0.8f
    }

    // Center Plush Woven Area Rug
    val rx1 = w * 0.24f
    val rx2 = w * 0.74f
    val rz1 = d * 0.30f
    val rz2 = d * 0.72f
    drawQuad(
        Offset(p(rx1, 0.01f, rz1).sx, p(rx1, 0.01f, rz1).sy),
        Offset(p(rx2, 0.01f, rz1).sx, p(rx2, 0.01f, rz1).sy),
        Offset(p(rx2, 0.01f, rz2).sx, p(rx2, 0.01f, rz2).sy),
        Offset(p(rx1, 0.01f, rz2).sx, p(rx1, 0.01f, rz2).sy),
        fillColor = Color(0xFFCBBBA7),
        borderColor = Color(0xFFAE9C87),
        borderWidth = 1.5f
    )

    // 3D Clean Cutaway Interior Walls (dynamic back-wall culling so rotation works 360°)
    if (is3D) {
        val centerDepth = p(w / 2f, 0f, d / 2f).depthOrder
        val wallSpecs = listOf(
            Triple(p(0f, 0f, 0f), p(w, 0f, 0f), Color(0xFFCFD9E6)) to Pair(p(0f, h, 0f), p(w, h, 0f)),
            Triple(p(w, 0f, 0f), p(w, 0f, d), Color(0xFFBFCBDC)) to Pair(p(w, h, 0f), p(w, h, d)),
            Triple(p(w, 0f, d), p(0f, 0f, d), Color(0xFFCFD9E6)) to Pair(p(w, h, d), p(0f, h, d)),
            Triple(p(0f, 0f, d), p(0f, 0f, 0f), Color(0xFFBFCBDC)) to Pair(p(0f, h, d), p(0f, h, 0f))
        )
        wallSpecs.forEachIndexed { idx, (bot, top) ->
            val midDepth = (bot.first.depthOrder + bot.second.depthOrder) / 2f
            if (midDepth < centerDepth) {
                drawQuad(
                    Offset(bot.first.sx, bot.first.sy),
                    Offset(bot.second.sx, bot.second.sy),
                    Offset(top.second.sx, top.second.sy),
                    Offset(top.first.sx, top.first.sy),
                    fillColor = bot.third,
                    borderColor = Color(0xFFF8FAFC),
                    borderWidth = 2.6f
                )
                // Bright sky-blue bay window + flanking curtains on back wall index 0 (z == 0)
                if (idx == 0 && w >= 2.5f) {
                    val wx1 = w * 0.23f
                    val wx2 = w * 0.56f
                    val wy1 = h * 0.28f
                    val wy2 = h * 0.85f
                    drawQuad(
                        Offset(p(wx1, wy1, 0.01f).sx, p(wx1, wy1, 0.01f).sy),
                        Offset(p(wx2, wy1, 0.01f).sx, p(wx2, wy1, 0.01f).sy),
                        Offset(p(wx2, wy2, 0.01f).sx, p(wx2, wy2, 0.01f).sy),
                        Offset(p(wx1, wy2, 0.01f).sx, p(wx1, wy2, 0.01f).sy),
                        fillColor = Color(0xFF7DD3FC),
                        borderColor = Color(0xFFF8FAFC),
                        borderWidth = 3f
                    )
                    // Left & right curtain panels
                    val cWidth = (wx2 - wx1) * 0.18f
                    drawQuad(
                        Offset(p(wx1, wy1, 0.02f).sx, p(wx1, wy1, 0.02f).sy),
                        Offset(p(wx1 + cWidth, wy1, 0.02f).sx, p(wx1 + cWidth, wy1, 0.02f).sy),
                        Offset(p(wx1 + cWidth, wy2, 0.02f).sx, p(wx1 + cWidth, wy2, 0.02f).sy),
                        Offset(p(wx1, wy2, 0.02f).sx, p(wx1, wy2, 0.02f).sy),
                        fillColor = Color(0xFF8C735B)
                    )
                    drawQuad(
                        Offset(p(wx2 - cWidth, wy1, 0.02f).sx, p(wx2 - cWidth, wy1, 0.02f).sy),
                        Offset(p(wx2, wy1, 0.02f).sx, p(wx2, wy1, 0.02f).sy),
                        Offset(p(wx2, wy2, 0.02f).sx, p(wx2, wy2, 0.02f).sy),
                        Offset(p(wx2 - cWidth, wy2, 0.02f).sx, p(wx2 - cWidth, wy2, 0.02f).sy),
                        fillColor = Color(0xFF8C735B)
                    )
                    // Window vertical & horizontal mullions
                    val wm = (wx1 + wx2) * 0.5f
                    drawLine(
                        Color(0xFFF8FAFC),
                        Offset(p(wm, wy1, 0.015f).sx, p(wm, wy1, 0.015f).sy),
                        Offset(p(wm, wy2, 0.015f).sx, p(wm, wy2, 0.015f).sy),
                        strokeWidth = 2.2f
                    )
                }
                // Warm wooden baseboard strip at floor junction
                drawQuad(
                    Offset(bot.first.sx, bot.first.sy),
                    Offset(bot.second.sx, bot.second.sy),
                    Offset(lerp(bot.second.sx, top.second.sx, 0.055f), lerp(bot.second.sy, top.second.sy, 0.055f)),
                    Offset(lerp(bot.first.sx, top.first.sx, 0.055f), lerp(bot.first.sy, top.first.sy, 0.055f)),
                    fillColor = Color(0xFF94A3B8)
                )
            }
        }
        // Subtle 3D doorway leaf on front-right edge when front edge is visible
        if (w >= 3.0f) {
            val dx1 = w * 0.64f
            val dx2 = w * 0.84f
            val dHeight = h * 0.74f
            drawQuad(
                Offset(p(dx1, 0f, d).sx, p(dx1, 0f, d).sy),
                Offset(p(dx2, 0f, d).sx, p(dx2, 0f, d).sy),
                Offset(p(dx2, dHeight, d).sx, p(dx2, dHeight, d).sy),
                Offset(p(dx1, dHeight, d).sx, p(dx1, dHeight, d).sy),
                fillColor = Color(0xFF7C4E2B).copy(alpha = 0.88f),
                borderColor = Color(0xFF4A2B13),
                borderWidth = 2.5f
            )
            val knobP = p(dx1 + (dx2 - dx1) * 0.16f, dHeight * 0.48f, d)
            drawCircle(color = Color(0xFFE2E8F0), radius = 3.5f, center = Offset(knobP.sx, knobP.sy))
        }
    } else {
        // 2D Blueprint Top Bay Window & Bottom-Right Wooden Door Arc
        val wx1 = w * 0.28f
        val wx2 = w * 0.55f
        val wStart = p(wx1, 0f, 0f)
        val wEnd = p(wx2, 0f, 0f)
        drawLine(Color(0xFF38BDF8), Offset(wStart.sx, wStart.sy), Offset(wEnd.sx, wEnd.sy), strokeWidth = 8f)
        drawLine(Color.White, Offset(wStart.sx, wStart.sy), Offset(wEnd.sx, wEnd.sy), strokeWidth = 2.5f)

        val dX = w * 0.68f
        val dSpan = min(0.85f, w * 0.20f)
        val dStart = p(dX, 0f, d)
        val dLeafEnd = p(dX, 0f, d - dSpan)
        val radiusPx = hypot(dStart.sx - dLeafEnd.sx, dStart.sy - dLeafEnd.sy)
        drawLine(Color(0xFF7C4A26), Offset(dStart.sx, dStart.sy), Offset(dLeafEnd.sx, dLeafEnd.sy), strokeWidth = 6f)
        drawArc(
            color = Color(0xFF9A6842),
            startAngle = -90f,
            sweepAngle = 90f,
            useCenter = false,
            topLeft = Offset(dStart.sx - radiusPx, dStart.sy - radiusPx),
            size = Size(radiusPx * 2f, radiusPx * 2f),
            style = Stroke(width = 2.2f)
        )

        // Exterior Architectural Dimension Rulers ("5.00 m" Top & "4.00 m" Left)
        if (showDimensionRulers) {
            val topY = c00.sy - 20f
            val x1 = c00.sx
            val x2 = cW0.sx
            drawLine(Color(0xFFCBD5E1), Offset(x1, topY), Offset(x2, topY), strokeWidth = 2f)
            drawArrowTip(Offset(x1, topY), Offset(x1 + 10f, topY - 5f), Offset(x1 + 10f, topY + 5f))
            drawArrowTip(Offset(x2, topY), Offset(x2 - 10f, topY - 5f), Offset(x2 - 10f, topY + 5f))
            drawContext.canvas.nativeCanvas.drawText(
                String.format(Locale.US, "%.2f m", w),
                (x1 + x2) * 0.5f,
                topY - 7f,
                rulerTextPaint
            )

            val leftX = c00.sx - 20f
            val y1 = c00.sy
            val y2 = c0D.sy
            drawLine(Color(0xFFCBD5E1), Offset(leftX, y1), Offset(leftX, y2), strokeWidth = 2f)
            drawArrowTip(Offset(leftX, y1), Offset(leftX - 5f, y1 + 10f), Offset(leftX + 5f, y1 + 10f))
            drawArrowTip(Offset(leftX, y2), Offset(leftX - 5f, y2 - 10f), Offset(leftX + 5f, y2 - 10f))
            drawContext.canvas.nativeCanvas.apply {
                save()
                rotate(-90f, leftX - 8f, (y1 + y2) * 0.5f)
                drawText(
                    String.format(Locale.US, "%.2f m", d),
                    leftX - 8f,
                    (y1 + y2) * 0.5f + 4f,
                    rulerTextPaint
                )
                restore()
            }
        }
    }
}

private fun DrawScope.drawArrowTip(tip: Offset, wingA: Offset, wingB: Offset) {
    drawLine(Color(0xFFCBD5E1), tip, wingA, strokeWidth = 2f)
    drawLine(Color(0xFFCBD5E1), tip, wingB, strokeWidth = 2f)
}

private fun DrawScope.drawFurnitureObject(
    item: RoomFurnitureItem,
    dims: RoomDimensions,
    is3D: Boolean,
    yawDeg: Float,
    pitchDeg: Float,
    pxPerMeter: Float,
    originX: Float,
    originY: Float,
    isSelected: Boolean,
    mediaActive: Boolean
) {
    val borderHighlight = if (isSelected) BrandCyan else null
    when (item.type) {
        "bed" -> {
            // 1. Left & right warm wood nightstands + glowing table lamps
            val rotRad = Math.toRadians(item.rotationDeg.toDouble())
            val rxAxisX = cos(rotRad).toFloat()
            val rxAxisZ = sin(rotRad).toFloat()
            val rzAxisX = -sin(rotRad).toFloat()
            val rzAxisZ = cos(rotRad).toFloat()
            val sideOffset = item.widthM * 0.5f + 0.24f
            val backOffset = -item.depthM * 0.36f
            listOf(-sideOffset, +sideOffset).forEach { sx ->
                val nx = item.x + rxAxisX * sx + rzAxisX * backOffset
                val nz = item.z + rxAxisZ * sx + rzAxisZ * backOffset
                if (nx > 0.15f && nx < dims.width - 0.15f && nz > 0.15f && nz < dims.depth - 0.15f) {
                    val stand = item.copy(
                        x = nx, z = nz, y = item.y,
                        widthM = 0.36f, depthM = 0.36f, heightM = 0.42f
                    )
                    drawIsoPrism(
                        stand, dims, is3D, yawDeg, pitchDeg, pxPerMeter, originX, originY,
                        topColor = Color(0xFF8C5B34),
                        sideColorA = Color(0xFF6B4323),
                        sideColorB = Color(0xFF523218)
                    )
                    // Warm golden bedside lamp glow
                    val lampTop = RoomStageProjection.projectToScreen(
                        nx, if (is3D) item.y + 0.56f else item.y, nz,
                        dims, yawDeg, pitchDeg, pxPerMeter, originX, originY
                    )
                    drawCircle(
                        brush = Brush.radialGradient(
                            colors = listOf(Color(0x99FDE047), Color.Transparent),
                            center = Offset(lampTop.sx, lampTop.sy),
                            radius = 22f
                        ),
                        radius = 22f,
                        center = Offset(lampTop.sx, lampTop.sy)
                    )
                    drawCircle(color = Color(0xFFFEF08A), radius = 6f, center = Offset(lampTop.sx, lampTop.sy))
                }
            }

            // 2. Teak bed base frame + thick cream mattress + slate duvet
            drawIsoPrism(
                item.copy(heightM = item.heightM * 0.38f),
                dims, is3D, yawDeg, pitchDeg, pxPerMeter, originX, originY,
                topColor = Color(0xFF7B4E2B),
                sideColorA = Color(0xFF663F20),
                sideColorB = Color(0xFF4D2E15),
                borderOverride = borderHighlight
            )
            drawIsoPrism(
                item.copy(
                    y = item.y + item.heightM * 0.36f,
                    widthM = item.widthM * 0.94f,
                    depthM = item.depthM * 0.94f,
                    heightM = item.heightM * 0.48f
                ),
                dims, is3D, yawDeg, pitchDeg, pxPerMeter, originX, originY,
                topColor = Color(0xFFF8FAFC),
                sideColorA = Color(0xFFE2E8F0),
                sideColorB = Color(0xFFCBD5E1)
            )
            // Folded slate-blue duvet covering lower 65%
            val duvetOff = item.depthM * 0.16f
            drawIsoPrism(
                item.copy(
                    x = item.x + rzAxisX * duvetOff,
                    z = item.z + rzAxisZ * duvetOff,
                    y = item.y + item.heightM * 0.72f,
                    widthM = item.widthM * 0.95f,
                    depthM = item.depthM * 0.62f,
                    heightM = item.heightM * 0.24f
                ),
                dims, is3D, yawDeg, pitchDeg, pxPerMeter, originX, originY,
                topColor = Color(0xFF64748B),
                sideColorA = Color(0xFF475569),
                sideColorB = Color(0xFF334155)
            )
            // Two separate crisp white pillows
            val pGap = item.widthM * 0.23f
            val pDepthOff = -item.depthM * 0.28f
            listOf(-pGap, +pGap).forEach { px ->
                drawIsoPrism(
                    item.copy(
                        x = item.x + rxAxisX * px + rzAxisX * pDepthOff,
                        z = item.z + rxAxisZ * px + rzAxisZ * pDepthOff,
                        y = item.y + item.heightM * 0.85f,
                        widthM = item.widthM * 0.38f,
                        depthM = item.depthM * 0.22f,
                        heightM = 0.12f
                    ),
                    dims, is3D, yawDeg, pitchDeg, pxPerMeter, originX, originY,
                    topColor = Color.White,
                    sideColorA = Color(0xFFE2E8F0),
                    sideColorB = Color(0xFFCBD5E1)
                )
            }
            // Teak headboard
            val headboard = item.copy(
                x = item.x + rzAxisX * (-item.depthM * 0.44f),
                z = item.z + rzAxisZ * (-item.depthM * 0.44f),
                y = item.y + item.heightM * 0.42f,
                depthM = item.depthM * 0.11f,
                heightM = item.heightM * 0.92f
            )
            drawIsoPrism(
                headboard, dims, is3D, yawDeg, pitchDeg, pxPerMeter, originX, originY,
                topColor = Color(0xFF8C5A32),
                sideColorA = Color(0xFF6E4423),
                sideColorB = Color(0xFF523015)
            )
        }
        "sofa" -> {
            drawIsoPrism(
                item.copy(heightM = item.heightM * 0.55f),
                dims, is3D, yawDeg, pitchDeg, pxPerMeter, originX, originY,
                topColor = Color(0xFF94A3B8),
                sideColorA = Color(0xFF475569),
                sideColorB = Color(0xFF334155),
                borderOverride = borderHighlight
            )
            val back = item.copy(
                x = item.x - sin(Math.toRadians(item.rotationDeg.toDouble())).toFloat() * (item.depthM * 0.34f),
                z = item.z + cos(Math.toRadians(item.rotationDeg.toDouble())).toFloat() * (item.depthM * 0.34f),
                y = item.y + item.heightM * 0.48f,
                depthM = item.depthM * 0.28f,
                heightM = item.heightM * 0.52f
            )
            drawIsoPrism(
                back, dims, is3D, yawDeg, pitchDeg, pxPerMeter, originX, originY,
                topColor = Color(0xFF64748B),
                sideColorA = Color(0xFF475569),
                sideColorB = Color(0xFF334155)
            )
        }
        "wardrobe" -> {
            drawIsoPrism(
                item, dims, is3D, yawDeg, pitchDeg, pxPerMeter, originX, originY,
                topColor = Color(0xFF9C6638),
                sideColorA = Color(0xFF7E4F28),
                sideColorB = Color(0xFF663E1E),
                borderOverride = borderHighlight
            )
            if (is3D) {
                // Vertical center door seam & silver handles
                val fSideX = item.x + item.widthM * 0.51f
                val seamBot = RoomStageProjection.projectToScreen(fSideX, item.y + 0.06f, item.z, dims, yawDeg, pitchDeg, pxPerMeter, originX, originY)
                val seamTop = RoomStageProjection.projectToScreen(fSideX, item.y + item.heightM - 0.06f, item.z, dims, yawDeg, pitchDeg, pxPerMeter, originX, originY)
                drawLine(Color(0xFF472910), Offset(seamBot.sx, seamBot.sy), Offset(seamTop.sx, seamTop.sy), strokeWidth = 2.2f)
                val hL = RoomStageProjection.projectToScreen(fSideX, item.y + item.heightM * 0.5f, item.z - 0.10f, dims, yawDeg, pitchDeg, pxPerMeter, originX, originY)
                val hR = RoomStageProjection.projectToScreen(fSideX, item.y + item.heightM * 0.5f, item.z + 0.10f, dims, yawDeg, pitchDeg, pxPerMeter, originX, originY)
                drawCircle(color = Color(0xFFE2E8F0), radius = 3f, center = Offset(hL.sx, hL.sy))
                drawCircle(color = Color(0xFFE2E8F0), radius = 3f, center = Offset(hR.sx, hR.sy))
            }
        }
        "tv_console" -> {
            drawIsoPrism(
                item, dims, is3D, yawDeg, pitchDeg, pxPerMeter, originX, originY,
                topColor = Color(0xFF85542D),
                sideColorA = Color(0xFF6B4121),
                sideColorB = Color(0xFF4F2F16),
                borderOverride = borderHighlight
            )
            // Outer dark TV bezel + vibrant glowing screen
            val tvBezel = item.copy(
                y = item.y + item.heightM + 0.08f,
                widthM = item.widthM * 0.42f,
                depthM = item.depthM * 0.80f,
                heightM = 0.68f
            )
            drawIsoPrism(
                tvBezel, dims, is3D, yawDeg, pitchDeg, pxPerMeter, originX, originY,
                topColor = Color(0xFF0F172A),
                sideColorA = Color(0xFF1E293B),
                sideColorB = Color(0xFF0F172A)
            )
            val tvScreen = tvBezel.copy(
                x = tvBezel.x - 0.03f,
                y = tvBezel.y + 0.05f,
                depthM = tvBezel.depthM * 0.88f,
                heightM = tvBezel.heightM * 0.82f
            )
            drawIsoPrism(
                tvScreen, dims, is3D, yawDeg, pitchDeg, pxPerMeter, originX, originY,
                topColor = Color(0xFF38BDF8),
                sideColorA = if (mediaActive) Color(0xFF38BDF8) else Color(0xFF0284C7),
                sideColorB = if (mediaActive) Color(0xFF60A5FA) else Color(0xFF2563EB)
            )
        }
        "ac_unit" -> {
            drawIsoPrism(
                item, dims, is3D, yawDeg, pitchDeg, pxPerMeter, originX, originY,
                topColor = Color(0xFFF8FAFC),
                sideColorA = Color(0xFFE2E8F0),
                sideColorB = Color(0xFFCBD5E1),
                borderOverride = borderHighlight ?: Color(0xFF94A3B8)
            )
            // Crisp dark vent louver bar & cyan indicator LED
            val v1 = RoomStageProjection.projectToScreen(item.x - item.widthM * 0.4f, item.y + 0.08f, item.z + item.depthM * 0.51f, dims, yawDeg, pitchDeg, pxPerMeter, originX, originY)
            val v2 = RoomStageProjection.projectToScreen(item.x + item.widthM * 0.4f, item.y + 0.08f, item.z + item.depthM * 0.51f, dims, yawDeg, pitchDeg, pxPerMeter, originX, originY)
            drawLine(Color(0xFF334155), Offset(v1.sx, v1.sy), Offset(v2.sx, v2.sy), strokeWidth = 4f)
            drawCircle(color = Color(0xFF38BDF8), radius = 3.2f, center = Offset(v2.sx, v2.sy - 6f))
        }
        "plant" -> {
            val pot = item.copy(heightM = item.heightM * 0.4f)
            drawIsoPrism(
                pot, dims, is3D, yawDeg, pitchDeg, pxPerMeter, originX, originY,
                topColor = Color(0xFFA85734),
                sideColorA = Color(0xFF8C4527),
                sideColorB = Color(0xFF6E351D),
                borderOverride = borderHighlight
            )
            val crownProj = RoomStageProjection.projectToScreen(
                item.x,
                if (is3D) item.y + item.heightM * 0.78f else item.y,
                item.z,
                dims, yawDeg, pitchDeg, pxPerMeter, originX, originY
            )
            val crownRadius = max(10f, min(item.widthM, item.depthM) * pxPerMeter * 0.50f)
            drawCircle(color = Color(0xFF15803D), radius = crownRadius, center = Offset(crownProj.sx, crownProj.sy))
            drawCircle(
                color = Color(0xFF22C55E),
                radius = crownRadius * 0.66f,
                center = Offset(crownProj.sx - crownRadius * 0.16f, crownProj.sy - crownRadius * 0.16f)
            )
        }
        "desk", "table" -> {
            drawIsoPrism(
                item, dims, is3D, yawDeg, pitchDeg, pxPerMeter, originX, originY,
                topColor = Color(0xFF8C623E),
                sideColorA = Color(0xFF6E4B2D),
                sideColorB = Color(0xFF52361F),
                borderOverride = borderHighlight
            )
        }
        else -> {
            drawIsoPrism(
                item, dims, is3D, yawDeg, pitchDeg, pxPerMeter, originX, originY,
                topColor = Color(0xFF3B82F6),
                sideColorA = Color(0xFF2563EB),
                sideColorB = Color(0xFF1D4ED8),
                borderOverride = borderHighlight ?: BrandCyan
            )
        }
    }

    if (isSelected) {
        val footprint = furnitureBaseCorners(item).map { (cx, cz) ->
            val p = RoomStageProjection.projectToScreen(
                cx, item.y, cz, dims, yawDeg, pitchDeg, pxPerMeter, originX, originY
            )
            Offset(p.sx, p.sy)
        }
        val path = Path().apply {
            moveTo(footprint[0].x, footprint[0].y)
            for (i in 1..3) lineTo(footprint[i].x, footprint[i].y)
            close()
        }
        drawPath(
            path = path,
            color = BrandCyan,
            style = Stroke(width = 3f, pathEffect = PathEffect.dashPathEffect(floatArrayOf(9f, 6f)))
        )
    }
}

private fun DrawScope.drawIsoPrism(
    item: RoomFurnitureItem,
    dims: RoomDimensions,
    is3D: Boolean,
    yawDeg: Float,
    pitchDeg: Float,
    pxPerMeter: Float,
    originX: Float,
    originY: Float,
    topColor: Color,
    sideColorA: Color,
    sideColorB: Color,
    borderOverride: Color? = null
) {
    val corners = furnitureBaseCorners(item)
    val yBot = item.y
    val yTop = if (is3D) item.y + item.heightM else item.y

    val botPts = corners.map { (cx, cz) ->
        RoomStageProjection.projectToScreen(cx, yBot, cz, dims, yawDeg, pitchDeg, pxPerMeter, originX, originY)
    }
    val topPts = corners.map { (cx, cz) ->
        RoomStageProjection.projectToScreen(cx, yTop, cz, dims, yawDeg, pitchDeg, pxPerMeter, originX, originY)
    }
    val centerDepth = RoomStageProjection.projectToScreen(
        item.x, yBot, item.z, dims, yawDeg, pitchDeg, pxPerMeter, originX, originY
    ).depthOrder

    if (is3D && item.heightM > 0.02f) {
        for (i in 0 until 4) {
            val j = (i + 1) % 4
            val faceDepth = (botPts[i].depthOrder + botPts[j].depthOrder) / 2f
            if (faceDepth >= centerDepth) {
                val faceColor = if (i % 2 == 0) sideColorA else sideColorB
                drawQuad(
                    Offset(topPts[i].sx, topPts[i].sy),
                    Offset(topPts[j].sx, topPts[j].sy),
                    Offset(botPts[j].sx, botPts[j].sy),
                    Offset(botPts[i].sx, botPts[i].sy),
                    fillColor = faceColor,
                    borderColor = borderOverride ?: faceColor.copy(alpha = 0.85f),
                    borderWidth = if (borderOverride != null) 2f else 1f
                )
            }
        }
    }

    drawQuad(
        Offset(topPts[0].sx, topPts[0].sy),
        Offset(topPts[1].sx, topPts[1].sy),
        Offset(topPts[2].sx, topPts[2].sy),
        Offset(topPts[3].sx, topPts[3].sy),
        fillColor = topColor,
        borderColor = borderOverride ?: topColor.copy(alpha = 0.9f),
        borderWidth = if (borderOverride != null) 2.5f else 1.2f
    )
}

private fun DrawScope.drawQuad(
    p0: Offset,
    p1: Offset,
    p2: Offset,
    p3: Offset,
    fillColor: Color,
    borderColor: Color? = null,
    borderWidth: Float = 1.5f
) {
    val path = Path().apply {
        moveTo(p0.x, p0.y)
        lineTo(p1.x, p1.y)
        lineTo(p2.x, p2.y)
        lineTo(p3.x, p3.y)
        close()
    }
    drawPath(path = path, color = fillColor)
    if (borderColor != null) {
        drawPath(path = path, color = borderColor, style = Stroke(width = borderWidth))
    }
}

private data class QuadEdge(
    val a: RoomStageProjection.ProjectedPoint,
    val b: RoomStageProjection.ProjectedPoint,
    val c: RoomStageProjection.ProjectedPoint,
    val d: RoomStageProjection.ProjectedPoint,
    val color: Color
)

private fun furnitureBaseCorners(item: RoomFurnitureItem): List<Pair<Float, Float>> {
    return listOf(
        cornerPointX(item, -1f, -1f) to cornerPointZ(item, -1f, -1f),
        cornerPointX(item, +1f, -1f) to cornerPointZ(item, +1f, -1f),
        cornerPointX(item, +1f, +1f) to cornerPointZ(item, +1f, +1f),
        cornerPointX(item, -1f, +1f) to cornerPointZ(item, -1f, +1f)
    )
}

private fun cornerPointX(item: RoomFurnitureItem, sxSign: Float, szSign: Float): Float {
    val lx = sxSign * item.widthM * 0.5f
    val lz = szSign * item.depthM * 0.5f
    val rad = item.rotationDeg * (PI / 180.0)
    return item.x + (lx * cos(rad) - lz * sin(rad)).toFloat()
}

private fun cornerPointZ(item: RoomFurnitureItem, sxSign: Float, szSign: Float): Float {
    val lx = sxSign * item.widthM * 0.5f
    val lz = szSign * item.depthM * 0.5f
    val rad = item.rotationDeg * (PI / 180.0)
    return item.z + (lx * sin(rad) + lz * cos(rad)).toFloat()
}

private fun pointInPolygon(pt: Offset, poly: List<Offset>): Boolean {
    if (poly.size < 3) return false
    var inside = false
    var j = poly.lastIndex
    for (i in poly.indices) {
        val xi = poly[i].x
        val yi = poly[i].y
        val xj = poly[j].x
        val yj = poly[j].y
        val intersect = ((yi > pt.y) != (yj > pt.y)) &&
            (pt.x < (xj - xi) * (pt.y - yi) / ((yj - yi).let { if (abs(it) < 0.0001f) 0.0001f else it }) + xi)
        if (intersect) inside = !inside
        j = i
    }
    return inside
}

private fun categoryColor(category: RelayCategory, active: Boolean): Color {
    return when (category) {
        RelayCategory.FAN -> if (active) Color(0xFF38BDF8) else Color(0xFF38BDF8).copy(alpha = 0.72f)
        RelayCategory.LIGHT -> if (active) Color(0xFFFACC15) else Color(0xFFFBBF24).copy(alpha = 0.78f)
        RelayCategory.MEDIA -> if (active) Color(0xFF4ADE80) else BrandBlueLight.copy(alpha = 0.8f)
        RelayCategory.SOCKET -> if (active) Color(0xFF4ADE80) else TextSecondary
        RelayCategory.SENSOR -> if (active) BrandPurple else TextMuted
    }
}
