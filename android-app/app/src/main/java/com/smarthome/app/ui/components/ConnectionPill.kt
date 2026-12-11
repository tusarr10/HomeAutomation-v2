package com.smarthome.app.ui.components

import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Wifi
import androidx.compose.material.icons.filled.WifiOff
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smarthome.app.data.model.ConnectionProfile
import com.smarthome.app.data.model.ConnectionState
import com.smarthome.app.ui.theme.*

@Composable
fun ConnectionPill(
    profile: ConnectionProfile,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val alphaAnim = if (profile.connectionState == ConnectionState.CONNECTING) {
        val infiniteTransition = rememberInfiniteTransition(label = "pulse")
        val animated by infiniteTransition.animateFloat(
            initialValue = 0.4f,
            targetValue = 1f,
            animationSpec = infiniteRepeatable(
                animation = tween(900, easing = LinearEasing),
                repeatMode = RepeatMode.Reverse
            ),
            label = "alpha"
        )
        animated
    } else {
        1f
    }

    val (dotColor, textLabel) = when (profile.connectionState) {
        ConnectionState.CONNECTED_LAN -> Pair(BrandGreen, if (profile.latencyMs >= 0) "LAN • ${profile.latencyMs}ms" else "LAN")
        ConnectionState.CONNECTED_REMOTE -> Pair(BrandBlue, if (profile.latencyMs >= 0) "WAN • ${profile.latencyMs}ms" else "Remote")
        ConnectionState.CONNECTING -> Pair(BrandAmber, "Connecting...")
        ConnectionState.DISCONNECTED -> Pair(BrandRed, "Offline")
        ConnectionState.ERROR -> Pair(BrandRed, "Error")
    }

    Row(
        modifier = modifier
            .clip(RoundedCornerShape(50))
            .background(SurfaceDark.copy(alpha = 0.95f))
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Box(
            modifier = Modifier
                .size(8.dp)
                .clip(CircleShape)
                .background(
                    if (profile.connectionState == ConnectionState.CONNECTING)
                        dotColor.copy(alpha = alphaAnim)
                    else dotColor
                )
        )
        Text(
            text = textLabel,
            color = TextPrimary,
            fontSize = 12.sp,
            fontWeight = FontWeight.Medium
        )
    }
}
