package com.smarthome.app.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.draggable
import androidx.compose.foundation.gestures.rememberDraggableState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.PowerSettingsNew
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smarthome.app.ui.theme.*
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

@Composable
fun BreakerSlideToUnlock(
    isBreakerClosed: Boolean, // true = ON / Closed, false = Tripped / OFF
    onTriggerSwitch: (Boolean) -> Unit,
    modifier: Modifier = Modifier
) {
    val haptic = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()
    val density = LocalDensity.current

    val trackHeight = 56.dp
    val thumbSize = 48.dp

    var trackWidthPx by remember { mutableStateOf(0f) }
    val thumbSizePx = with(density) { thumbSize.toPx() }
    val maxDragPx = (trackWidthPx - thumbSizePx - with(density) { 8.dp.toPx() }).coerceAtLeast(0f)

    val offsetX = remember { Animatable(0f) }

    val trackColor = if (isBreakerClosed) BrandRed.copy(alpha = 0.2f) else BrandGreen.copy(alpha = 0.2f)
    val thumbColor = if (isBreakerClosed) BrandRed else BrandGreen
    val labelText = if (isBreakerClosed) "SLIDE TO TRIP BREAKER" else "SLIDE TO CLOSE BREAKER"

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(trackHeight)
            .clip(RoundedCornerShape(28.dp))
            .background(trackColor)
            .padding(4.dp),
        contentAlignment = Alignment.CenterStart
    ) {
        // Track Background Text
        Box(
            modifier = Modifier.fillMaxSize(),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = labelText,
                color = if (isBreakerClosed) BrandRed else BrandGreen,
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 1.sp
            )
        }

        // Draggable Thumb
        Box(
            modifier = Modifier
                .offset { IntOffset(offsetX.value.roundToInt(), 0) }
                .size(thumbSize)
                .clip(CircleShape)
                .background(thumbColor)
                .draggable(
                    orientation = Orientation.Horizontal,
                    state = rememberDraggableState { delta ->
                        scope.launch {
                            val newPos = (offsetX.value + delta).coerceIn(0f, maxDragPx)
                            offsetX.snapTo(newPos)
                        }
                    },
                    onDragStopped = {
                        if (offsetX.value >= maxDragPx * 0.75f) {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            onTriggerSwitch(!isBreakerClosed)
                        }
                        scope.launch {
                            offsetX.animateTo(0f)
                        }
                    }
                ),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = Icons.Default.ChevronRight,
                contentDescription = null,
                tint = BgDark,
                modifier = Modifier.size(28.dp)
            )
        }
    }

    LaunchedEffect(Unit) {
        // Measure parent width on composition
    }
}
