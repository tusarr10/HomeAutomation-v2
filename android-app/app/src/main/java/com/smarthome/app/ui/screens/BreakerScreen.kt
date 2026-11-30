package com.smarthome.app.ui.screens

import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smarthome.app.ui.components.GlassCard
import com.smarthome.app.ui.theme.*
import com.smarthome.app.viewmodel.HomeViewModel

@Composable
fun BreakerScreen(
    viewModel: HomeViewModel,
    onNavigateToAnalytics: () -> Unit,
    onNavigateBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val bootstrap by viewModel.bootstrapState.collectAsState()
    val breaker = bootstrap.breaker
    val scrollState = rememberScrollState()
    val haptic = LocalHapticFeedback.current

    val isClosed = breaker.switchState
    val isOnline = breaker.online
    val animatedContactorColor by animateColorAsState(
        targetValue = if (isClosed) BrandGreen else BrandRed,
        label = "contactorColor"
    )

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BgDark)
            .verticalScroll(scrollState)
            .padding(horizontal = 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        // 1. Top Header with back arrow
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onNavigateBack) {
                Icon(
                    imageVector = Icons.Default.ArrowBack,
                    contentDescription = "Back",
                    tint = TextPrimary
                )
            }
            Spacer(modifier = Modifier.width(8.dp))
            Text(
                text = "Smart Breaker",
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.Bold,
                color = TextPrimary
            )
        }

        Spacer(modifier = Modifier.height(10.dp))

        // 2. Breaker Hardware Banner Card
        GlassCard(
            modifier = Modifier.fillMaxWidth(),
            borderColor = if (isOnline) BrandGreen.copy(alpha = 0.4f) else BrandAmber.copy(alpha = 0.4f),
            backgroundColor = SurfaceDark.copy(alpha = 0.9f),
            contentPadding = PaddingValues(14.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(BrandAmber.copy(alpha = 0.15f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.Bolt,
                        contentDescription = null,
                        tint = BrandAmber,
                        modifier = Modifier.size(24.dp)
                    )
                }

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Wi-Fi Smart Circuit Breaker (Main)",
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = "Direct LAN • Tuya v3.5 Protocol",
                        fontSize = 12.sp,
                        color = TextSecondary
                    )
                }

                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .background(if (isOnline) BrandGreen.copy(alpha = 0.2f) else SwitchOffBg)
                        .padding(horizontal = 8.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = if (isOnline) "ONLINE" else "OFFLINE",
                        color = if (isOnline) BrandGreen else TextMuted,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(20.dp))

        // 3. Hero Contactor Switch Widget (Big glowing circle)
        GlassCard(
            modifier = Modifier.fillMaxWidth(),
            borderColor = animatedContactorColor.copy(alpha = 0.4f),
            backgroundColor = CardDark.copy(alpha = 0.95f),
            contentPadding = PaddingValues(24.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(20.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(70.dp)
                        .clip(CircleShape)
                        .border(3.dp, animatedContactorColor, CircleShape)
                        .background(animatedContactorColor.copy(alpha = 0.15f))
                        .clickable {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            viewModel.switchBreaker(!isClosed)
                        },
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.PowerSettingsNew,
                        contentDescription = "Contactor Toggle",
                        tint = animatedContactorColor,
                        modifier = Modifier.size(34.dp)
                    )
                }

                Column {
                    Text(
                        text = if (isClosed) "CIRCUIT CLOSED" else "CIRCUIT OPEN",
                        fontSize = 17.sp,
                        fontWeight = FontWeight.Bold,
                        color = animatedContactorColor
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = if (isClosed) "(Energized)" else "(Tripped / Safe)",
                        fontSize = 13.sp,
                        color = TextSecondary
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(20.dp))

        // 4. 2x2 Metrology Grid
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            BreakerMetricCard(
                title = "Voltage",
                value = "%.0f V".format(breaker.displayVoltage),
                icon = Icons.Default.Bolt,
                tint = BrandAmber,
                modifier = Modifier.weight(1f)
            )
            BreakerMetricCard(
                title = "Current",
                value = "%.2f A".format(breaker.displayCurrent),
                icon = Icons.Default.Timeline,
                tint = BrandCyan,
                modifier = Modifier.weight(1f)
            )
        }

        Spacer(modifier = Modifier.height(12.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            val powerText = if (breaker.displayPower >= 1000.0) {
                "%.2f kW".format(breaker.displayPower / 1000.0)
            } else {
                "%.0f W".format(breaker.displayPower)
            }

            BreakerMetricCard(
                title = "Power",
                value = powerText,
                icon = Icons.Default.FlashOn,
                tint = BrandGreen,
                modifier = Modifier.weight(1f)
            )
            BreakerMetricCard(
                title = "Total Energy",
                value = "%.1f kWh".format(breaker.displayEnergy),
                icon = Icons.Default.ElectricMeter,
                tint = Color(0xFFA855F7),
                modifier = Modifier.weight(1f)
            )
        }

        Spacer(modifier = Modifier.height(24.dp))

        // 5. Navigation & Setting Options
        Column(
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            BreakerSettingRow(
                title = "Energy Analytics",
                icon = Icons.Default.ShowChart,
                tint = BrandBlue,
                onClick = onNavigateToAnalytics
            )

            BreakerSettingRow(
                title = "Protection Settings",
                icon = Icons.Default.Security,
                tint = BrandAmber,
                onClick = {}
            )

            BreakerSettingRow(
                title = "Auto Countdown (DP 9)",
                icon = Icons.Default.Timer,
                tint = BrandCyan,
                onClick = {}
            )

            BreakerSettingRow(
                title = "Maintenance Lock (DP 40)",
                icon = Icons.Default.Lock,
                tint = BrandRed,
                onClick = {}
            )
        }

        Spacer(modifier = Modifier.height(90.dp))
    }
}
