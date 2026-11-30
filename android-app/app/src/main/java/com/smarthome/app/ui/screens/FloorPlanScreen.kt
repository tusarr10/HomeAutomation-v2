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
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smarthome.app.ui.components.GlassCard
import com.smarthome.app.ui.theme.*
import com.smarthome.app.viewmodel.HomeViewModel

@Composable
fun FloorPlanScreen(
    roomName: String,
    viewModel: HomeViewModel,
    onNavigateBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val bootstrap by viewModel.bootstrapState.collectAsState()
    var viewMode by remember { mutableStateOf("2D Blueprint") }
    val haptic = LocalHapticFeedback.current

    // Real relays in this room
    val roomRelays = bootstrap.relays.filter {
        it.room.equals(roomName, ignoreCase = true)
    }

    val infiniteTransition = rememberInfiniteTransition(label = "blueprint")
    val pulseGlow by infiniteTransition.animateFloat(
        initialValue = 0.3f,
        targetValue = 0.8f,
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
                    Icon(
                        imageVector = Icons.Default.ArrowBack,
                        contentDescription = "Back",
                        tint = TextPrimary
                    )
                }
                Text(
                    text = "$roomName Blueprint",
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary
                )
            }

            IconButton(onClick = {}) {
                Icon(
                    imageVector = Icons.Default.Search,
                    contentDescription = "Search",
                    tint = TextSecondary
                )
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

        // 3. Interactive Blueprint Canvas
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .border(1.dp, CardBorder.copy(alpha = 0.5f), RoundedCornerShape(24.dp))
                .background(Color(0xFF070B14))
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                val w = size.width
                val h = size.height

                // Blueprint Grid lines
                val gridSpacing = 30.dp.toPx()
                var x = 0f
                while (x < w) {
                    drawLine(
                        color = Color(0xFF131D2E),
                        start = Offset(x, 0f),
                        end = Offset(x, h),
                        strokeWidth = 1f
                    )
                    x += gridSpacing
                }
                var y = 0f
                while (y < h) {
                    drawLine(
                        color = Color(0xFF131D2E),
                        start = Offset(0f, y),
                        end = Offset(w, y),
                        strokeWidth = 1f
                    )
                    y += gridSpacing
                }

                // Outer Wall Border
                val wallMargin = 16.dp.toPx()
                val wallThickness = 6.dp.toPx()
                drawRoundRect(
                    color = Color(0xFF1E3A8A),
                    topLeft = Offset(wallMargin, wallMargin + 30.dp.toPx()),
                    size = Size(w - 2 * wallMargin, h - 2 * wallMargin - 30.dp.toPx()),
                    cornerRadius = CornerRadius(16f, 16f),
                    style = Stroke(width = wallThickness)
                )

                // Bay Window at Top
                drawRoundRect(
                    color = BrandCyan,
                    topLeft = Offset(w * 0.3f, wallMargin + 10.dp.toPx()),
                    size = Size(w * 0.4f, 24.dp.toPx()),
                    cornerRadius = CornerRadius(12f, 12f),
                    style = Stroke(width = 3.dp.toPx())
                )

                // Left Wall: Smart TV
                drawRoundRect(
                    color = Color(0xFF3B82F6),
                    topLeft = Offset(wallMargin + 4.dp.toPx(), h * 0.3f),
                    size = Size(12.dp.toPx(), h * 0.25f),
                    cornerRadius = CornerRadius(4f, 4f)
                )

                // Center Modular Sofa
                drawRoundRect(
                    color = Color(0xFF1E293B),
                    topLeft = Offset(w * 0.25f, h * 0.48f),
                    size = Size(w * 0.5f, 50.dp.toPx()),
                    cornerRadius = CornerRadius(8f, 8f)
                )
                drawRoundRect(
                    color = CardBorder,
                    topLeft = Offset(w * 0.25f, h * 0.48f),
                    size = Size(w * 0.5f, 50.dp.toPx()),
                    cornerRadius = CornerRadius(8f, 8f),
                    style = Stroke(width = 1.5.dp.toPx())
                )

                // Coffee Table
                drawRoundRect(
                    color = Color(0xFF111827),
                    topLeft = Offset(w * 0.35f, h * 0.38f),
                    size = Size(w * 0.3f, 30.dp.toPx()),
                    cornerRadius = CornerRadius(6f, 6f)
                )

                // Bottom Right Door Swing Path
                val doorX = w - wallMargin - 40.dp.toPx()
                val doorY = h - wallMargin - 10.dp.toPx()
                drawArc(
                    color = BrandAmber.copy(alpha = 0.5f),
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
                drawLine(
                    color = BrandAmber,
                    start = Offset(doorX, doorY),
                    end = Offset(doorX, doorY - 40.dp.toPx()),
                    strokeWidth = 3.dp.toPx()
                )
            }

            // Bay Window Badge Label
            Box(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .padding(top = 18.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(BrandCyan.copy(alpha = 0.2f))
                    .padding(horizontal = 10.dp, vertical = 3.dp)
            ) {
                Text("Bay Window", fontSize = 10.sp, color = BrandCyan, fontWeight = FontWeight.Bold)
            }

            // Smart TV Label on left wall
            Box(
                modifier = Modifier
                    .align(Alignment.CenterStart)
                    .padding(start = 20.dp)
            ) {
                Text("SMART TV", fontSize = 9.sp, color = BrandBlue, fontWeight = FontWeight.Bold)
            }

            // Coffee Table Label
            Box(
                modifier = Modifier
                    .align(Alignment.Center)
                    .offset(y = (-55).dp)
            ) {
                Text("Coffee Table", fontSize = 10.sp, color = TextMuted)
            }

            // Modular Sofa Label
            Box(
                modifier = Modifier
                    .align(Alignment.Center)
                    .offset(y = (5).dp)
            ) {
                Text("Modular Sofa", fontSize = 11.sp, color = TextSecondary, fontWeight = FontWeight.Medium)
            }

            // Door Badge Label
            Box(
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(end = 24.dp, bottom = 22.dp)
                    .clip(RoundedCornerShape(6.dp))
                    .background(BrandAmber.copy(alpha = 0.2f))
                    .padding(horizontal = 8.dp, vertical = 2.dp)
            ) {
                Text("DOOR", fontSize = 9.sp, color = BrandAmber, fontWeight = FontWeight.Bold)
            }

            // Dynamically bind up to 3 real relays to blueprint positions
            if (roomRelays.isNotEmpty()) {
                val relay1 = roomRelays[0]
                BlueprintInteractivePin(
                    label = "CH${relay1.channelId}\n${relay1.name}",
                    active = relay1.state,
                    color = BrandAmber,
                    pulse = pulseGlow,
                    onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                        viewModel.toggleRelay(relay1.nodeId, relay1.channelId)
                    },
                    modifier = Modifier
                        .align(Alignment.Center)
                        .offset(x = (-40).dp, y = (-95).dp)
                )
            }

            if (roomRelays.size > 1) {
                val relay2 = roomRelays[1]
                BlueprintInteractivePin(
                    label = "CH${relay2.channelId}\n${relay2.name}",
                    active = relay2.state,
                    color = BrandBlue,
                    pulse = pulseGlow,
                    onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                        viewModel.toggleRelay(relay2.nodeId, relay2.channelId)
                    },
                    modifier = Modifier
                        .align(Alignment.Center)
                        .offset(x = (80).dp, y = (-95).dp)
                )
            }

            if (roomRelays.size > 2) {
                val relay3 = roomRelays[2]
                BlueprintInteractivePin(
                    label = "CH${relay3.channelId}\n${relay3.name}",
                    active = relay3.state,
                    color = BrandGreen,
                    pulse = pulseGlow,
                    onClick = {
                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                        viewModel.toggleRelay(relay3.nodeId, relay3.channelId)
                    },
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .offset(y = (-55).dp)
                )
            }

            if (roomRelays.isEmpty()) {
                Box(
                    modifier = Modifier
                        .align(Alignment.Center)
                        .clip(RoundedCornerShape(12.dp))
                        .background(SurfaceDark.copy(alpha = 0.9f))
                        .padding(16.dp)
                ) {
                    Text(
                        text = "No Relays Assigned to $roomName",
                        color = TextMuted,
                        fontSize = 12.sp
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(14.dp))

        // 4. Bottom Blueprint Toolbar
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
            BlueprintToolAction(icon = Icons.Default.Devices, label = "Devices", onClick = {})
            BlueprintToolAction(icon = Icons.Default.Edit, label = "Edit", onClick = {})
            BlueprintToolAction(icon = Icons.Default.PinDrop, label = "Assign", onClick = {})
            BlueprintToolAction(icon = Icons.Default.Visibility, label = "View", onClick = {})
        }

        Spacer(modifier = Modifier.height(8.dp))
    }
}
