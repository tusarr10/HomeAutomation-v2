package com.smarthome.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.smarthome.app.data.model.ConnectionMode
import com.smarthome.app.data.model.ConnectionProfile
import com.smarthome.app.data.model.ConnectionState
import com.smarthome.app.data.model.RelayCategory
import com.smarthome.app.notifications.AlertSeverity
import com.smarthome.app.notifications.PowerNodeAlert
import com.smarthome.app.ui.components.ConnectionPill
import com.smarthome.app.ui.components.GlassCard
import com.smarthome.app.ui.theme.*
import com.smarthome.app.viewmodel.HomeViewModel
import com.smarthome.app.viewmodel.SettingsViewModel
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun DashboardScreen(
    viewModel: HomeViewModel,
    settingsViewModel: SettingsViewModel,
    onNavigateToRooms: () -> Unit,
    onNavigateToBreaker: () -> Unit,
    onNavigateToSolar: () -> Unit = {},
    onNavigateToSolarBill: () -> Unit = {},
    onNavigateToAnalytics: () -> Unit,
    onNavigateToSettings: () -> Unit,
    onNavigateToSystemNetwork: () -> Unit,
    onNavigateToAlerts: () -> Unit,
    onNavigateToFloorPlan: (String) -> Unit,
    onNavigateToRoomControl: (String) -> Unit = onNavigateToFloorPlan,
    modifier: Modifier = Modifier
) {
    val bootstrap by viewModel.bootstrapState.collectAsState()
    val solarLive by viewModel.solarLiveState.collectAsState()
    val solarBalance by viewModel.solarBalanceState.collectAsState()
    val profile by viewModel.connectionProfile.collectAsState()
    val isRefreshing by viewModel.isRefreshing.collectAsState()
    val isSseConnected by viewModel.isSseConnected.collectAsState()
    val alertsHistory by viewModel.alertsHistory.collectAsState()
    val unreadAlertCount by viewModel.unreadAlertCount.collectAsState()
    val notificationsEnabled by viewModel.notificationsEnabled.collectAsState()
    val backgroundMonitorEnabled by viewModel.backgroundMonitorEnabled.collectAsState()
    val syncBanner by viewModel.hierarchySyncBanner.collectAsState()
    val currentUser by viewModel.currentUser.collectAsState()
    var showServerDialog by remember { mutableStateOf(false) }
    var showAlertsDialog by remember { mutableStateOf(false) }

    val canManage = currentUser?.canManage == true
    val canControl = currentUser?.canControl ?: false
    val isViewerOnly = currentUser?.isViewerOnly == true

    val breaker = bootstrap.breaker
    val accessibleRelays = remember(bootstrap.relays, bootstrap.rooms, currentUser) {
        val user = currentUser
        if (user == null || !user.hasRestrictedRoomScopes()) {
            bootstrap.relays
        } else {
            bootstrap.relays.filter { user.canAccessRoomName(it.room, bootstrap.rooms) }
        }
    }
    val relays = accessibleRelays
    val nodes = bootstrap.nodes
    val haptic = LocalHapticFeedback.current

    val onlineNodesCount = nodes.count { it.resolvedOnline }
    val totalNodesCount = nodes.size
    val activeRelaysCount = relays.count { it.state }
    val isConnected = profile.connectionState == ConnectionState.CONNECTED_LAN || profile.connectionState == ConnectionState.CONNECTED_REMOTE

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .background(BgDark)
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
        contentPadding = PaddingValues(top = 12.dp, bottom = 24.dp)
    ) {
        // 1. Top Header Bar (Menu | SmartHome + Home Selector | Connection Pill + Bell)
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 4.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    IconButton(
                        onClick = onNavigateToSettings,
                        modifier = Modifier
                            .size(38.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(SurfaceDark)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Menu,
                            contentDescription = "Menu",
                            tint = TextPrimary,
                            modifier = Modifier.size(20.dp)
                        )
                    }

                    Column {
                        Text(
                            text = "SmartHome",
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary
                        )
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(3.dp),
                            modifier = if (canManage) Modifier.clickable { showServerDialog = true } else Modifier
                        ) {
                            Text(
                                text = bootstrap.homes.firstOrNull()?.name ?: "Primary Residence",
                                fontSize = 12.sp,
                                color = TextSecondary
                            )
                            if (canManage) {
                                Icon(
                                    imageVector = Icons.Default.KeyboardArrowDown,
                                    contentDescription = null,
                                    tint = TextSecondary,
                                    modifier = Modifier.size(15.dp)
                                )
                            } else {
                                currentUser?.let { u ->
                                    Text(
                                        text = " • ${u.displayRole}",
                                        fontSize = 11.sp,
                                        color = BrandBlueLight,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                }
                            }
                        }
                    }
                }

                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    ConnectionPill(
                        profile = profile,
                        onClick = { if (canManage) showServerDialog = true }
                    )

                    if (canManage) {
                        Box(
                            modifier = Modifier
                                .size(36.dp)
                                .clip(CircleShape)
                                .background(SurfaceDark)
                                .clickable {
                                    viewModel.markAlertsRead()
                                    showAlertsDialog = true
                                },
                            contentAlignment = Alignment.Center
                        ) {
                        if (isRefreshing) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(16.dp),
                                color = BrandGreen,
                                strokeWidth = 2.dp
                            )
                        } else {
                            Icon(
                                imageVector = if (unreadAlertCount > 0) Icons.Default.NotificationsActive else Icons.Default.NotificationsNone,
                                contentDescription = "Power & Node Alerts",
                                tint = if (unreadAlertCount > 0) BrandAmber else TextPrimary,
                                modifier = Modifier.size(19.dp)
                            )
                            if (unreadAlertCount > 0) {
                                Box(
                                    modifier = Modifier
                                        .align(Alignment.TopEnd)
                                        .padding(4.dp)
                                        .size(14.dp)
                                        .clip(CircleShape)
                                        .background(BrandRed),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = if (unreadAlertCount > 9) "9+" else unreadAlertCount.toString(),
                                        fontSize = 8.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = Color.White
                                    )
                                }
                            } else if (isConnected) {
                                Box(
                                    modifier = Modifier
                                        .align(Alignment.TopEnd)
                                        .padding(7.dp)
                                        .size(6.dp)
                                        .clip(CircleShape)
                                        .background(BrandGreen)
                                )
                            }
                        }
                        }
                    }
                }
            }
        }

        // 2. System Healthy Banner Card
        item {
            syncBanner?.let { bannerMsg ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(bottom = 8.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(BrandGreenGlow)
                        .clickable { viewModel.dismissSyncBanner() }
                        .padding(horizontal = 12.dp, vertical = 7.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(Icons.Default.Sync, contentDescription = null, tint = BrandGreen, modifier = Modifier.size(15.dp))
                    Text(bannerMsg, fontSize = 11.sp, color = BrandGreen, fontWeight = FontWeight.SemiBold)
                }
            }
            if (isConnected) {
                GlassCard(
                    modifier = Modifier.fillMaxWidth(),
                    borderColor = BrandGreen.copy(alpha = 0.5f),
                    backgroundColor = CardDark.copy(alpha = 0.95f),
                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 14.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(CircleShape)
                                    .background(BrandGreen.copy(alpha = 0.18f)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Default.CheckCircle,
                                    contentDescription = null,
                                    tint = BrandGreen,
                                    modifier = Modifier.size(20.dp)
                                )
                            }

                            Column {
                                Text(
                                    text = "System Healthy",
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = TextPrimary
                                )
                                Text(
                                    text = if (isSseConnected) "All systems operational • Live SSE" else "All systems operational",
                                    fontSize = 12.sp,
                                    color = TextSecondary
                                )
                            }
                        }

                        if (isSseConnected) {
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(BrandGreenGlow)
                                    .padding(horizontal = 8.dp, vertical = 4.dp)
                            ) {
                                Text(
                                    text = "LIVE",
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = BrandGreen
                                )
                            }
                        }
                    }
                }
            } else {
                GlassCard(
                    modifier = Modifier.fillMaxWidth(),
                    borderColor = BrandAmber.copy(alpha = 0.6f),
                    backgroundColor = BrandAmber.copy(alpha = 0.1f),
                    contentPadding = PaddingValues(14.dp)
                ) {
                    Column {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Warning,
                                contentDescription = null,
                                tint = BrandAmber,
                                modifier = Modifier.size(22.dp)
                            )
                            Text(
                                text = "Connecting to ${profile.activeBaseUrl}...",
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold,
                                color = BrandAmber
                            )
                        }
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = profile.lastErrorMessage ?: "Unable to reach server. Check Wi-Fi or configure IP.",
                            fontSize = 12.sp,
                            color = TextSecondary
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Button(
                                onClick = { viewModel.reconnect() },
                                colors = ButtonDefaults.buttonColors(containerColor = BrandBlue),
                                shape = RoundedCornerShape(10.dp),
                                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp)
                            ) {
                                Text("Retry", fontSize = 12.sp, color = Color.White)
                            }
                            if (canManage) {
                                OutlinedButton(
                                    onClick = { showServerDialog = true },
                                    shape = RoundedCornerShape(10.dp),
                                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp)
                                ) {
                                    Text("Edit Server IP", fontSize = 12.sp, color = TextPrimary)
                                }
                            }
                        }
                    }
                }
            }
        }

        // 2b. Relay Server Quick Config Card (Admin / Manager only)
        if (canManage) {
            item {
                GlassCard(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { showServerDialog = true },
                borderColor = BrandBlue.copy(alpha = 0.4f),
                backgroundColor = SurfaceDark.copy(alpha = 0.9f),
                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(32.dp)
                                .clip(RoundedCornerShape(9.dp))
                                .background(BrandBlue.copy(alpha = 0.16f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.Dns,
                                contentDescription = "Relay Server",
                                tint = BrandBlue,
                                modifier = Modifier.size(18.dp)
                            )
                        }

                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Relay Server (${profile.connectionMode.name.replace('_', ' ')})",
                                fontSize = 11.sp,
                                color = TextSecondary,
                                fontWeight = FontWeight.Medium
                            )
                            Text(
                                text = profile.activeBaseUrl,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = TextPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }

                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(BrandBlue.copy(alpha = 0.18f))
                            .clickable { showServerDialog = true }
                            .padding(horizontal = 10.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Edit,
                            contentDescription = "Change Relay Server",
                            tint = BrandBlue,
                            modifier = Modifier.size(14.dp)
                        )
                        Text(
                            text = "Change IP / URL",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = BrandBlue
                        )
                    }
                }
            }
            }
        }

        // 3. 2x2 Primary KPI Grid (Matches Design Mockup)
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                KpiMetricCard(
                    title = "Devices Online",
                    value = "$onlineNodesCount / $totalNodesCount",
                    icon = Icons.Default.Memory,
                    tint = BrandGreen,
                    modifier = Modifier.weight(1f)
                )
                KpiMetricCard(
                    title = "Relays ($activeRelaysCount ON)",
                    value = "${relays.size}",
                    icon = Icons.Default.ToggleOn,
                    tint = BrandAmber,
                    modifier = Modifier
                        .weight(1f)
                        .clickable { onNavigateToRooms() }
                )
            }
        }

        item {
            val powerText = if (breaker.displayPower >= 1000.0) {
                "%.2f kW".format(breaker.displayPower / 1000.0)
            } else {
                "%.0f W".format(breaker.displayPower)
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                KpiMetricCard(
                    title = "Active Power",
                    value = powerText,
                    icon = Icons.Default.BarChart,
                    tint = BrandGreen,
                    modifier = Modifier
                        .weight(1f)
                        .let { if (canManage) it.clickable { onNavigateToBreaker() } else it }
                )
                KpiMetricCard(
                    title = "Total Energy",
                    value = "%.2f kWh".format(breaker.displayEnergy),
                    icon = Icons.Default.ElectricMeter,
                    tint = BrandPurple,
                    modifier = Modifier
                        .weight(1f)
                        .let { if (canManage) it.clickable { onNavigateToAnalytics() } else it }
                )
            }
        }

        // Live Electrical Mains Telemetry (Voltage, Ampere, Leakage + Breaker Status)
        item {
            val leakageHigh = breaker.leakageThresholdMa > 0 && breaker.displayLeakage > breaker.leakageThresholdMa * 0.7
            val leakageTint = when {
                leakageHigh -> BrandRed
                breaker.displayLeakage > 10.0 -> BrandAmber
                else -> BrandGreen
            }
            GlassCard(
                modifier = Modifier
                    .fillMaxWidth()
                    .let { if (canManage) it.clickable { onNavigateToBreaker() } else it },
                borderColor = BrandBlue.copy(alpha = 0.35f),
                backgroundColor = SurfaceDark.copy(alpha = 0.9f),
                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 12.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Bolt,
                                contentDescription = null,
                                tint = BrandAmber,
                                modifier = Modifier.size(16.dp)
                            )
                            Text(
                                text = "Mains Telemetry",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = TextPrimary
                            )
                            Text("•", color = TextMuted, fontSize = 12.sp)
                            Text(
                                text = "%.1f Hz".format(breaker.displayFrequency),
                                fontSize = 11.sp,
                                color = TextSecondary
                            )
                        }
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(if (breaker.switchState) BrandGreenGlow else BrandRed.copy(alpha = 0.18f))
                                .padding(horizontal = 8.dp, vertical = 3.dp)
                        ) {
                            Text(
                                text = if (breaker.switchState) "BREAKER ON" else "TRIPPED",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (breaker.switchState) BrandGreen else BrandRed
                            )
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        MainsTelemetryTile(
                            label = "Voltage",
                            value = "%.1f V".format(breaker.displayVoltage),
                            icon = Icons.Default.Bolt,
                            tint = BrandAmber,
                            modifier = Modifier.weight(1f)
                        )
                        MainsTelemetryTile(
                            label = "Ampere",
                            value = "%.2f A".format(breaker.displayCurrent),
                            icon = Icons.Default.Timeline,
                            tint = BrandCyan,
                            modifier = Modifier.weight(1f)
                        )
                        MainsTelemetryTile(
                            label = "Leakage",
                            value = "%.1f mA".format(breaker.displayLeakage),
                            icon = Icons.Default.WaterDrop,
                            tint = leakageTint,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }
        }

        // 3a. Live Solar & Net-Grid KPI Card
        item {
            val plant = if (solarLive.inverters.isNotEmpty()) solarLive.plant else bootstrap.solar
            val solarAcW = if (solarLive.inverters.isNotEmpty()) plant.totalAcPowerW else solarBalance.solarAcPowerW
            val breakerLoadW = if (breaker.online) breaker.displayPower else solarBalance.loadPowerW
            val netDeltaW = solarAcW - breakerLoadW
            val isExporting = netDeltaW >= 0.0 && solarAcW > 0.0
            val gridStatusText = when {
                solarAcW <= 0.0 && breakerLoadW <= 0.0 -> "Standby"
                isExporting -> "Exporting ${"%.0f".format(netDeltaW)} W"
                else -> "Importing ${"%.0f".format(-netDeltaW)} W"
            }
            val gridStatusColor = if (isExporting) BrandGreen else BrandAmber
            val solarAcText = if (solarAcW >= 1000.0) "%.2f kW".format(solarAcW / 1000.0) else "%.0f W".format(solarAcW)
            val loadAcText = if (breakerLoadW >= 1000.0) "%.2f kW".format(breakerLoadW / 1000.0) else "%.0f W".format(breakerLoadW)

            GlassCard(
                modifier = Modifier
                    .fillMaxWidth()
                    .let { if (canManage) it.clickable { onNavigateToSolar() } else it },
                borderColor = BrandAmber.copy(alpha = 0.42f),
                backgroundColor = SurfaceDark.copy(alpha = 0.92f),
                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 12.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.WbSunny,
                                contentDescription = null,
                                tint = BrandAmber,
                                modifier = Modifier.size(16.dp)
                            )
                            Text(
                                text = "Solar & Net-Grid",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = TextPrimary
                            )
                            Text("•", color = TextMuted, fontSize = 12.sp)
                            Text(
                                text = "${plant.onlineCount}/2 Inv",
                                fontSize = 11.sp,
                                color = if (plant.onlineCount > 0) BrandGreen else TextSecondary
                            )
                        }
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(gridStatusColor.copy(alpha = 0.16f))
                                    .padding(horizontal = 8.dp, vertical = 3.dp)
                            ) {
                                Text(
                                    text = gridStatusText,
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = gridStatusColor
                                )
                            }
                            if (canManage) {
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(BrandBlue.copy(alpha = 0.18f))
                                        .clickable { onNavigateToSolarBill() }
                                        .padding(horizontal = 8.dp, vertical = 3.dp)
                                ) {
                                    Text(
                                        text = "Bills ›",
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = BrandBlueLight
                                    )
                                }
                            }
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        MainsTelemetryTile(
                            label = "Solar AC",
                            value = solarAcText,
                            icon = Icons.Default.WbSunny,
                            tint = BrandAmber,
                            modifier = Modifier.weight(1f)
                        )
                        MainsTelemetryTile(
                            label = "Home Load",
                            value = loadAcText,
                            icon = Icons.Default.Bolt,
                            tint = BrandCyan,
                            modifier = Modifier.weight(1f)
                        )
                        MainsTelemetryTile(
                            label = "Today Yield",
                            value = "%.2f kWh".format(plant.totalDailyKwh),
                            icon = Icons.Default.EnergySavingsLeaf,
                            tint = BrandGreen,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }
        }

        // 3b. 4-Tile Category & Live Load Row (Lights | Fans | Sockets | Live Load)
        item {
            val lightsCount = relays.count { RelayCategory.classify(it) == RelayCategory.LIGHT }
            val fansCount = relays.count { RelayCategory.classify(it) == RelayCategory.FAN }
            val socketsCount = relays.count { RelayCategory.classify(it) == RelayCategory.SOCKET }
            val liveLoadText = if (breaker.displayPower >= 1000.0) {
                "%.2f kW".format(breaker.displayPower / 1000.0)
            } else {
                "%.0f W".format(breaker.displayPower)
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                CompactCategoryMetricTile("Lights", "$lightsCount", Icons.Default.Lightbulb, BrandAmber, Modifier.weight(1f)) {
                    onNavigateToRooms()
                }
                CompactCategoryMetricTile("Fans", "$fansCount", Icons.Default.Cyclone, BrandCyan, Modifier.weight(1f)) {
                    onNavigateToRooms()
                }
                CompactCategoryMetricTile("Sockets", "$socketsCount", Icons.Default.Outlet, BrandPurple, Modifier.weight(1f)) {
                    onNavigateToRooms()
                }
                CompactCategoryMetricTile("Live Load", liveLoadText, Icons.Default.Bolt, BrandGreen, Modifier.weight(1f)) {
                    if (canManage) onNavigateToBreaker() else onNavigateToRooms()
                }
            }
        }

        // 4. Rooms 2x2 Visual Summary Grid (Left Phone Parity, scope-filtered)
        item {
            val previewRooms = remember(bootstrap.rooms, relays, currentUser) {
                val user = currentUser
                val list = bootstrap.rooms
                    .filter { !it.name.equals("Mains", true) && !it.name.equals("unassigned", true) }
                    .let { if (user != null) user.filterAccessibleRooms(it) else it }
                val fallback = relays.map { it.room }.distinct().filter {
                    it.isNotBlank() && !it.equals("General", true) && !it.equals("Mains", true)
                }.map { com.smarthome.app.data.model.RoomModel(name = it) }
                (if (list.isNotEmpty()) list else fallback).take(4)
            }
            if (previewRooms.isNotEmpty()) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Rooms",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary
                        )
                        Text(
                            text = "View All >",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = BrandBlueLight,
                            modifier = Modifier.clickable { onNavigateToRooms() }
                        )
                    }

                    previewRooms.chunked(2).forEach { rowRooms ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            rowRooms.forEach { rm ->
                                val rmRelays = relays.filter { it.room.trim().equals(rm.name.trim(), ignoreCase = true) }
                                val onCount = rmRelays.count { it.state }
                                DashboardRoomPreviewTile(
                                    roomName = rm.name,
                                    activeCount = onCount,
                                    totalCount = rmRelays.size,
                                    onClick = { onNavigateToRoomControl(rm.name) },
                                    modifier = Modifier.weight(1f)
                                )
                            }
                            if (rowRooms.size == 1) Spacer(modifier = Modifier.weight(1f))
                        }
                    }
                }
            }
        }

        // 4b. Quick Scenes Section (Sleep | Movie | Leave | All OFF + All ON)
        item {
            Column(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "Quick Scenes",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary
                        )
                        if (isViewerOnly) {
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(SurfaceDark)
                                    .padding(horizontal = 7.dp, vertical = 2.dp)
                            ) {
                                Text(
                                    text = "Read-only",
                                    fontSize = 10.sp,
                                    color = BrandAmber,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }
                    }
                    if (canControl) {
                        Text(
                            text = "All ON",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = BrandGreen,
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(BrandGreenGlow)
                                .clickable {
                                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                    viewModel.triggerQuickScene("all on")
                                }
                                .padding(horizontal = 8.dp, vertical = 3.dp)
                        )
                    }
                }
                Spacer(modifier = Modifier.height(10.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    QuickActionButton(
                        label = "Sleep",
                        icon = Icons.Default.NightsStay,
                        color = Color.White,
                        bgColor = Color(0xFF3B2F7F).copy(alpha = if (canControl) 1f else 0.45f),
                        onClick = {
                            if (canControl) {
                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                viewModel.triggerQuickScene("sleep")
                            }
                        },
                        modifier = Modifier.weight(1f)
                    )

                    QuickActionButton(
                        label = "Movie",
                        icon = Icons.Default.PlayArrow,
                        color = Color.White,
                        bgColor = Color(0xFF1E3A8A).copy(alpha = if (canControl) 1f else 0.45f),
                        onClick = {
                            if (canControl) {
                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                viewModel.triggerQuickScene("movie")
                            }
                        },
                        modifier = Modifier.weight(1f)
                    )

                    QuickActionButton(
                        label = "Leave",
                        icon = Icons.Default.Home,
                        color = Color.White,
                        bgColor = Color(0xFF0F5246).copy(alpha = if (canControl) 1f else 0.45f),
                        onClick = {
                            if (canControl) {
                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                viewModel.triggerQuickScene("leave")
                            }
                        },
                        modifier = Modifier.weight(1f)
                    )

                    QuickActionButton(
                        label = "All OFF",
                        icon = Icons.Default.PowerSettingsNew,
                        color = Color.White,
                        bgColor = Color(0xFF6B1D24).copy(alpha = if (canControl) 1f else 0.45f),
                        onClick = {
                            if (canControl) {
                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                viewModel.triggerQuickScene("all off")
                            }
                        },
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }

        // 5. Interactive 3D / 2D Room Stage Shortcut Card
        item {
            val accessibleRooms = currentUser?.filterAccessibleRooms(bootstrap.rooms) ?: bootstrap.rooms
            val firstRoomName = accessibleRooms.firstOrNull()?.name ?: relays.firstOrNull()?.room ?: "Living Room"
            GlassCard(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onNavigateToRoomControl(firstRoomName) },
                borderColor = BrandBlue.copy(alpha = 0.4f),
                backgroundColor = SurfaceDark.copy(alpha = 0.95f),
                contentPadding = PaddingValues(16.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(40.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(BrandBlue.copy(alpha = 0.18f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.ViewInAr,
                                contentDescription = null,
                                tint = BrandCyan,
                                modifier = Modifier.size(22.dp)
                            )
                        }

                        Column {
                            Text(
                                text = "3D Isometric & 2D Blueprint",
                                fontSize = 15.sp,
                                fontWeight = FontWeight.Bold,
                                color = TextPrimary
                            )
                            Text(
                                text = "$firstRoomName • $activeRelaysCount Active Switches",
                                fontSize = 12.sp,
                                color = TextSecondary
                            )
                        }
                    }

                    Icon(
                        imageVector = Icons.Default.ChevronRight,
                        contentDescription = null,
                        tint = TextSecondary,
                        modifier = Modifier.size(22.dp)
                    )
                }
            }
        }
    }

    if (showServerDialog && canManage) {
        RelayServerConfigDialog(
            profile = profile,
            settingsViewModel = settingsViewModel,
            onDismiss = {
                settingsViewModel.clearTestResult()
                showServerDialog = false
            },
            onOpenAdvanced = {
                settingsViewModel.clearTestResult()
                showServerDialog = false
                onNavigateToSystemNetwork()
            }
        )
    }

    if (showAlertsDialog) {
        AlertsCenterDialog(
            alerts = alertsHistory,
            notificationsEnabled = notificationsEnabled,
            backgroundMonitorEnabled = backgroundMonitorEnabled,
            onToggleNotifications = { viewModel.setNotificationsEnabled(it) },
            onToggleBackgroundMonitor = { viewModel.setBackgroundMonitorEnabled(it) },
            onSendTestAlert = { viewModel.sendTestAlert() },
            onClearAlerts = { viewModel.clearAlerts() },
            onOpenFullAlerts = {
                showAlertsDialog = false
                onNavigateToAlerts()
            },
            onDismiss = { showAlertsDialog = false }
        )
    }
}

