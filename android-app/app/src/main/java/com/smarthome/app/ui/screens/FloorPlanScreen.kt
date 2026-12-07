package com.smarthome.app.ui.screens

import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smarthome.app.ui.theme.*
import com.smarthome.app.viewmodel.HomeViewModel

@Composable
fun FloorPlanScreen(
    roomName: String,
    viewModel: HomeViewModel,
    onNavigateBack: () -> Unit,
    onNavigateToDevices: () -> Unit = {},
    modifier: Modifier = Modifier
) {
    val bootstrap by viewModel.bootstrapState.collectAsState()
    var viewMode by remember { mutableStateOf("2D Blueprint") }
    var showLabels by remember { mutableStateOf(true) }
    val haptic = LocalHapticFeedback.current

    val roomRelays = bootstrap.relays.filter {
        it.room.equals(roomName, ignoreCase = true)
    }

    val is3D = viewMode == "3D View"
    val tiltAngle by animateFloatAsState(
        targetValue = if (is3D) 32f else 0f,
        animationSpec = tween(500),
        label = "tilt3d"
    )
    val scaleFactor by animateFloatAsState(
        targetValue = if (is3D) 0.90f else 1.0f,
        animationSpec = tween(500),
        label = "scale3d"
    )

    val infiniteTransition = rememberInfiniteTransition(label = "blueprint")
    val pulseGlow by infiniteTransition.animateFloat(
        initialValue = 0.35f,
        targetValue = 0.85f,
        animationSpec = infiniteRepeatable(
            animation = tween(1200, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "pulse"
    )

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BgDark)
            .padding(16.dp)
    ) {
        // 1. Top Header
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                IconButton(onClick = onNavigateBack) {
                    Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                }
                Column {
                    Text(
                        text = roomName,
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                    Text(
                        text = "${roomRelays.count { it.state }} of ${roomRelays.size} Active",
                        fontSize = 11.sp,
                        color = BrandGreen
                    )
                }
            }

            IconButton(onClick = { viewModel.refresh() }) {
                Icon(Icons.Default.Refresh, contentDescription = "Sync", tint = TextSecondary)
            }
        }

        Spacer(modifier = Modifier.height(10.dp))

        // 2. View Mode Toggle: [ 2D Blueprint | 3D View ]
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(40.dp)
                .clip(RoundedCornerShape(20.dp))
                .background(SurfaceDark)
                .padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            listOf("2D Blueprint", "3D View").forEach { mode ->
                val isSelected = viewMode == mode
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .clip(RoundedCornerShape(16.dp))
                        .background(if (isSelected) BrandBlue else Color.Transparent)
                        .clickable { viewMode = mode },
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = mode,
                        fontSize = 12.sp,
                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                        color = if (isSelected) Color.White else TextMuted
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(16.dp))

        // 3. Interactive 2D/3D Architectural Blueprint Canvas
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .graphicsLayer {
                    rotationX = tiltAngle
                    scaleX = scaleFactor
                    scaleY = scaleFactor
                    cameraDistance = 12f * density
                }
                .clip(RoundedCornerShape(24.dp))
                .border(1.dp, CardBorder.copy(alpha = 0.6f), RoundedCornerShape(24.dp))
                .background(Color(0xFF070B14))
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                val w = size.width
                val h = size.height

                // Blueprint Grid lines
                val gridSpacing = 28.dp.toPx()
                var x = 0f
                while (x < w) {
                    drawLine(Color(0xFF131D2E), Offset(x, 0f), Offset(x, h), strokeWidth = 1f)
                    x += gridSpacing
                }
                var y = 0f
                while (y < h) {
                    drawLine(Color(0xFF131D2E), Offset(0f, y), Offset(w, y), strokeWidth = 1f)
                    y += gridSpacing
                }

                // Outer Wall Border
                val wallMargin = 16.dp.toPx()
                val wallThickness = 5.dp.toPx()
                drawRoundRect(
                    color = Color(0xFF1E3A8A),
                    topLeft = Offset(wallMargin, wallMargin + 26.dp.toPx()),
                    size = Size(w - 2 * wallMargin, h - 2 * wallMargin - 26.dp.toPx()),
                    cornerRadius = CornerRadius(16f, 16f),
                    style = Stroke(width = wallThickness)
                )

                // Bay Window at Top
                drawRoundRect(
                    color = BrandCyan,
                    topLeft = Offset(w * 0.3f, wallMargin + 8.dp.toPx()),
                    size = Size(w * 0.4f, 22.dp.toPx()),
                    cornerRadius = CornerRadius(12f, 12f),
                    style = Stroke(width = 3.dp.toPx())
                )

                // Left Wall: TV
                drawRoundRect(
                    color = BrandBlueLight,
                    topLeft = Offset(wallMargin + 4.dp.toPx(), h * 0.35f),
                    size = Size(10.dp.toPx(), h * 0.24f),
                    cornerRadius = CornerRadius(4f, 4f)
                )

                // Center Modular Sofa
                drawRoundRect(
                    color = Color(0xFF1E293B),
                    topLeft = Offset(w * 0.25f, h * 0.56f),
                    size = Size(w * 0.5f, 46.dp.toPx()),
                    cornerRadius = CornerRadius(8f, 8f)
                )
                drawRoundRect(
                    color = CardBorder,
                    topLeft = Offset(w * 0.25f, h * 0.56f),
                    size = Size(w * 0.5f, 46.dp.toPx()),
                    cornerRadius = CornerRadius(8f, 8f),
                    style = Stroke(width = 1.5.dp.toPx())
                )

                // Coffee Table
                drawRoundRect(
                    color = Color(0xFF111827),
                    topLeft = Offset(w * 0.35f, h * 0.44f),
                    size = Size(w * 0.3f, 28.dp.toPx()),
                    cornerRadius = CornerRadius(6f, 6f)
                )

                // Bottom Right Door Swing Path
                val doorX = w - wallMargin - 40.dp.toPx()
                val doorY = h - wallMargin - 10.dp.toPx()
                drawArc(
                    color = BrandAmber.copy(alpha = 0.55f),
                    startAngle = 180f,
                    sweepAngle = 90f,
                    useCenter = false,
                    topLeft = Offset(doorX - 40.dp.toPx(), doorY - 40.dp.toPx()),
                    size = Size(80.dp.toPx(), 80.dp.toPx()),
                    style = Stroke(
                        width = 1.5.dp.toPx(),
                        pathEffect = PathEffect.dashPathEffect(floatArrayOf(10f, 10f), 0f)
                    )
                )
                drawLine(BrandAmber, Offset(doorX, doorY), Offset(doorX, doorY - 40.dp.toPx()), strokeWidth = 3.dp.toPx())
            }

            // Bay Window Label
            Box(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .padding(top = 14.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(BrandCyan.copy(alpha = 0.2f))
                    .padding(horizontal = 10.dp, vertical = 3.dp)
            ) {
                Text("Bay Window", fontSize = 10.sp, color = BrandCyan, fontWeight = FontWeight.Bold)
            }

            if (showLabels) {
                Box(modifier = Modifier.align(Alignment.CenterStart).padding(start = 22.dp)) {
                    Text("TV", fontSize = 9.sp, color = BrandBlueLight, fontWeight = FontWeight.Bold)
                }
                Box(modifier = Modifier.align(Alignment.Center).offset(y = (-24).dp)) {
                    Text("Coffee Table", fontSize = 10.sp, color = TextMuted)
                }
                Box(modifier = Modifier.align(Alignment.Center).offset(y = (32).dp)) {
                    Text("Sofa", fontSize = 11.sp, color = TextSecondary, fontWeight = FontWeight.Medium)
                }
            }

            Box(
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(end = 24.dp, bottom = 20.dp)
                    .clip(RoundedCornerShape(6.dp))
                    .background(BrandAmber.copy(alpha = 0.2f))
                    .padding(horizontal = 8.dp, vertical = 2.dp)
            ) {
                Text("DOOR", fontSize = 9.sp, color = BrandAmber, fontWeight = FontWeight.Bold)
            }

            // Dynamically place all relays in this room on the blueprint
            val pinPositions = listOf(
                Pair(-60.dp, (-115).dp),
                Pair(65.dp, (-115).dp),
                Pair(0.dp, (-15).dp),
                Pair((-80).dp, 75.dp),
                Pair(50.dp, 75.dp),
                Pair(0.dp, 125.dp)
            )

            roomRelays.take(pinPositions.size).forEachIndexed { idx, relay ->
                val (ox, oy) = pinPositions[idx]
                val pinColor = when (relay.deviceType) {
                    "fan" -> BrandBlueLight
                    "tv" -> BrandCyan
                    "socket" -> BrandGreen
                    else -> BrandAmber
                }
                BlueprintInteractivePin(
                    label = if (showLabels) "CH${relay.channelId}\n${relay.name}" else "CH${relay.channelId}",
                    active = relay.state,
                    color = pinColor,
                    pulse = pulseGlow,
                    onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                        viewModel.toggleRelay(relay.nodeId, relay.channelId)
                    },
                    modifier = Modifier
                        .align(Alignment.Center)
                        .offset(x = ox, y = oy)
                )
            }

            if (roomRelays.isEmpty()) {
                Box(
                    modifier = Modifier
                        .align(Alignment.Center)
                        .clip(RoundedCornerShape(12.dp))
                        .background(SurfaceDark.copy(alpha = 0.92f))
                        .padding(16.dp)
                ) {
                    Text("No Relays Assigned to $roomName", color = TextMuted, fontSize = 12.sp)
                }
            }
        }

        Spacer(modifier = Modifier.height(14.dp))

        // 4. Bottom Blueprint Toolbar: [ Devices | Toggle Labels | All OFF | View ]
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(56.dp)
                .clip(RoundedCornerShape(28.dp))
                .background(SurfaceDark)
                .padding(horizontal = 16.dp),
            horizontalArrangement = Arrangement.SpaceAround,
            verticalAlignment = Alignment.CenterVertically
        ) {
            BlueprintToolAction(icon = Icons.Default.Devices, label = "Devices", onClick = onNavigateToDevices)
            BlueprintToolAction(icon = Icons.Default.PowerOff, label = "All OFF", onClick = {
                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                viewModel.batchRoom(roomName, false)
            })
            BlueprintToolAction(icon = Icons.Default.PowerSettingsNew, label = "All ON", onClick = {
                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                viewModel.batchRoom(roomName, true)
            })
            BlueprintToolAction(
                icon = if (showLabels) Icons.Default.Visibility else Icons.Default.VisibilityOff,
                label = "Labels",
                onClick = { showLabels = !showLabels }
            )
        }
    }
}

