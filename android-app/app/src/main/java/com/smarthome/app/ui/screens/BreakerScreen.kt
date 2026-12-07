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
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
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

    var showProtectionDialog by remember { mutableStateOf(false) }
    var showCountdownDialog by remember { mutableStateOf(false) }
    var countdownMinutesInput by remember { mutableStateOf("15") }

    LaunchedEffect(Unit) {
        viewModel.refreshBreaker()
    }

    val isClosed = breaker.switchState
    val isOnline = breaker.online
    val animatedContactorColor by animateColorAsState(
        targetValue = if (isClosed) BrandGreen else BrandRed,
        label = "contactorColor"
    )

    val activeAlarms = breaker.faults.filterValues { it }.keys.toList()

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BgDark)
            .verticalScroll(scrollState)
            .padding(horizontal = 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        // 1. Top Header with back arrow & live refresh
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 12.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onNavigateBack) {
                    Icon(
                        imageVector = Icons.Default.ArrowBack,
                        contentDescription = "Back",
                        tint = TextPrimary
                    )
                }
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = "Smart Breaker",
                    style = MaterialTheme.typography.headlineMedium,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary
                )
            }

            IconButton(onClick = { viewModel.refreshBreaker() }) {
                Icon(
                    imageVector = Icons.Default.Refresh,
                    contentDescription = "Refresh Breaker",
                    tint = TextSecondary
                )
            }
        }

        // 2. Breaker Hardware Banner Card
        GlassCard(
            modifier = Modifier.fillMaxWidth(),
            borderColor = if (isOnline) BrandGreen.copy(alpha = 0.4f) else BrandAmber.copy(alpha = 0.4f),
            backgroundColor = SurfaceDark.copy(alpha = 0.95f),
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
                        .background(BrandAmber.copy(alpha = 0.16f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.Bolt,
                        contentDescription = null,
                        tint = BrandAmber,
                        modifier = Modifier.size(22.dp)
                    )
                }

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = breaker.deviceName.ifBlank { "Wi-Fi Smart Circuit Breaker (Main)" },
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = "${breaker.ipAddress.ifBlank { "192.168.1.25" }} • Model: ${breaker.modelStr.ifBlank { "Tuya v3.5" }}",
                        fontSize = 12.sp,
                        color = TextSecondary
                    )
                }

                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .background(if (isOnline) BrandGreenGlow else SwitchOffBg)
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

        Spacer(modifier = Modifier.height(14.dp))

        // 3. Hero Contactor Switch Widget
        GlassCard(
            modifier = Modifier.fillMaxWidth(),
            borderColor = animatedContactorColor.copy(alpha = 0.45f),
            backgroundColor = CardDark.copy(alpha = 0.95f),
            contentPadding = PaddingValues(20.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(18.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(64.dp)
                        .clip(CircleShape)
                        .border(3.dp, animatedContactorColor, CircleShape)
                        .background(animatedContactorColor.copy(alpha = 0.16f))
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
                        modifier = Modifier.size(32.dp)
                    )
                }

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = if (isClosed) "CIRCUIT CLOSED" else "CIRCUIT OPEN",
                        fontSize = 17.sp,
                        fontWeight = FontWeight.Bold,
                        color = animatedContactorColor
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = if (isClosed) "(Energized • Tap circle to trip)" else "(Tripped / Safe • Tap to close)",
                        fontSize = 12.sp,
                        color = TextSecondary
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(14.dp))

        // Faults / Safety Alarm Strip
        GlassCard(
            modifier = Modifier.fillMaxWidth(),
            borderColor = if (breaker.hasAlarm || activeAlarms.isNotEmpty()) BrandRed.copy(alpha = 0.6f) else BrandGreen.copy(alpha = 0.35f),
            backgroundColor = if (breaker.hasAlarm || activeAlarms.isNotEmpty()) BrandRed.copy(alpha = 0.12f) else SurfaceDark.copy(alpha = 0.9f),
            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(
                        imageVector = if (breaker.hasAlarm || activeAlarms.isNotEmpty()) Icons.Default.Warning else Icons.Default.VerifiedUser,
                        contentDescription = null,
                        tint = if (breaker.hasAlarm || activeAlarms.isNotEmpty()) BrandRed else BrandGreen,
                        modifier = Modifier.size(18.dp)
                    )
                    Text(
                        text = if (activeAlarms.isNotEmpty()) "ALARM: ${activeAlarms.joinToString()}" else "Protection Status: Normal (No Faults)",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (activeAlarms.isNotEmpty()) BrandRed else TextPrimary
                    )
                }
                Text(
                    text = if (breaker.autoRecloseEnabled) "Auto-Reclose ON" else "Manual",
                    fontSize = 11.sp,
                    color = BrandCyan,
                    fontWeight = FontWeight.Medium
                )
            }
        }

        Spacer(modifier = Modifier.height(14.dp))

        // 4. Primary 2x2 Metrology Grid
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            BreakerMetricCard(
                title = "Voltage",
                value = "%.1f V".format(breaker.displayVoltage),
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
                title = "Active Power (${"%.0f".format(breaker.apparentPowerVa)} VA)",
                value = powerText,
                icon = Icons.Default.FlashOn,
                tint = BrandGreen,
                modifier = Modifier.weight(1f)
            )
            BreakerMetricCard(
                title = "Total Energy",
                value = "%.2f kWh".format(breaker.displayEnergy),
                icon = Icons.Default.ElectricMeter,
                tint = BrandPurple,
                modifier = Modifier.weight(1f)
            )
        }

        Spacer(modifier = Modifier.height(12.dp))

        // 5. Secondary Safety & Quality Metrology Grid (Earth Leakage, Power Factor, Frequency, Temperature)
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            BreakerMetricCard(
                title = "Earth Leakage (Max ${"%.0f".format(breaker.leakageThresholdMa)}mA)",
                value = "%.1f mA".format(breaker.displayLeakage),
                icon = Icons.Default.WaterDrop,
                tint = if (breaker.displayLeakage > breaker.leakageThresholdMa * 0.7) BrandRed else BrandCyan,
                modifier = Modifier.weight(1f)
            )
            BreakerMetricCard(
                title = "Power Factor",
                value = "%.2f".format(breaker.powerFactor),
                icon = Icons.Default.Speed,
                tint = BrandBlueLight,
                modifier = Modifier.weight(1f)
            )
        }

        Spacer(modifier = Modifier.height(12.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            BreakerMetricCard(
                title = "Grid Frequency",
                value = "%.1f Hz".format(breaker.displayFrequency),
                icon = Icons.Default.Waves,
                tint = BrandGreen,
                modifier = Modifier.weight(1f)
            )
            BreakerMetricCard(
                title = "Breaker Temp",
                value = "%.1f °C".format(breaker.displayTemperature),
                icon = Icons.Default.Thermostat,
                tint = if (breaker.displayTemperature > 60.0) BrandAmber else TextSecondary,
                modifier = Modifier.weight(1f)
            )
        }

        Spacer(modifier = Modifier.height(14.dp))

        // 5b. Full 12-Bit DP 26 Hardware Fault Diagnostics Grid
        val faultCatalog = remember {
            listOf(
                "leakage_alarm" to "Leakage",
                "overcurrent_alarm" to "Overcurrent",
                "overvoltage_alarm" to "Overvoltage",
                "undervoltage_alarm" to "Undervoltage",
                "credit_alarm" to "Credit/Tariff",
                "high_temp_alarm" to "High Temp",
                "unbalance_alarm" to "Unbalance",
                "phase_loss_alarm" to "Phase Loss",
                "reverse_phase_alarm" to "Rev Phase",
                "overpower_alarm" to "Overpower",
                "overload_alarm" to "Overload",
                "relay_failure_alarm" to "Relay Fault"
            )
        }
        GlassCard(
            modifier = Modifier.fillMaxWidth(),
            borderColor = if (breaker.hasAlarm || activeAlarms.isNotEmpty()) BrandRed.copy(alpha = 0.55f) else CardBorder.copy(alpha = 0.5f),
            backgroundColor = SurfaceDark.copy(alpha = 0.92f),
            contentPadding = PaddingValues(14.dp)
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Hardware Fault Diagnostics (DP 26)",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                    Text(
                        text = if (activeAlarms.isEmpty()) "All Clear (0/12)" else "${activeAlarms.size} Active",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = if (activeAlarms.isEmpty()) BrandGreen else BrandRed
                    )
                }

                faultCatalog.chunked(3).forEach { rowItems ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        rowItems.forEach { (key, label) ->
                            val isTripped = breaker.faults[key] == true
                            Row(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(if (isTripped) BrandRed.copy(alpha = 0.2f) else BgDark.copy(alpha = 0.55f))
                                    .padding(horizontal = 8.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(5.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(7.dp)
                                        .clip(CircleShape)
                                        .background(if (isTripped) BrandRed else BrandGreen)
                                )
                                Text(
                                    text = label,
                                    fontSize = 10.sp,
                                    color = if (isTripped) BrandRed else TextSecondary,
                                    fontWeight = if (isTripped) FontWeight.Bold else FontWeight.Medium,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(16.dp))

        // 6. Navigation & Setting Options
        Column(
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            BreakerSettingRow(
                title = "Energy Analytics",
                subtitle = "24h / 7d / 30d history & tariff bill",
                icon = Icons.Default.ShowChart,
                tint = BrandBlueLight,
                onClick = onNavigateToAnalytics
            )

            BreakerSettingRow(
                title = "Protection & Thresholds",
                subtitle = "OC ${"%.0f".format(breaker.overcurrentLimitA)}A • Leakage ${"%.0f".format(breaker.leakageThresholdMa)}mA • Temp ${"%.0f".format(breaker.highTempThresholdC)}°C",
                icon = Icons.Default.Security,
                tint = BrandAmber,
                onClick = { showProtectionDialog = true }
            )

            BreakerSettingRow(
                title = "Auto Countdown (DP 9)",
                subtitle = "Schedule automatic breaker toggle timer",
                icon = Icons.Default.Timer,
                tint = BrandCyan,
                onClick = { showCountdownDialog = true }
            )

            BreakerSettingRow(
                title = "Maintenance Lock (DP 40)",
                subtitle = if (breaker.childLock) "Locked (Physical button disabled)" else "Unlocked",
                icon = Icons.Default.Lock,
                tint = if (breaker.childLock) BrandRed else TextSecondary,
                onClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    viewModel.controlBreakerDp(40, !breaker.childLock)
                }
            )
        }

        Spacer(modifier = Modifier.height(30.dp))
    }

    if (showProtectionDialog) {
        AlertDialog(
            onDismissRequest = { showProtectionDialog = false },
            containerColor = CardDark,
            title = { Text("Protection & Thresholds", color = TextPrimary, fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Live thresholds reported by Tuya DP 102 & DPs:", color = TextSecondary, fontSize = 12.sp)
                    ProtectionRow("Overcurrent Limit", "${"%.1f".format(breaker.overcurrentLimitA)} A")
                    ProtectionRow("Earth Leakage Trip", "${"%.1f".format(breaker.leakageThresholdMa)} mA (Now: ${"%.1f".format(breaker.displayLeakage)} mA)")
                    ProtectionRow("High Temp Alarm", "${"%.0f".format(breaker.highTempThresholdC)} °C (Now: ${"%.1f".format(breaker.displayTemperature)} °C)")
                    ProtectionRow("Apparent Power", "${"%.1f".format(breaker.apparentPowerVa)} VA")
                    ProtectionRow("Power Factor", "${"%.2f".format(breaker.powerFactor)}")
                    ProtectionRow("Power-On Behavior", breaker.powerOnBehavior.uppercase())
                    ProtectionRow("Auto Reclose", if (breaker.autoRecloseEnabled) "Enabled (${"%.0f".format(breaker.autoRecloseDelayS)}s)" else "Disabled")
                }
            },
            confirmButton = {
                TextButton(onClick = { showProtectionDialog = false }) {
                    Text("Close", color = BrandBlueLight)
                }
            }
        )
    }

    if (showCountdownDialog) {
        AlertDialog(
            onDismissRequest = { showCountdownDialog = false },
            containerColor = CardDark,
            title = { Text("Auto Countdown (DP 9)", color = TextPrimary, fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Enter countdown minutes (0 to cancel):", color = TextSecondary, fontSize = 13.sp)
                    OutlinedTextField(
                        value = countdownMinutesInput,
                        onValueChange = { countdownMinutesInput = it.filter { ch -> ch.isDigit() } },
                        singleLine = true,
                        label = { Text("Minutes") }
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val mins = countdownMinutesInput.toIntOrNull() ?: 0
                        viewModel.controlBreakerDp(9, mins * 60)
                        showCountdownDialog = false
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = BrandBlue)
                ) {
                    Text("Send DP 9", color = Color.White)
                }
            },
            dismissButton = {
                TextButton(onClick = { showCountdownDialog = false }) {
                    Text("Cancel", color = TextSecondary)
                }
            }
        )
    }
}

@Composable
private fun ProtectionRow(label: String, value: String) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, color = TextSecondary, fontSize = 13.sp)
        Text(value, color = TextPrimary, fontSize = 13.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
fun BreakerMetricCard(
    title: String,
    value: String,
    icon: ImageVector,
    tint: Color,
    modifier: Modifier = Modifier
) {
    GlassCard(
        modifier = modifier,
        backgroundColor = CardDark.copy(alpha = 0.92f),
        borderColor = CardBorder.copy(alpha = 0.55f),
        contentPadding = PaddingValues(14.dp)
    ) {
        Column {
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(tint.copy(alpha = 0.16f)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = tint,
                    modifier = Modifier.size(18.dp)
                )
            }
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = value,
                fontSize = 18.sp,
                fontWeight = FontWeight.Bold,
                color = TextPrimary
            )
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = title,
                fontSize = 11.sp,
                color = TextSecondary
            )
        }
    }
}

@Composable
fun BreakerSettingRow(
    title: String,
    subtitle: String? = null,
    icon: ImageVector,
    tint: Color,
    onClick: () -> Unit
) {
    GlassCard(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick),
        backgroundColor = SurfaceDark.copy(alpha = 0.92f),
        borderColor = CardBorder.copy(alpha = 0.5f),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 13.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier.weight(1f)
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = tint,
                    modifier = Modifier.size(20.dp)
                )
                Column {
                    Text(
                        text = title,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = TextPrimary
                    )
                    subtitle?.let {
                        Text(
                            text = it,
                            fontSize = 11.sp,
                            color = TextMuted
                        )
                    }
                }
            }

            Icon(
                imageVector = Icons.Default.ChevronRight,
                contentDescription = null,
                tint = TextMuted,
                modifier = Modifier.size(20.dp)
            )
        }
    }
}
