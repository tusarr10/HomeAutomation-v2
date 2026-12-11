package com.smarthome.app.ui.components

import android.graphics.Paint
import android.graphics.Typeface
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.material.icons.filled.CenterFocusStrong
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Cyclone
import androidx.compose.material.icons.filled.Lightbulb
import androidx.compose.material.icons.filled.Outlet
import androidx.compose.material.icons.filled.Sensors
import androidx.compose.material.icons.filled.Tv
import androidx.compose.material.icons.filled.ZoomIn
import androidx.compose.material.icons.filled.ZoomOut
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.vector.ImageVector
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
import com.smarthome.app.data.model.AppliancePlacement3D
import com.smarthome.app.data.model.RelayCategory
import com.smarthome.app.data.model.RelayModel
import com.smarthome.app.data.model.RoomDimensions
import com.smarthome.app.data.model.RoomFurnitureItem
import com.smarthome.app.data.model.RoomLayoutCodec
import com.smarthome.app.data.model.RoomLayoutState
import com.smarthome.app.data.model.RoomStageProjection
import com.smarthome.app.ui.theme.BrandBlue
import com.smarthome.app.ui.theme.BrandBlueLight
import com.smarthome.app.ui.theme.BrandCyan
import com.smarthome.app.ui.theme.BrandGreen
import com.smarthome.app.ui.theme.BrandPurple
import com.smarthome.app.ui.theme.CardBorder
import com.smarthome.app.ui.theme.CardDark
import com.smarthome.app.ui.theme.SurfaceDark
import com.smarthome.app.ui.theme.SwitchOffBg
import com.smarthome.app.ui.theme.SwitchOffThumb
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

private data class BlueprintApplianceMarker(
    val relay: RelayModel,
    val placement: AppliancePlacement3D,
    val category: RelayCategory,
    val boardIndex: Int,
    val anchorPos: Offset,
    val displayPos: Offset,
    val radiusPx: Float
)

private data class BlueprintFurnitureBox(
    val item: RoomFurnitureItem,
    val corners: List<Offset>,
    val center: Offset,
    val resizeHandle: Offset
)

private enum class BlueprintDragMode {
    NONE,
    PAN,
    MOVE_FURNITURE,
    RESIZE_FURNITURE,
    MOVE_APPLIANCE,
    RESIZE_APPLIANCE
}

/**
 * Commercial-grade architectural 2D Blueprint view with:
 * - Metric scale grid and wall/door/window CAD symbols
 * - Clean dark navy styling matching Section 6
 * - Automatic marker collision avoidance without crowded permanent labels
 * - Pan, pinch-zoom, reset controls, and floating info card on tap
 * - Move and corner resize handles when [isEditMode] is enabled
 */
