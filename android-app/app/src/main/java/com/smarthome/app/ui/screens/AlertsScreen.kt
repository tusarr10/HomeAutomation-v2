package com.smarthome.app.ui.screens

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.PowerManager
import android.provider.Settings
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smarthome.app.data.repository.AlertPreferences
import com.smarthome.app.data.repository.AlertThresholds
import com.smarthome.app.notifications.AlertCategory
import com.smarthome.app.notifications.AlertSeverity
import com.smarthome.app.ui.components.GlassCard
import com.smarthome.app.ui.theme.*
import com.smarthome.app.viewmodel.HomeViewModel
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun AlertsScreen(
    viewModel: HomeViewModel,
    onNavigateToBreaker: () -> Unit,
    onNavigateToDevices: () -> Unit,
    onNavigateBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val alerts by viewModel.alertsHistory.collectAsState()
    val notificationsEnabled by viewModel.notificationsEnabled.collectAsState()
    val backgroundMonitorEnabled by viewModel.backgroundMonitorEnabled.collectAsState()
    val alertPrefs by viewModel.alertPreferences.collectAsState()
    val alertThresholds by viewModel.alertThresholds.collectAsState()

    var selectedFilter by remember { mutableStateOf("All") }
    var showPreferences by remember { mutableStateOf(false) }
    var showThresholdsDialog by remember { mutableStateOf(false) }

    val pm = remember(context) { context.getSystemService(Context.POWER_SERVICE) as? PowerManager }
    var isIgnoringBatteryOpt by remember {
        mutableStateOf(pm?.isIgnoringBatteryOptimizations(context.packageName) ?: true)
    }

    LaunchedEffect(Unit) {
        viewModel.markAlertsRead()
        isIgnoringBatteryOpt = pm?.isIgnoringBatteryOptimizations(context.packageName) ?: true
    }

    val filteredAlerts = remember(alerts, selectedFilter) {
        when (selectedFilter) {
            "Breaker & Power" -> alerts.filter { it.category == AlertCategory.BREAKER || it.category == AlertCategory.POWER }
            "Solar" -> alerts.filter { it.category == AlertCategory.SOLAR }
            "Nodes Offline" -> alerts.filter { it.category == AlertCategory.NODE }
            "System" -> alerts.filter { it.category == AlertCategory.SERVER }
            else -> alerts
        }
    }

    val correlatedCount = remember(alerts) {
        alerts.count { it.correlatedOutage }
    }
    val timeFormatter = remember { SimpleDateFormat("MMM dd, hh:mm:ss a", Locale.getDefault()) }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BgDark)
            .padding(horizontal = 16.dp)
    ) {
        // Header
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 12.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onNavigateBack) {
                    Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                }
                Column {
                    Text("Alerts & Notifications", fontSize = 18.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                    Text("${alerts.size} recorded • Two-way synced", fontSize = 11.sp, color = TextSecondary)
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                IconButton(onClick = { showThresholdsDialog = true }) {
                    Icon(Icons.Default.Tune, contentDescription = "Alert Thresholds", tint = BrandCyan)
                }
                IconButton(onClick = { showPreferences = !showPreferences }) {
                    Icon(Icons.Default.Settings, contentDescription = "Category Toggles", tint = BrandAmber)
                }
            }
        }

        // Battery Optimization Exemption Prompt if restricted
        if (!isIgnoringBatteryOpt) {
            GlassCard(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 10.dp),
                borderColor = BrandAmber.copy(alpha = 0.6f),
                backgroundColor = BrandAmber.copy(alpha = 0.12f),
                contentPadding = PaddingValues(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Battery Optimization Active", fontSize = 13.sp, fontWeight = FontWeight.Bold, color = BrandAmber)
                        Text("Allow unrestricted background activity so power-loss alerts never sleep.", fontSize = 11.sp, color = TextSecondary)
                    }
                    Spacer(modifier = Modifier.width(8.dp))
                    Button(
                        onClick = {
                            try {
                                val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
                                    data = Uri.parse("package:${context.packageName}")
                                }
                                context.startActivity(intent)
                            } catch (_: Exception) {
                                context.startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = BrandAmber),
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Text("Allow", color = BgDark, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        // Correlated Power Outage Summary Banner
        if (correlatedCount > 0) {
            GlassCard(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 10.dp),
                borderColor = BrandRed.copy(alpha = 0.55f),
                backgroundColor = BrandRed.copy(alpha = 0.12f),
                contentPadding = PaddingValues(12.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Default.FlashOff, contentDescription = null, tint = BrandRed, modifier = Modifier.size(18.dp))
                    Text(
                        text = "Correlated Outage Timeline: $correlatedCount node drop(s) linked with breaker/mains outage",
                        fontSize = 11.sp,
                        color = TextPrimary,
                        fontWeight = FontWeight.Medium
                    )
                }
            }
        }

        // Expandable Per-Category Alert Toggles
        if (showPreferences) {
            GlassCard(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 10.dp),
                backgroundColor = SurfaceDark,
                borderColor = CardBorder,
                contentPadding = PaddingValues(12.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("Notification Categories", fontSize = 13.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                    AlertToggleRow("Master Push Notifications", notificationsEnabled) { viewModel.setNotificationsEnabled(it) }
                    AlertToggleRow("Background Monitor Service", backgroundMonitorEnabled) { viewModel.setBackgroundMonitorEnabled(it) }
                    AlertToggleRow("Critical Breaker Faults & Leakage", alertPrefs.notifyCriticalFaults) {
                        viewModel.saveAlertPreferences(alertPrefs.copy(notifyCriticalFaults = it))
                    }
                    AlertToggleRow("Breaker Offline / Power Loss", alertPrefs.notifyBreakerPowerLoss) {
                        viewModel.saveAlertPreferences(alertPrefs.copy(notifyBreakerPowerLoss = it))
                    }
                    AlertToggleRow("Power Restored Alerts", alertPrefs.notifyPowerRestored) {
                        viewModel.saveAlertPreferences(alertPrefs.copy(notifyPowerRestored = it))
                    }
                    AlertToggleRow("ESP Node Offline / Online", alertPrefs.notifyNodeOffline) {
                        viewModel.saveAlertPreferences(alertPrefs.copy(notifyNodeOffline = it))
                    }
                    AlertToggleRow("Routine Warnings (Temp / V Limits)", alertPrefs.notifyRoutineWarnings) {
                        viewModel.saveAlertPreferences(alertPrefs.copy(notifyRoutineWarnings = it))
                    }
                }
            }
        }

        // Filter Chips + Quick Actions
        LazyRow(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            items(listOf("All", "Breaker & Power", "Solar", "Nodes Offline", "System")) { chip ->
                val active = selectedFilter == chip
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(10.dp))
                        .background(if (active) BrandBlue else SurfaceDark)
                        .clickable { selectedFilter = chip }
                        .padding(horizontal = 12.dp, vertical = 7.dp)
                ) {
                    Text(
                        text = chip,
                        fontSize = 12.sp,
                        fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                        color = if (active) Color.White else TextSecondary
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(10.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            OutlinedButton(
                onClick = { viewModel.sendTestAlert() },
                modifier = Modifier.weight(1f).height(38.dp),
                shape = RoundedCornerShape(10.dp)
            ) {
                Text("Send Test Alert", fontSize = 12.sp, color = BrandBlue)
            }
            OutlinedButton(
                onClick = { viewModel.clearAlerts() },
                enabled = alerts.isNotEmpty(),
                modifier = Modifier.height(38.dp),
                shape = RoundedCornerShape(10.dp)
            ) {
                Text("Clear All", fontSize = 12.sp, color = TextSecondary)
            }
        }

        Spacer(modifier = Modifier.height(10.dp))

        if (filteredAlerts.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                GlassCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(24.dp)) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                        Icon(Icons.Default.NotificationsOff, contentDescription = null, tint = TextMuted, modifier = Modifier.size(40.dp))
                        Spacer(modifier = Modifier.height(10.dp))
                        Text("No Alerts in '$selectedFilter'", fontSize = 15.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                        Text("Live monitor watches nodes, circuit breaker & voltage continuously.", fontSize = 12.sp, color = TextSecondary)
                    }
                }
            }
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                verticalArrangement = Arrangement.spacedBy(10.dp),
                contentPadding = PaddingValues(bottom = 24.dp)
            ) {
                items(filteredAlerts, key = { it.id }) { item ->
                    val (tint, icon) = when (item.severity) {
                        AlertSeverity.CRITICAL -> BrandRed to Icons.Default.Warning
                        AlertSeverity.WARNING -> BrandAmber to Icons.Default.WifiOff
                        AlertSeverity.RECOVERY -> BrandGreen to Icons.Default.CheckCircle
                        AlertSeverity.INFO -> BrandBlue to Icons.Default.Notifications
                    }
                    GlassCard(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                when (item.targetRoute) {
                                    "breaker" -> onNavigateToBreaker()
                                    "devices" -> onNavigateToDevices()
                                }
                            },
                        borderColor = tint.copy(alpha = 0.45f),
                        backgroundColor = CardDark.copy(alpha = 0.94f),
                        contentPadding = PaddingValues(12.dp)
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(16.dp))
                                    Text(
                                        text = item.title,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = TextPrimary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                IconButton(
                                    onClick = { viewModel.deleteAlert(item.id) },
                                    modifier = Modifier.size(24.dp)
                                ) {
                                    Icon(Icons.Default.Close, contentDescription = "Dismiss", tint = TextMuted, modifier = Modifier.size(14.dp))
                                }
                            }
                            Text(item.message, fontSize = 12.sp, color = TextSecondary)
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(6.dp))
                                            .background(tint.copy(alpha = 0.16f))
                                            .padding(horizontal = 6.dp, vertical = 2.dp)
                                    ) {
                                        Text(item.category.name, fontSize = 9.sp, fontWeight = FontWeight.Bold, color = tint)
                                    }
                                    if (item.correlatedOutage) {
                                        Box(
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(6.dp))
                                                .background(BrandRed.copy(alpha = 0.18f))
                                                .padding(horizontal = 6.dp, vertical = 2.dp)
                                        ) {
                                            Text("POWER OUTAGE LINKED", fontSize = 9.sp, fontWeight = FontWeight.Bold, color = BrandRed)
                                        }
                                    }
                                }
                                Text(timeFormatter.format(Date(item.timestampMs)), fontSize = 10.sp, color = TextMuted)
                            }
                        }
                    }
                }
            }
        }
    }

    if (showThresholdsDialog) {
        var highV by remember(alertThresholds) { mutableStateOf(alertThresholds.highVoltageV.toInt().toString()) }
        var lowV by remember(alertThresholds) { mutableStateOf(alertThresholds.lowVoltageV.toInt().toString()) }
        var leakMa by remember(alertThresholds) { mutableStateOf(alertThresholds.leakageWarnMa.toInt().toString()) }
        var tempC by remember(alertThresholds) { mutableStateOf(alertThresholds.highTempC.toInt().toString()) }

        AlertDialog(
            onDismissRequest = { showThresholdsDialog = false },
            containerColor = CardDark,
            title = { Text("Warning Thresholds", color = TextPrimary, fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = highV,
                        onValueChange = { highV = it.filter(Char::isDigit) },
                        label = { Text("High Voltage Alert (V)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true
                    )
                    OutlinedTextField(
                        value = lowV,
                        onValueChange = { lowV = it.filter(Char::isDigit) },
                        label = { Text("Low Voltage Alert (V)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true
                    )
                    OutlinedTextField(
                        value = leakMa,
                        onValueChange = { leakMa = it.filter(Char::isDigit) },
                        label = { Text("Earth Leakage Alert (mA)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true
                    )
                    OutlinedTextField(
                        value = tempC,
                        onValueChange = { tempC = it.filter(Char::isDigit) },
                        label = { Text("High Temperature Alert (°C)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.saveAlertThresholds(
                            AlertThresholds(
                                highVoltageV = highV.toDoubleOrNull() ?: 265.0,
                                lowVoltageV = lowV.toDoubleOrNull() ?: 185.0,
                                leakageWarnMa = leakMa.toDoubleOrNull() ?: 15.0,
                                highTempC = tempC.toDoubleOrNull() ?: 65.0
                            )
                        )
                        showThresholdsDialog = false
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = BrandGreen)
                ) { Text("Save", color = BgDark, fontWeight = FontWeight.Bold) }
            },
            dismissButton = {
                TextButton(onClick = { showThresholdsDialog = false }) { Text("Cancel", color = TextSecondary) }
            }
        )
    }
}

@Composable
private fun AlertToggleRow(
    label: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(label, fontSize = 12.sp, color = TextSecondary, modifier = Modifier.weight(1f))
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            colors = SwitchDefaults.colors(checkedThumbColor = BgDark, checkedTrackColor = BrandGreen)
        )
    }
}