@Composable
private fun AlertsCenterDialog(
    alerts: List<PowerNodeAlert>,
    notificationsEnabled: Boolean,
    backgroundMonitorEnabled: Boolean,
    onToggleNotifications: (Boolean) -> Unit,
    onToggleBackgroundMonitor: (Boolean) -> Unit,
    onSendTestAlert: () -> Unit,
    onClearAlerts: () -> Unit,
    onOpenFullAlerts: () -> Unit,
    onDismiss: () -> Unit
) {
    val timeFormatter = remember { SimpleDateFormat("hh:mm:ss a", Locale.getDefault()) }

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = CardDark,
            tonalElevation = 8.dp,
            border = androidx.compose.foundation.BorderStroke(1.dp, CardBorder)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 560.dp)
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(
                            imageVector = Icons.Default.NotificationsActive,
                            contentDescription = null,
                            tint = BrandAmber,
                            modifier = Modifier.size(20.dp)
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Power & Node Alerts",
                                fontSize = 17.sp,
                                fontWeight = FontWeight.Bold,
                                color = TextPrimary
                            )
                            Text(
                                text = "Node offline, breaker fault/outage & power recovery",
                                fontSize = 11.sp,
                                color = TextSecondary
                            )
                        }
                    }
                    IconButton(onClick = onDismiss, modifier = Modifier.size(30.dp)) {
                        Icon(Icons.Default.Close, contentDescription = "Close", tint = TextSecondary)
                    }
                }

                // Toggles Card
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(SurfaceDark)
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Push Notifications", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                            Text("Alert on offline node, breaker fault & power return", fontSize = 10.sp, color = TextSecondary)
                        }
                        Switch(
                            checked = notificationsEnabled,
                            onCheckedChange = onToggleNotifications,
                            colors = SwitchDefaults.colors(checkedThumbColor = BgDark, checkedTrackColor = BrandGreen)
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Background Monitor", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                            Text("Keep watching while app is minimized", fontSize = 10.sp, color = TextSecondary)
                        }
                        Switch(
                            checked = backgroundMonitorEnabled,
                            onCheckedChange = onToggleBackgroundMonitor,
                            colors = SwitchDefaults.colors(checkedThumbColor = BgDark, checkedTrackColor = BrandBlue)
                        )
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedButton(
                        onClick = onSendTestAlert,
                        modifier = Modifier.weight(1f).height(38.dp),
                        shape = RoundedCornerShape(10.dp),
                        contentPadding = PaddingValues(horizontal = 10.dp)
                    ) {
                        Text("Send Test Alert", fontSize = 12.sp, color = BrandBlue, fontWeight = FontWeight.SemiBold)
                    }
                    OutlinedButton(
                        onClick = onClearAlerts,
                        enabled = alerts.isNotEmpty(),
                        modifier = Modifier.height(38.dp),
                        shape = RoundedCornerShape(10.dp),
                        contentPadding = PaddingValues(horizontal = 14.dp)
                    ) {
                        Text("Clear", fontSize = 12.sp, color = TextSecondary)
                    }
                }

                TextButton(
                    onClick = onOpenFullAlerts,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = "Open Full Alerts, Filters & Thresholds →",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = BrandCyan
                    )
                }

                if (alerts.isEmpty()) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(SurfaceDark.copy(alpha = 0.7f))
                            .padding(16.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "No outage or offline alerts yet.\nLive monitor is watching all nodes & main circuit breaker.",
                            fontSize = 12.sp,
                            color = TextSecondary
                        )
                    }
                } else {
                    LazyColumn(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f, fill = false),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(alerts.size) { index ->
                            val item = alerts[index]
                            val (tint, icon) = when (item.severity) {
                                AlertSeverity.CRITICAL -> BrandRed to Icons.Default.Warning
                                AlertSeverity.WARNING -> BrandAmber to Icons.Default.WifiOff
                                AlertSeverity.RECOVERY -> BrandGreen to Icons.Default.CheckCircle
                                AlertSeverity.INFO -> BrandBlue to Icons.Default.Notifications
                            }
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(tint.copy(alpha = 0.12f))
                                    .padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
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
                                        Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(15.dp))
                                        Text(
                                            text = item.title,
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = TextPrimary,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                    Text(
                                        text = timeFormatter.format(Date(item.timestampMs)),
                                        fontSize = 10.sp,
                                        color = TextSecondary
                                    )
                                }
                                Text(
                                    text = item.message,
                                    fontSize = 11.sp,
                                    color = TextSecondary
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun RelayServerConfigDialog(
    profile: ConnectionProfile,
    settingsViewModel: SettingsViewModel,
    onDismiss: () -> Unit,
    onOpenAdvanced: () -> Unit
) {
    val savedHost by settingsViewModel.localHost.collectAsState()
    val savedPort by settingsViewModel.localPort.collectAsState()
    val savedTls by settingsViewModel.useTlsLocal.collectAsState()
    val savedRemoteUrl by settingsViewModel.remoteUrl.collectAsState()
    val savedMode by settingsViewModel.connectionMode.collectAsState()
    val testResult by settingsViewModel.testResult.collectAsState()
    val isTesting by settingsViewModel.isTesting.collectAsState()

    var draftHost by remember(savedHost) { mutableStateOf(savedHost) }
    var draftPort by remember(savedPort) { mutableStateOf(savedPort) }
    var draftTls by remember(savedTls) { mutableStateOf(savedTls) }
    var draftRemoteUrl by remember(savedRemoteUrl) { mutableStateOf(savedRemoteUrl) }
    var draftMode by remember(savedMode) { mutableStateOf(savedMode) }

    val haptic = LocalHapticFeedback.current
    val scrollState = rememberScrollState()

    fun applyDraftToViewModel() {
        val rawHost = draftHost.trim()
        // Allow user to paste "http://192.168.1.5:9200" or "192.168.1.5:9200" cleanly into the IP field
        if (rawHost.startsWith("http://") || rawHost.startsWith("https://")) {
            val isHttps = rawHost.startsWith("https://")
            val stripped = rawHost.removePrefix("https://").removePrefix("http://").substringBefore("/")
            val hostPart = stripped.substringBefore(":")
            val portPart = stripped.substringAfter(":", "")
            if (hostPart.isNotBlank()) draftHost = hostPart
            if (portPart.isNotBlank() && portPart.toIntOrNull() != null) draftPort = portPart
            if (isHttps) draftTls = true
        } else if (rawHost.contains(":") && rawHost.count { it == ':' } == 1) {
            val hostPart = rawHost.substringBefore(":")
            val portPart = rawHost.substringAfter(":")
            if (hostPart.isNotBlank()) draftHost = hostPart
            if (portPart.isNotBlank() && portPart.toIntOrNull() != null) draftPort = portPart
        }

        settingsViewModel.setLocalHost(draftHost.trim())
        settingsViewModel.setLocalPort(draftPort.trim())
        settingsViewModel.setUseTlsLocal(draftTls)
        settingsViewModel.setRemoteUrl(draftRemoteUrl.trim())
        settingsViewModel.setConnectionMode(draftMode)
    }

    val fieldColors = OutlinedTextFieldDefaults.colors(
        focusedBorderColor = BrandGreen,
        unfocusedBorderColor = CardBorder,
        focusedLabelColor = BrandGreen,
        unfocusedLabelColor = TextMuted,
        focusedTextColor = TextPrimary,
        unfocusedTextColor = TextPrimary,
        cursorColor = BrandGreen
    )

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = CardDark,
            tonalElevation = 8.dp,
            border = androidx.compose.foundation.BorderStroke(1.dp, CardBorder)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(scrollState)
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Relay Server Settings",
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary
                        )
                        Text(
                            text = "Active: ${profile.activeBaseUrl}",
                            fontSize = 11.sp,
                            color = TextSecondary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = "Close",
                            tint = TextSecondary
                        )
                    }
                }

                // Route Mode Selector
                Text(
                    text = "Connection Mode",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = TextSecondary
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    listOf(
                        ConnectionMode.AUTO to "Auto",
                        ConnectionMode.LOCAL_ONLY to "LAN IP",
                        ConnectionMode.REMOTE_ONLY to "Web URL"
                    ).forEach { (mode, label) ->
                        val selected = draftMode == mode
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(10.dp))
                                .background(if (selected) BrandBlue else SurfaceDark)
                                .clickable { draftMode = mode }
                                .padding(vertical = 8.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = label,
                                fontSize = 12.sp,
                                fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                color = if (selected) Color.White else TextSecondary
                            )
                        }
                    }
                }

                // Quick IP Presets
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    listOf("192.168.1.2", "192.168.1.1", "10.0.2.2").forEach { ipPreset ->
                        val selected = draftHost.trim() == ipPreset
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(if (selected) BrandBlue.copy(alpha = 0.25f) else SurfaceDark)
                                .clickable { draftHost = ipPreset }
                                .padding(horizontal = 10.dp, vertical = 5.dp)
                        ) {
                            Text(
                                text = ipPreset,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (selected) BrandBlue else TextSecondary
                            )
                        }
                    }
                }

                OutlinedTextField(
                    value = draftHost,
                    onValueChange = { draftHost = it },
                    label = { Text("Relay Server IP / Host") },
                    placeholder = { Text("192.168.1.2") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    colors = fieldColors
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    OutlinedTextField(
                        value = draftPort,
                        onValueChange = { draftPort = it.filter { ch -> ch.isDigit() } },
                        label = { Text("Port") },
                        placeholder = { Text("9200") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f),
                        colors = fieldColors
                    )

                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(SurfaceDark)
                            .clickable { draftTls = !draftTls }
                            .padding(horizontal = 10.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Checkbox(
                            checked = draftTls,
                            onCheckedChange = { draftTls = it },
                            colors = CheckboxDefaults.colors(checkedColor = BrandGreen),
                            modifier = Modifier.size(20.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("HTTPS (9443)", fontSize = 11.sp, color = TextPrimary)
                    }
                }

                OutlinedTextField(
                    value = draftRemoteUrl,
                    onValueChange = { draftRemoteUrl = it },
                    label = { Text("Web URL (Remote / Custom)") },
                    placeholder = { Text("https://home.yourdomain.com") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    colors = fieldColors
                )

                testResult?.let { result ->
                    val isSuccess = result.startsWith("Success")
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (isSuccess) BrandGreenGlow else BrandRed.copy(alpha = 0.15f))
                            .padding(10.dp)
                    ) {
                        Text(
                            text = result,
                            fontSize = 12.sp,
                            color = if (isSuccess) BrandGreen else BrandRed,
                            fontWeight = FontWeight.Medium
                        )
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedButton(
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            applyDraftToViewModel()
                            settingsViewModel.testConnection()
                        },
                        modifier = Modifier
                            .weight(1f)
                            .height(44.dp),
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = BrandBlue)
                    ) {
                        if (isTesting) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(16.dp),
                                color = BrandBlue,
                                strokeWidth = 2.dp
                            )
                        } else {
                            Text("Test Ping", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }

                    Button(
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            applyDraftToViewModel()
                            settingsViewModel.saveSettings()
                            onDismiss()
                        },
                        modifier = Modifier
                            .weight(1.2f)
                            .height(44.dp),
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = BrandGreen)
                    ) {
                        Text(
                            text = "Save & Connect",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = BgDark
                        )
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    TextButton(onClick = onOpenAdvanced) {
                        Text(
                            text = "Full Network & Auth Token",
                            fontSize = 12.sp,
                            color = TextSecondary
                        )
                    }
                    TextButton(onClick = onDismiss) {
                        Text("Cancel", fontSize = 12.sp, color = TextSecondary)
                    }
                }
            }
        }
    }
}