@Composable
fun BlueprintInteractivePin(
    label: String,
    active: Boolean,
    color: Color,
    pulse: Float,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier.clickable(onClick = onClick),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Box(
            modifier = Modifier
                .size(40.dp)
                .clip(CircleShape)
                .background(if (active) color.copy(alpha = pulse * 0.42f) else SwitchOffBg)
                .border(2.dp, if (active) color else CardBorder, CircleShape),
            contentAlignment = Alignment.Center
        ) {
            Box(
                modifier = Modifier
                    .size(16.dp)
                    .clip(CircleShape)
                    .background(if (active) color else TextMuted)
            )
        }
        Spacer(modifier = Modifier.height(3.dp))
        Text(
            text = label,
            fontSize = 9.sp,
            color = if (active) color else TextMuted,
            fontWeight = FontWeight.Bold,
            lineHeight = 11.sp,
            textAlign = TextAlign.Center
        )
    }
}

@Composable
fun BlueprintToolAction(
    icon: ImageVector,
    label: String,
    onClick: () -> Unit
) {
    Column(
        modifier = Modifier
            .clip(RoundedCornerShape(10.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 4.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Icon(imageVector = icon, contentDescription = label, tint = TextSecondary, modifier = Modifier.size(20.dp))
        Text(text = label, fontSize = 10.sp, color = TextMuted)
    }
}
