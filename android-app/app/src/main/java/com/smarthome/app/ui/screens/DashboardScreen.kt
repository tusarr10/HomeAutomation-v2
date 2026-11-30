package com.smarthome.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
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
import com.smarthome.app.data.model.ConnectionState
import com.smarthome.app.ui.components.GlassCard
import com.smarthome.app.ui.theme.*
import com.smarthome.app.viewmodel.HomeViewModel

@Composable
fun DashboardScreen(
    viewModel: HomeViewModel,
    onNavigateToRooms: () -> Unit,
    onNavigateToBreaker: () -> Unit,
    onNavigateToSettings: () -> Unit,
    onNavigateToFloorPlan: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val bootstrap by viewModel.bootstrapState.collectAsState()
    val profile by viewModel.connectionProfile.collectAsState()
    val isRefreshing by viewModel.isRefreshing.collectAsState()

    val breaker = bootstrap.breaker
    val relays = bootstrap.relays
    val nodes = bootstrap.nodes
    val haptic = LocalHapticFeedback.current

    val onlineNodesCount = nodes.count { it.isOnline }
    val totalNodesCount = nodes.size
    val activeRelaysCount = relays.count { it.state }
    val isConnected = profile.connectionState == ConnectionState.CONNECTED_LAN || profile.connectionState == ConnectionState.CONNECTED_REMOTE

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .background(BgDark)
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
        contentPadding = PaddingValues(top = 16.dp, bottom = 90.dp)
    ) {
        // 1. Top Header Bar (SmartHome + Home Selector + Notification & Profile)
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
                    Box(
                        modifier = Modifier
                            .size(42.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(BrandBlue),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.Bolt,
                            contentDescription = null,
                            tint = Color.White,
                            modifier = Modifier.size(26.dp)
                        )
                    }

                    Column {
                        Text(
                            text = "SmartHome",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary
                        )
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                            modifier = Modifier.clickable { onNavigateToSettings() }
                        ) {
                            Text(
                                text = "Home: ${bootstrap.homes.firstOrNull()?.name ?: "Primary Residence"}",
                                fontSize = 12.sp,
                                color = TextSecondary
                            )
                            Icon(
                                imageVector = Icons.Default.KeyboardArrowDown,
                                contentDescription = null,
                                tint = TextSecondary,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                    }
                }

                Row(
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    // Notification Bell with unread badge
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(CircleShape)
                            .background(SurfaceDark),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.NotificationsNone,
                            contentDescription = "Notifications",
                            tint = TextPrimary,
                            modifier = Modifier.size(20.dp)
                        )
                        if (isConnected) {
                            Box(
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .padding(6.dp)
                                    .size(7.dp)
                                    .clip(CircleShape)
                                    .background(BrandGreen)
                            )
                        }
                    }

                    // Settings / Profile Avatar
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(CircleShape)
                            .background(BrandBlue.copy(alpha = 0.2f))
                            .clickable { onNavigateToSettings() },
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.Person,
                            contentDescription = "Profile",
                            tint = BrandBlue,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }
            }
        }

        // 2. Real System Connection Banner
        item {
            if (isConnected) {
                GlassCard(
                    modifier = Modifier.fillMaxWidth(),
                    borderColor = BrandGreen.copy(alpha = 0.5f),
                    backgroundColor = CardDark.copy(alpha = 0.9f),
                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp)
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
                                    .size(32.dp)
                                    .clip(CircleShape)
                                    .background(BrandGreen.copy(alpha = 0.2f)),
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
                                    text = "Live: ${profile.activeBaseUrl} (${profile.latencyMs}ms)",
                                    fontSize = 12.sp,
                                    color = TextSecondary
                                )
                            }
                        }

                        IconButton(onClick = { viewModel.refresh() }) {
                            if (isRefreshing) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(18.dp),
                                    color = BrandGreen,
                                    strokeWidth = 2.dp
                                )
                            } else {
                                Icon(
                                    imageVector = Icons.Default.Refresh,
                                    contentDescription = "Refresh",
                                    tint = TextSecondary,
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        }
                    }
                }
            } else {
                // Disconnected / Offline Alert Card
                GlassCard(
                    modifier = Modifier.fillMaxWidth(),
                    borderColor = BrandAmber.copy(alpha = 0.6f),
                    backgroundColor = BrandAmber.copy(alpha = 0.1f),
                    contentPadding = PaddingValues(16.dp)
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
                                modifier = Modifier.size(24.dp)
                            )
                            Text(
                                text = "Connecting to ${profile.activeBaseUrl}...",
                                fontSize = 15.sp,
                                fontWeight = FontWeight.Bold,
                                color = BrandAmber
                            )
                        }
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = profile.lastErrorMessage ?: "Connecting to edge gateway. Please verify device Wi-Fi or update IP in Settings.",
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
                                Text("Retry Connection", fontSize = 12.sp)
                            }
                            OutlinedButton(
                                onClick = onNavigateToSettings,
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

        // 3. KPI Grid (4 Cards row pairs)
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                KpiMetricCard(
                    title = "Devices Online",
                    value = "$onlineNodesCount/$totalNodesCount",
                    icon = Icons.Default.Devices,
                    tint = BrandGreen,
                    modifier = Modifier.weight(1f)
                )
                KpiMetricCard(
                    title = "Relays",
                    value = "${relays.size}",
                    icon = Icons.Default.ToggleOn,
                    tint = BrandAmber,
                    modifier = Modifier.weight(1f)
                )
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                KpiMetricCard(
                    title = "Mains Voltage",
                    value = "%.0f V".format(breaker.displayVoltage),
                    icon = Icons.Default.Bolt,
                    tint = BrandAmber,
                    modifier = Modifier
                        .weight(1f)
                        .clickable { onNavigateToBreaker() }
                )
                KpiMetricCard(
                    title = "Load Current",
                    value = "%.2f A".format(breaker.displayCurrent),
                    icon = Icons.Default.Timeline,
                    tint = BrandCyan,
                    modifier = Modifier
                        .weight(1f)
                        .clickable { onNavigateToBreaker() }
                )
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                val powerText = if (breaker.displayPower >= 1000.0) {
                    "%.2f kW".format(breaker.displayPower / 1000.0)
                } else {
                    "%.0f W".format(breaker.displayPower)
                }

                KpiMetricCard(
                    title = "Active Power",
                    value = powerText,
                    icon = Icons.Default.FlashOn,
                    tint = BrandGreen,
                    modifier = Modifier
                        .weight(1f)
                        .clickable { onNavigateToBreaker() }
                )
                KpiMetricCard(
                    title = "Today Energy",
                    value = "%.1f kWh".format(breaker.displayEnergy),
                    icon = Icons.Default.ElectricMeter,
                    tint = Color(0xFFA855F7),
                    modifier = Modifier
                        .weight(1f)
                        .clickable { onNavigateToBreaker() }
                )
            }
        }

        // 4. Quick Control Section
        item {
            Column(modifier = Modifier.fillMaxWidth()) {
                Text(
                    text = "Quick Control",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary
                )
                Spacer(modifier = Modifier.height(10.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    QuickActionButton(
                        label = "All ON",
                        icon = Icons.Default.PowerSettingsNew,
                        color = BrandGreen,
                        bgColor = BrandGreen.copy(alpha = 0.25f),
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            viewModel.triggerQuickScene("all on")
                        },
                        modifier = Modifier.weight(1f)
                    )

                    QuickActionButton(
                        label = "All OFF",
                        icon = Icons.Default.PowerOff,
                        color = BrandRed,
                        bgColor = BrandRed.copy(alpha = 0.25f),
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            viewModel.triggerQuickScene("all off")
                        },
                        modifier = Modifier.weight(1f)
                    )

                    QuickActionButton(
                        label = "Home",
                        icon = Icons.Default.Home,
                        color = BrandBlue,
                        bgColor = BrandBlue.copy(alpha = 0.25f),
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            viewModel.triggerQuickScene("home")
                        },
                        modifier = Modifier.weight(1f)
                    )

                    QuickActionButton(
                        label = "Away",
                        icon = Icons.Default.ExitToApp,
                        color = Color(0xFFA855F7),
                        bgColor = Color(0xFFA855F7).copy(alpha = 0.25f),
                        onClick = {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            viewModel.triggerQuickScene("away")
                        },
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }

        // 5. Floor Plan Blueprint Shortcut Banner
        item {
            val firstRoomName = relays.firstOrNull()?.room ?: "Living Room"
            GlassCard(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onNavigateToFloorPlan(firstRoomName) },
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
                                .background(BrandBlue.copy(alpha = 0.2f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.Layers,
                                contentDescription = null,
                                tint = BrandBlue,
                                modifier = Modifier.size(24.dp)
                            )
                        }

                        Column {
                            Text(
                                text = "Interactive 2D Blueprint",
                                fontSize = 15.sp,
                                fontWeight = FontWeight.Bold,
                                color = TextPrimary
                            )
                            Text(
                                text = "$firstRoomName • $activeRelaysCount Active Relays",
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
}
