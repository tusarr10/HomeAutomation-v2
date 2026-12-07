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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smarthome.app.data.model.ConnectionState
import com.smarthome.app.ui.components.GlassCard
import com.smarthome.app.ui.theme.*
import com.smarthome.app.viewmodel.HomeViewModel

@Composable
fun SettingsManagementScreen(
    viewModel: HomeViewModel,
    onNavigateToRooms: () -> Unit,
    onNavigateToBreaker: () -> Unit,
    onNavigateToAnalytics: () -> Unit,
    onNavigateToSensors: () -> Unit,
    onNavigateToRelays: () -> Unit,
    onNavigateToUsers: () -> Unit,
    onNavigateToAlerts: () -> Unit,
    onNavigateToSystemNetwork: () -> Unit,
    onNavigateBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val profile by viewModel.connectionProfile.collectAsState()
    val users by viewModel.usersState.collectAsState()
    val primaryUser = users.firstOrNull()
    val isConnected = profile.connectionState == ConnectionState.CONNECTED_LAN || profile.connectionState == ConnectionState.CONNECTED_REMOTE

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BgDark)
            .padding(horizontal = 16.dp)
    ) {
        // 1. Top Header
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
            Spacer(modifier = Modifier.width(6.dp))
            Text(
                text = "Settings",
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.Bold,
                color = TextPrimary
            )
        }

        // 2. User Profile Card
        GlassCard(
            modifier = Modifier
                .fillMaxWidth()
                .clickable { onNavigateToUsers() },
            backgroundColor = CardDark.copy(alpha = 0.95f),
            borderColor = CardBorder.copy(alpha = 0.55f),
            contentPadding = PaddingValues(16.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(48.dp)
                            .clip(CircleShape)
                            .background(BrandBlue),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = primaryUser?.displayName?.firstOrNull()?.uppercase() ?: "A",
                            fontSize = 20.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                    }

                    Column {
                        Text(
                            text = primaryUser?.displayName ?: "Admin",
                            fontSize = 17.sp,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = primaryUser?.displayRole ?: "Administrator",
                            fontSize = 13.sp,
                            color = TextSecondary
                        )
                    }
                }
                Icon(Icons.Default.ChevronRight, contentDescription = null, tint = TextMuted)
            }
        }

        Spacer(modifier = Modifier.height(18.dp))

        // 3. Settings & Feature Navigation Menu
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(10.dp),
            contentPadding = PaddingValues(bottom = 24.dp)
        ) {
            item {
                SettingsMenuRow(
                    title = "Smart Breaker & Protection",
                    subtitle = "Live voltage, current, contactor & DP controls",
                    icon = Icons.Default.Bolt,
                    tint = BrandAmber,
                    onClick = onNavigateToBreaker
                )
            }

            item {
                SettingsMenuRow(
                    title = "Energy Analytics & Cost",
                    subtitle = "24h / 7d / 30d consumption history & bill estimate",
                    icon = Icons.Default.ShowChart,
                    tint = BrandCyan,
                    onClick = onNavigateToAnalytics
                )
            }

            item {
                SettingsMenuRow(
                    title = "Sensors & Telemetry",
                    subtitle = "Node diagnostics, RSSI, heap & sensor inputs",
                    icon = Icons.Default.Sensors,
                    tint = BrandGreen,
                    onClick = onNavigateToSensors
                )
            }

            item {
                SettingsMenuRow(
                    title = "Relays & I/O Control",
                    subtitle = "All channels by device, room, or function",
                    icon = Icons.Default.ToggleOn,
                    tint = BrandBlueLight,
                    onClick = onNavigateToRelays
                )
            }

            item {
                SettingsMenuRow(
                    title = "Homes & Rooms",
                    subtitle = "Manage residences, rooms & floor layouts",
                    icon = Icons.Default.Home,
                    tint = BrandBlueLight,
                    onClick = onNavigateToRooms
                )
            }

            item {
                SettingsMenuRow(
                    title = "Power & Node Alerts",
                    subtitle = "Notification filters, alert history, thresholds & battery exemption",
                    icon = Icons.Default.NotificationsActive,
                    tint = BrandAmber,
                    onClick = onNavigateToAlerts
                )
            }

            item {
                SettingsMenuRow(
                    title = "Users & RBAC",
                    subtitle = "${users.size.coerceAtLeast(1)} active access accounts",
                    icon = Icons.Default.Group,
                    tint = BrandPurple,
                    onClick = onNavigateToUsers
                )
            }

            item {
                SettingsMenuRow(
                    title = "System & Network",
                    subtitle = if (isConnected) "Connected: ${profile.activeBaseUrl}" else "Configure IP (192.168.1.2:9200) or Web URL",
                    icon = Icons.Default.Router,
                    tint = if (isConnected) BrandGreen else BrandAmber,
                    onClick = onNavigateToSystemNetwork
                )
            }
        }
    }
}

@Composable
fun SettingsMenuRow(
    title: String,
    icon: ImageVector,
    tint: Color,
    subtitle: String? = null,
    onClick: () -> Unit
) {
    GlassCard(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick),
        backgroundColor = SurfaceDark.copy(alpha = 0.9f),
        borderColor = CardBorder.copy(alpha = 0.5f),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(14.dp),
                modifier = Modifier.weight(1f)
            ) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(tint.copy(alpha = 0.16f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = null,
                        tint = tint,
                        modifier = Modifier.size(20.dp)
                    )
                }

                Column {
                    Text(
                        text = title,
                        fontSize = 15.sp,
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