@Composable
fun KpiMetricCard(
    title: String,
    value: String,
    icon: ImageVector,
    tint: Color,
    modifier: Modifier = Modifier
) {
    GlassCard(
        modifier = modifier,
        borderColor = CardBorder.copy(alpha = 0.55f),
        backgroundColor = CardDark.copy(alpha = 0.92f),
        contentPadding = PaddingValues(14.dp)
    ) {
        Column {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(34.dp)
                        .clip(RoundedCornerShape(9.dp))
                        .background(tint.copy(alpha = 0.16f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = null,
                        tint = tint,
                        modifier = Modifier.size(19.dp)
                    )
                }
            }
            Spacer(modifier = Modifier.height(10.dp))
            Text(
                text = value,
                fontSize = 20.sp,
                fontWeight = FontWeight.Bold,
                color = TextPrimary
            )
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = title,
                fontSize = 12.sp,
                color = TextSecondary
            )
        }
    }
}

@Composable
fun QuickActionButton(
    label: String,
    icon: ImageVector,
    color: Color,
    bgColor: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .height(74.dp)
            .clip(RoundedCornerShape(16.dp))
            .background(bgColor)
            .clickable(onClick = onClick)
            .padding(8.dp),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = label,
                tint = color,
                modifier = Modifier.size(22.dp)
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = label,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                color = color
            )
        }
    }
}

