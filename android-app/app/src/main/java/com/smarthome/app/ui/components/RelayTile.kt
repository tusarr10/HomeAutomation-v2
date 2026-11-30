package com.smarthome.app.ui.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smarthome.app.data.model.RelayModel
import com.smarthome.app.ui.theme.*

@Composable
fun RelayTile(
    relay: RelayModel,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier
) {
    val haptic = LocalHapticFeedback.current

    val isOn = relay.state
    val animatedBg by animateColorAsState(
        targetValue = if (isOn) CardDark.copy(alpha = 0.95f) else SurfaceDark.copy(alpha = 0.75f),
        label = "tileBg"
    )
    val animatedBorder by animateColorAsState(
        targetValue = if (isOn) BrandGreen.copy(alpha = 0.7f) else CardBorder.copy(alpha = 0.4f),
        label = "tileBorder"
    )
    val animatedIconBg by animateColorAsState(
        targetValue = if (isOn) BrandGreen else SwitchOffBg,
        label = "iconBg"
    )
    val animatedIconTint by animateColorAsState(
        targetValue = if (isOn) BgDark else TextSecondary,
        label = "iconTint"
    )
    val scaleAnim by animateFloatAsState(
        targetValue = if (isOn) 1.02f else 1.0f,
        animationSpec = spring(dampingRatio = 0.6f, stiffness = 400f),
        label = "scale"
    )

    val iconVector: ImageVector = when (relay.icon?.lowercase() ?: relay.deviceType?.lowercase()) {
        "fan" -> Icons.Default.ModeFanOff
        "ac", "air_conditioner" -> Icons.Default.AcUnit
        "tv", "television" -> Icons.Default.Tv
        "socket", "plug" -> Icons.Default.Power
        "geyser", "heater" -> Icons.Default.Whatshot
        else -> Icons.Default.Lightbulb
    }

    GlassCard(
        modifier = modifier
            .scale(scaleAnim)
            .clickable {
                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                onToggle()
            },
        borderColor = animatedBorder,
        backgroundColor = animatedBg,
        cornerRadius = 20.dp,
        contentPadding = PaddingValues(16.dp)
    ) {
        Column(
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // Top Row: Icon + State Toggle Pill
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(44.dp)
                        .clip(CircleShape)
                        .background(animatedIconBg),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = iconVector,
                        contentDescription = null,
                        tint = animatedIconTint,
                        modifier = Modifier.size(24.dp)
                    )
                }

                // Switch Pill Indicator
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (isOn) BrandGreenGlow else CardBorder.copy(alpha = 0.25f))
                        .padding(horizontal = 10.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = if (isOn) "ON" else "OFF",
                        color = if (isOn) BrandGreen else TextMuted,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 0.5.sp
                    )
                }
            }

            Spacer(modifier = Modifier.height(20.dp))

            // Bottom Labels: Name and Room
            Column {
                Text(
                    text = relay.name,
                    color = TextPrimary,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = relay.room,
                    color = TextSecondary,
                    fontSize = 12.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}