@Composable
fun RoomBlueprint2DCanvas(
    layoutState: RoomLayoutState,
    relays: List<RelayModel>,
    boardIndexByNodeId: Map<String, Int>,
    isEditMode: Boolean,
    categoryFilter: RelayCategory?,
    selectedItem: StageSelection?,
    onSelectItem: (StageSelection?) -> Unit,
    onMoveFurniture: (String, Float, Float) -> Unit,
    onResizeFurniture: (String, Float, Float) -> Unit,
    onMoveAppliance: (String, Float, Float) -> Unit,
    onResizeAppliance: (String, Float) -> Unit,
    onToggleRelay: (String, Int) -> Unit,
    showOverlaySelectedCard: Boolean = true,
    modifier: Modifier = Modifier
) {
    val dims = layoutState.dimensions
    val density = LocalDensity.current
    var canvasSize by remember { mutableStateOf(IntSize(1, 1)) }

    var zoomScale by remember { mutableFloatStateOf(1.0f) }
    var panOffset by remember { mutableStateOf(Offset.Zero) }

    val wPx = canvasSize.width.toFloat().coerceAtLeast(100f)
    val hPx = canvasSize.height.toFloat().coerceAtLeast(100f)
    val fittedPxPerMeter = min((wPx * 0.76f) / dims.width, (hPx * 0.68f) / dims.depth)
    val pxPerMeter = fittedPxPerMeter * zoomScale.coerceIn(0.65f, 2.6f)
    val originX = wPx * 0.53f + panOffset.x
    val originY = hPx * 0.55f + panOffset.y

    val roomLeftPx = originX - dims.width * 0.5f * pxPerMeter
    val roomRightPx = originX + dims.width * 0.5f * pxPerMeter
    val roomTopPx = originY - dims.depth * 0.5f * pxPerMeter
    val roomBottomPx = originY + dims.depth * 0.5f * pxPerMeter

    val visibleRelays = remember(relays, categoryFilter) {
        if (categoryFilter == null) relays
        else relays.filter { RelayCategory.classify(it) == categoryFilter }
    }

    val furnitureBoxes = remember(layoutState.furniture, dims, pxPerMeter, originX, originY) {
        layoutState.furniture.map { item ->
            val corners = blueprintCorners(item).map { (cx, cz) ->
                Offset(
                    originX + (cx - dims.width * 0.5f) * pxPerMeter,
                    originY + (cz - dims.depth * 0.5f) * pxPerMeter
                )
            }
            val center = Offset(
                originX + (item.x - dims.width * 0.5f) * pxPerMeter,
                originY + (item.z - dims.depth * 0.5f) * pxPerMeter
            )
            val hx = blueprintCornerX(item, +1f, +1f)
            val hz = blueprintCornerZ(item, +1f, +1f)
            val handle = Offset(
                originX + (hx - dims.width * 0.5f) * pxPerMeter,
                originY + (hz - dims.depth * 0.5f) * pxPerMeter
            )
            BlueprintFurnitureBox(item, corners, center, handle)
        }
    }

    val markerBaseRadiusPx = with(density) { 14.dp.toPx() }
    val collisionMinDistPx = with(density) { 36.dp.toPx() }
    val applianceMarkers = remember(
        visibleRelays,
        layoutState.appliances,
        boardIndexByNodeId,
        dims,
        pxPerMeter,
        originX,
        originY
    ) {
        val placements = visibleRelays.mapIndexed { idx, relay ->
            val key = "${relay.resolvedNodeId}:${relay.resolvedChannelId}"
            val placement = layoutState.appliances[key]
                ?: RoomLayoutCodec.defaultAppliancePosition(relay, idx, visibleRelays.size, dims)
            Triple(relay, placement, RoomStageProjection.projectToScreen(
                placement.x, 0f, placement.z, dims, 0f, 90f, pxPerMeter, originX, originY
            ))
        }
        val rawCoords = placements.map { it.third.sx to it.third.sy }
        val resolvedCoords = RoomStageProjection.resolveMarkerCollisions(
            anchors = rawCoords,
            minDistancePx = collisionMinDistPx,
            boundsMinX = roomLeftPx + markerBaseRadiusPx,
            boundsMaxX = roomRightPx - markerBaseRadiusPx,
            boundsMinY = roomTopPx + markerBaseRadiusPx,
            boundsMaxY = roomBottomPx - markerBaseRadiusPx
        )
        placements.mapIndexed { idx, (relay, placement, proj) ->
            BlueprintApplianceMarker(
                relay = relay,
                placement = placement,
                category = RelayCategory.classify(relay),
                boardIndex = boardIndexByNodeId[relay.resolvedNodeId] ?: 1,
                anchorPos = Offset(proj.sx, proj.sy),
                displayPos = Offset(resolvedCoords[idx].first, resolvedCoords[idx].second),
                radiusPx = markerBaseRadiusPx * placement.scale.coerceIn(0.6f, 2.0f)
            )
        }
    }

    val rulerPaint = remember(density) {
        Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.parseColor("#94A3B8")
            textSize = with(density) { 10.5.sp.toPx() }
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
    }
    val furnPaint = remember(density) {
        Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.parseColor("#64748B")
            textSize = with(density) { 8.5.sp.toPx() }
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.NORMAL)
        }
    }

    val latestFurn by rememberUpdatedState(furnitureBoxes)
    val latestApps by rememberUpdatedState(applianceMarkers)
    val latestSel by rememberUpdatedState(selectedItem)
    val latestEdit by rememberUpdatedState(isEditMode)
    val latestPxPerMeter by rememberUpdatedState(pxPerMeter)
    val latestDims by rememberUpdatedState(dims)

    val handleHitPx = with(density) { 26.dp.toPx() }
    val tapSlopPx = with(density) { 8.dp.toPx() }

    Box(
        modifier = modifier
            .onSizeChanged { canvasSize = it }
            .background(Color(0xFF0A101E))
            .pointerInput(Unit) {
                awaitEachGesture {
                    val down = awaitFirstDown(requireUnconsumed = false)
                    val startPos = down.position
                    var movedTotal = 0f
                    var dragMode = BlueprintDragMode.NONE
                    var targetFurnId: String? = null
                    var targetAppKey: String? = null

                    if (latestEdit) {
                        when (val sel = latestSel) {
                            is StageSelection.Furniture -> {
                                val f = latestFurn.find { it.item.id == sel.id }
                                if (f != null && hypot(startPos.x - f.resizeHandle.x, startPos.y - f.resizeHandle.y) <= handleHitPx) {
                                    dragMode = BlueprintDragMode.RESIZE_FURNITURE
                                    targetFurnId = f.item.id
                                }
                            }
                            is StageSelection.Appliance -> {
                                val a = latestApps.find { it.placement.key == sel.key }
                                if (a != null) {
                                    val hx = a.displayPos.x + a.radiusPx * 0.9f
                                    val hy = a.displayPos.y + a.radiusPx * 0.9f
                                    if (hypot(startPos.x - hx, startPos.y - hy) <= handleHitPx) {
                                        dragMode = BlueprintDragMode.RESIZE_APPLIANCE
                                        targetAppKey = a.placement.key
                                    }
                                }
                            }
                            null -> Unit
                        }
                    }

                    if (dragMode == BlueprintDragMode.NONE) {
                        val hitApp = latestApps.asReversed().firstOrNull { app ->
                            hypot(startPos.x - app.displayPos.x, startPos.y - app.displayPos.y) <= app.radiusPx + 14f
                        }
                        if (hitApp != null) {
                            targetAppKey = hitApp.placement.key
                            if (latestEdit) {
                                dragMode = BlueprintDragMode.MOVE_APPLIANCE
                                onSelectItem(StageSelection.Appliance(hitApp.placement.key))
                            }
                        } else if (latestEdit) {
                            val hitFurn = latestFurn.asReversed().firstOrNull { f ->
                                pointInQuad(startPos, f.corners) ||
                                    hypot(startPos.x - f.center.x, startPos.y - f.center.y) <= 28f
                            }
                            if (hitFurn != null) {
                                targetFurnId = hitFurn.item.id
                                dragMode = BlueprintDragMode.MOVE_FURNITURE
                                onSelectItem(StageSelection.Furniture(hitFurn.item.id))
                            } else {
                                dragMode = BlueprintDragMode.PAN
                            }
                        } else {
                            dragMode = BlueprintDragMode.PAN
                        }
                    }

                    var multiTouch = false
                    while (true) {
                        val event = awaitPointerEvent()
                        val pressed = event.changes.filter { it.pressed }
                        if (pressed.isEmpty()) break

                        if (pressed.size >= 2) {
                            multiTouch = true
                            val zoomFactor = event.calculateZoom()
                            val pan = event.calculatePan()
                            if (abs(zoomFactor - 1f) > 0.005f) {
                                zoomScale = (zoomScale * zoomFactor).coerceIn(0.65f, 2.6f)
                            }
                            if (pan != Offset.Zero) {
                                panOffset += pan
                            }
                            event.changes.forEach { if (it.positionChanged()) it.consume() }
                            continue
                        }
                        if (multiTouch) {
                            multiTouch = false
                            continue
                        }

                        val change = pressed.first()
                        val delta = change.position - change.previousPosition
                        movedTotal += hypot(delta.x, delta.y)
                        if (delta != Offset.Zero) {
                            when (dragMode) {
                                BlueprintDragMode.MOVE_FURNITURE -> {
                                    val target = latestFurn.find { it.item.id == targetFurnId }?.item
                                    if (target != null) {
                                        val nx = (target.x + delta.x / latestPxPerMeter).coerceIn(0.2f, latestDims.width - 0.2f)
                                        val nz = (target.z + delta.y / latestPxPerMeter).coerceIn(0.2f, latestDims.depth - 0.2f)
                                        onMoveFurniture(target.id, nx, nz)
                                    }
                                    change.consume()
                                }
                                BlueprintDragMode.RESIZE_FURNITURE -> {
                                    val target = latestFurn.find { it.item.id == targetFurnId }?.item
                                    if (target != null) {
                                        val dxM = delta.x / latestPxPerMeter
                                        val dzM = delta.y / latestPxPerMeter
                                        val rad = Math.toRadians(target.rotationDeg.toDouble())
                                        val c = cos(rad).toFloat()
                                        val s = sin(rad).toFloat()
                                        val localDx = dxM * c + dzM * s
                                        val localDz = -dxM * s + dzM * c
                                        onResizeFurniture(
                                            target.id,
                                            (target.widthM + localDx * 1.4f).coerceIn(0.28f, latestDims.width),
                                            (target.depthM + localDz * 1.4f).coerceIn(0.28f, latestDims.depth)
                                        )
                                    }
                                    change.consume()
                                }
                                BlueprintDragMode.MOVE_APPLIANCE -> {
                                    val app = latestApps.find { it.placement.key == targetAppKey }?.placement
                                    if (app != null) {
                                        val nx = (app.x + delta.x / latestPxPerMeter).coerceIn(0.18f, latestDims.width - 0.18f)
                                        val nz = (app.z + delta.y / latestPxPerMeter).coerceIn(0.18f, latestDims.depth - 0.18f)
                                        onMoveAppliance(app.key, nx, nz)
                                    }
                                    change.consume()
                                }
                                BlueprintDragMode.RESIZE_APPLIANCE -> {
                                    val app = latestApps.find { it.placement.key == targetAppKey }
                                    if (app != null) {
                                        val dNow = hypot(change.position.x - app.displayPos.x, change.position.y - app.displayPos.y)
                                        val newScale = (dNow / (markerBaseRadiusPx * 1.25f)).coerceIn(0.6f, 2.0f)
                                        onResizeAppliance(app.placement.key, newScale)
                                    }
                                    change.consume()
                                }
                                BlueprintDragMode.PAN -> {
                                    panOffset += delta
                                    change.consume()
                                }
                                BlueprintDragMode.NONE -> Unit
                            }
                        }
                    }

                    if (movedTotal < tapSlopPx) {
                        if (targetAppKey != null) {
                            onSelectItem(StageSelection.Appliance(targetAppKey))
                        } else if (latestEdit && targetFurnId == null) {
                            onSelectItem(null)
                        } else if (!latestEdit) {
                            onSelectItem(null)
                        }
                    }
                }
            }
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            // 1. Sub-grid (0.5m) & Major Grid (1.0m)
            drawBlueprintGrid(roomLeftPx, roomTopPx, dims, pxPerMeter)

            // 2. Clean Dark Floor & Double-Line CAD Structural Walls + Window & Door Swing
            drawArchitecturalFloorAndWalls(
                roomLeft = roomLeftPx,
                roomTop = roomTopPx,
                roomRight = roomRightPx,
                roomBottom = roomBottomPx,
                dims = dims,
                rulerPaint = rulerPaint
            )

            // 3. Minimal Architectural Furniture Silhouettes
            furnitureBoxes.forEach { box ->
                val isSelected = isEditMode && selectedItem is StageSelection.Furniture && selectedItem.id == box.item.id
                val path = Path().apply {
                    moveTo(box.corners[0].x, box.corners[0].y)
                    for (i in 1..3) lineTo(box.corners[i].x, box.corners[i].y)
                    close()
                }
                drawPath(path, Color(0xFF162238))
                drawPath(
                    path,
                    color = if (isSelected) BrandBlueLight else Color(0xFF334155),
                    style = Stroke(width = if (isSelected) 3f else 1.8f)
                )
                drawContext.canvas.nativeCanvas.drawText(
                    box.item.label,
                    box.center.x,
                    box.center.y + 4f,
                    furnPaint
                )
                if (isSelected) {
                    drawCircle(color = Color(0xFF0A101E), radius = 12f, center = box.resizeHandle)
                    drawCircle(color = BrandBlueLight, radius = 11f, center = box.resizeHandle, style = Stroke(width = 3f))
                }
            }

            // 4. Subtle Leader Lines (when collision solver nudged a marker away from true metric anchor)
            applianceMarkers.forEach { m ->
                val drift = hypot(m.displayPos.x - m.anchorPos.x, m.displayPos.y - m.anchorPos.y)
                if (drift > 8f) {
                    drawLine(
                        color = Color(0xFF475569),
                        start = m.anchorPos,
                        end = m.displayPos,
                        strokeWidth = 1.4f,
                        pathEffect = PathEffect.dashPathEffect(floatArrayOf(4f, 4f))
                    )
                    drawCircle(color = Color(0xFF64748B), radius = 3f, center = m.anchorPos)
                }

                // Selection halo & Edit corner resize knob
                val isAppSel = selectedItem is StageSelection.Appliance && selectedItem.key == m.placement.key
                if (isAppSel) {
                    drawCircle(
                        color = BrandPurple,
                        radius = m.radiusPx + 6f,
                        center = m.displayPos,
                        style = Stroke(width = 2.5f)
                    )
                    if (isEditMode) {
                        val hPos = Offset(m.displayPos.x + m.radiusPx * 0.9f, m.displayPos.y + m.radiusPx * 0.9f)
                        drawCircle(color = Color(0xFF0A101E), radius = 11f, center = hPos)
                        drawCircle(color = BrandCyan, radius = 10f, center = hPos, style = Stroke(width = 2.8f))
                    }
                }
            }
        }

        // 5. Compact Vector Icon Markers (No permanent crowded labels!)
        applianceMarkers.forEach { m ->
            val isSelected = selectedItem is StageSelection.Appliance && selectedItem.key == m.placement.key
            val active = m.relay.state
            val iconColor = if (active) Color(0xFF22C55E) else Color(0xFF94A3B8)
            val borderColor = when {
                isSelected -> BrandBlueLight
                active -> Color(0xFF22C55E)
                else -> Color(0xFF475569)
            }
            val sizeDp = (28f * m.placement.scale).coerceIn(22f, 46f).dp
            val iconDp = (15f * m.placement.scale).coerceIn(11f, 24f).dp
            val halfPx = with(density) { (sizeDp / 2).toPx() }

            Box(
                modifier = Modifier
                    .offset {
                        IntOffset(
                            (m.displayPos.x - halfPx).roundToInt(),
                            (m.displayPos.y - halfPx).roundToInt()
                        )
                    }
            ) {
                Box(
                    modifier = Modifier
                        .size(sizeDp)
                        .clip(CircleShape)
                        .background(if (active) Color(0xFF102A21) else Color(0xFF121A2B))
                        .border(if (isSelected) 2.dp else 1.4.dp, borderColor, CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = categoryVectorIcon(m.category, m.relay),
                        contentDescription = m.relay.name,
                        tint = iconColor,
                        modifier = Modifier.size(iconDp)
                    )
                }
            }
        }

        // 6. Top-Right Zoom / Reset View Controls
        Row(
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(10.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(Color(0xD90F172A))
                .border(1.dp, CardBorder, RoundedCornerShape(10.dp))
                .padding(horizontal = 4.dp, vertical = 2.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = { zoomScale = (zoomScale - 0.2f).coerceIn(0.65f, 2.6f) }, modifier = Modifier.size(28.dp)) {
                Icon(Icons.Default.ZoomOut, contentDescription = "Zoom Out", tint = TextSecondary, modifier = Modifier.size(16.dp))
            }
            IconButton(onClick = { zoomScale = (zoomScale + 0.2f).coerceIn(0.65f, 2.6f) }, modifier = Modifier.size(28.dp)) {
                Icon(Icons.Default.ZoomIn, contentDescription = "Zoom In", tint = TextSecondary, modifier = Modifier.size(16.dp))
            }
            IconButton(onClick = { zoomScale = 1.0f; panOffset = Offset.Zero }, modifier = Modifier.size(28.dp)) {
                Icon(Icons.Default.CenterFocusStrong, contentDescription = "Reset View", tint = TextSecondary, modifier = Modifier.size(16.dp))
            }
        }

        // 7. Floating Appliance Information Panel (Only shown when an appliance is tapped/selected!)
        val selectedMarker = (selectedItem as? StageSelection.Appliance)?.let { sel ->
            applianceMarkers.find { it.placement.key == sel.key }
        }
        AnimatedVisibility(
            visible = showOverlaySelectedCard && selectedMarker != null,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier
                .align(Alignment.BottomStart)
                .padding(10.dp)
        ) {
            selectedMarker?.let { marker ->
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
                            .background(if (marker.relay.state) Color(0xFF102A21) else SwitchOffBg),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = categoryVectorIcon(marker.category, marker.relay),
                            contentDescription = null,
                            tint = if (marker.relay.state) BrandGreen else TextSecondary,
                            modifier = Modifier.size(17.dp)
                        )
                    }
                    Column(modifier = Modifier.weight(1f, fill = false)) {
                        Text(
                            text = marker.relay.name,
                            color = TextPrimary,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "Board ${marker.boardIndex} • CH${marker.relay.resolvedChannelId} • (${fmt2(marker.placement.x)}, ${fmt2(marker.placement.z)}m)",
                            color = TextSecondary,
                            fontSize = 10.sp
                        )
                    }
                    Switch(
                        checked = marker.relay.state,
                        onCheckedChange = {
                            onToggleRelay(marker.relay.resolvedNodeId, marker.relay.resolvedChannelId)
                        },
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

private fun DrawScope.drawBlueprintGrid(
    left: Float,
    top: Float,
    dims: RoomDimensions,
    pxPerMeter: Float
) {
    val right = left + dims.width * pxPerMeter
    val bottom = top + dims.depth * pxPerMeter
    var x = 0.5f
    while (x < dims.width) {
        val sx = left + x * pxPerMeter
        val major = abs(x - x.roundToInt()) < 0.01f
        drawLine(
            color = if (major) Color(0xFF1E2D4A) else Color(0xFF131D32),
            start = Offset(sx, top),
            end = Offset(sx, bottom),
            strokeWidth = if (major) 1.4f else 0.8f
        )
        x += 0.5f
    }
    var z = 0.5f
    while (z < dims.depth) {
        val sy = top + z * pxPerMeter
        val major = abs(z - z.roundToInt()) < 0.01f
        drawLine(
            color = if (major) Color(0xFF1E2D4A) else Color(0xFF131D32),
            start = Offset(left, sy),
            end = Offset(right, sy),
            strokeWidth = if (major) 1.4f else 0.8f
        )
        z += 0.5f
    }
}

private fun DrawScope.drawArchitecturalFloorAndWalls(
    roomLeft: Float,
    roomTop: Float,
    roomRight: Float,
    roomBottom: Float,
    dims: RoomDimensions,
    rulerPaint: Paint
) {
    val wPx = roomRight - roomLeft
    val hPx = roomBottom - roomTop

    // Floor surface + architectural outer wall thickness
    drawRect(color = Color(0xFF0E1628), topLeft = Offset(roomLeft, roomTop), size = Size(wPx, hPx))
    drawRect(color = Color(0xFF475569), topLeft = Offset(roomLeft, roomTop), size = Size(wPx, hPx), style = Stroke(width = 7f))
    drawRect(color = Color(0xFF94A3B8), topLeft = Offset(roomLeft - 3.5f, roomTop - 3.5f), size = Size(wPx + 7f, hPx + 7f), style = Stroke(width = 1.5f))

    // Architectural Window cutout (top wall 28%..56%)
    val winL = roomLeft + wPx * 0.28f
    val winR = roomLeft + wPx * 0.56f
    drawLine(Color(0xFF0A101E), Offset(winL, roomTop), Offset(winR, roomTop), strokeWidth = 9f)
    drawLine(Color(0xFF38BDF8), Offset(winL, roomTop - 2f), Offset(winR, roomTop - 2f), strokeWidth = 2.2f)
    drawLine(Color(0xFF38BDF8), Offset(winL, roomTop + 2f), Offset(winR, roomTop + 2f), strokeWidth = 2.2f)

    // Architectural Door Swing (bottom wall right side)
    val doorX = roomLeft + wPx * 0.68f
    val doorRadius = min(wPx * 0.20f, 70f)
    drawLine(Color(0xFF0A101E), Offset(doorX, roomBottom), Offset(doorX + doorRadius, roomBottom), strokeWidth = 9f)
    drawLine(Color(0xFF94A3B8), Offset(doorX, roomBottom), Offset(doorX, roomBottom - doorRadius), strokeWidth = 3.5f, cap = StrokeCap.Round)
    drawArc(
        color = Color(0xFF64748B),
        startAngle = -90f,
        sweepAngle = 90f,
        useCenter = false,
        topLeft = Offset(doorX - doorRadius, roomBottom - doorRadius),
        size = Size(doorRadius * 2f, doorRadius * 2f),
        style = Stroke(width = 1.6f, pathEffect = PathEffect.dashPathEffect(floatArrayOf(6f, 5f)))
    )

    // Top Measurement Ruler ("5.00 m")
    val topY = roomTop - 18f
    drawLine(Color(0xFF64748B), Offset(roomLeft, topY), Offset(roomRight, topY), strokeWidth = 1.6f)
    drawLine(Color(0xFF64748B), Offset(roomLeft, topY - 4f), Offset(roomLeft, topY + 4f), strokeWidth = 1.6f)
    drawLine(Color(0xFF64748B), Offset(roomRight, topY - 4f), Offset(roomRight, topY + 4f), strokeWidth = 1.6f)
    drawContext.canvas.nativeCanvas.drawText(
        String.format(Locale.US, "%.2f m", dims.width),
        (roomLeft + roomRight) * 0.5f,
        topY - 6f,
        rulerPaint
    )

    // Left Measurement Ruler ("4.00 m")
    val leftX = roomLeft - 18f
    drawLine(Color(0xFF64748B), Offset(leftX, roomTop), Offset(leftX, roomBottom), strokeWidth = 1.6f)
    drawLine(Color(0xFF64748B), Offset(leftX - 4f, roomTop), Offset(leftX + 4f, roomTop), strokeWidth = 1.6f)
    drawLine(Color(0xFF64748B), Offset(leftX - 4f, roomBottom), Offset(leftX + 4f, roomBottom), strokeWidth = 1.6f)
    drawContext.canvas.nativeCanvas.apply {
        save()
        rotate(-90f, leftX - 7f, (roomTop + roomBottom) * 0.5f)
        drawText(
            String.format(Locale.US, "%.2f m", dims.depth),
            leftX - 7f,
            (roomTop + roomBottom) * 0.5f + 4f,
            rulerPaint
        )
        restore()
    }
}

private fun blueprintCorners(item: RoomFurnitureItem): List<Pair<Float, Float>> = listOf(
    blueprintCornerX(item, -1f, -1f) to blueprintCornerZ(item, -1f, -1f),
    blueprintCornerX(item, +1f, -1f) to blueprintCornerZ(item, +1f, -1f),
    blueprintCornerX(item, +1f, +1f) to blueprintCornerZ(item, +1f, +1f),
    blueprintCornerX(item, -1f, +1f) to blueprintCornerZ(item, -1f, +1f)
)

private fun blueprintCornerX(item: RoomFurnitureItem, sx: Float, sz: Float): Float {
    val lx = sx * item.widthM * 0.5f
    val lz = sz * item.depthM * 0.5f
    val rad = item.rotationDeg * (PI / 180.0)
    return item.x + (lx * cos(rad) - lz * sin(rad)).toFloat()
}

private fun blueprintCornerZ(item: RoomFurnitureItem, sx: Float, sz: Float): Float {
    val lx = sx * item.widthM * 0.5f
    val lz = sz * item.depthM * 0.5f
    val rad = item.rotationDeg * (PI / 180.0)
    return item.z + (lx * sin(rad) + lz * cos(rad)).toFloat()
}

private fun pointInQuad(pt: Offset, poly: List<Offset>): Boolean {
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

fun categoryVectorIcon(category: RelayCategory, relay: RelayModel): ImageVector {
    return when (category) {
        RelayCategory.FAN -> Icons.Default.Cyclone
        RelayCategory.LIGHT -> Icons.Default.Lightbulb
        RelayCategory.MEDIA -> if ((relay.name + (relay.function ?: "")).contains("ac", true)) Icons.Default.AcUnit else Icons.Default.Tv
        RelayCategory.SOCKET -> Icons.Default.Outlet
        RelayCategory.SENSOR -> Icons.Default.Sensors
    }
}

private fun fmt2(v: Float): String = String.format(Locale.US, "%.1f", v)