@Composable
private fun MainsTelemetryTile(
    label: String,
    value: String,
    icon: ImageVector,
    tint: Color,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .background(BgDark.copy(alpha = 0.55f))
            .padding(horizontal = 10.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Icon(
                imageVector = icon,
                contentDescription = label,
                tint = tint,
                modifier = Modifier.size(13.dp)
            )
            Text(
                text = label,
                fontSize = 11.sp,
                color = TextSecondary,
                maxLines = 1
            )
        }
        Text(
            text = value,
            fontSize = 15.sp,
            fontWeight = FontWeight.Bold,
            color = TextPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun CompactCategoryMetricTile(
    label: String,
    value: String,
    icon: ImageVector,
    tint: Color,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .background(SurfaceDark.copy(alpha = 0.92f))
            .border(1.dp, CardBorder, RoundedCornerShape(14.dp))
            .clickable(onClick = onClick)
            .padding(vertical = 10.dp, horizontal = 6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Icon(icon, contentDescription = label, tint = tint, modifier = Modifier.size(18.dp))
        Text(value, color = TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.Bold, maxLines = 1)
        Text(label, color = TextSecondary, fontSize = 10.sp, maxLines = 1)
    }
}

@Composable
private fun DashboardRoomPreviewTile(
    roomName: String,
    activeCount: Int,
    totalCount: Int,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val (icon, gStart, gEnd) = when {
        roomName.contains("bed", true) -> Triple(Icons.Default.Bed, Color(0xFF1E294A), Color(0xFF2E1E4A))
        roomName.contains("living", true) -> Triple(Icons.Default.Weekend, Color(0xFF192B3E), Color(0xFF282438))
        roomName.contains("tv", true) -> Triple(Icons.Default.Tv, Color(0xFF172B47), Color(0xFF111C33))
        roomName.contains("kitchen", true) -> Triple(Icons.Default.SoupKitchen, Color(0xFF2A261E), Color(0xFF181C2E))
        else -> Triple(Icons.Default.MeetingRoom, Color(0xFF19273D), Color(0xFF101929))
    }

    Box(
        modifier = modifier
            .height(92.dp)
            .clip(RoundedCornerShape(14.dp))
            .background(Brush.linearGradient(listOf(gStart, gEnd)))
            .border(
                1.dp,
                if (activeCount > 0) BrandGreen.copy(alpha = 0.55f) else CardBorder,
                RoundedCornerShape(14.dp)
            )
            .clickable(onClick = onClick)
            .padding(11.dp)
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = Color.White.copy(alpha = 0.16f),
            modifier = Modifier
                .align(Alignment.TopEnd)
                .size(38.dp)
        )
        Column(
            modifier = Modifier.align(Alignment.BottomStart),
            verticalArrangement = Arrangement.spacedBy(3.dp)
        ) {
            Text(
                text = roomName,
                color = TextPrimary,
                fontSize = 13.sp,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                Box(
                    modifier = Modifier
                        .size(7.dp)
                        .clip(CircleShape)
                        .background(if (activeCount > 0) BrandGreen else TextMuted)
                )
                Text(
                    text = "$activeCount / $totalCount ON",
                    color = if (activeCount > 0) BrandGreen else TextSecondary,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Medium
                )
            }
        }
    }
}
