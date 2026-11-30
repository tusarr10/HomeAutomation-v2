package com.smarthome.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smarthome.app.ui.components.GlassCard
import com.smarthome.app.ui.theme.*

@Composable
fun SettingsManagementScreen(
    onNavigateToSystemNetwork: () -> Unit,
    onNavigateBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BgDark)
            .padding(16.dp)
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
                    imageVector = Icons.Default.Menu,
                    contentDescription = "Menu",
                    tint = TextPrimary
                )
            }
            Spacer(modifier = Modifier.width(8.dp))
            Text(
                text = "Settings",
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.Bold,
                color = TextPrimary
            )
        }

        Spacer(modifier = Modifier.height(10.dp))

        // 2. User Profile Card: Admin • Administrator
        GlassCard(
            modifier = Modifier.fillMaxWidth(),
            backgroundColor = CardDark.copy(alpha = 0.95f),
            borderColor = CardBorder.copy(alpha = 0.5f),
            contentPadding = PaddingValues(16.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(48.dp)
                        .clip(CircleShape)
                        .background(BrandBlue),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "A",
                        fontSize = 20.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )
                }

                Column {
                    Text(
                        text = "Admin",
                        fontSize = 17.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = "Administrator",
                        fontSize = 13.sp,
                        color = TextSecondary
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(20.dp))

        // 3. Settings List
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(10.dp),
            contentPadding = PaddingValues(bottom = 90.dp)
        ) {
            item {
                SettingsMenuRow(
                    title = "Homes & Rooms",
                    icon = Icons.Default.Home,
                    tint = BrandBlue,
                    onClick = {}
                )
            }

            item {
                SettingsMenuRow(
                    title = "Users & RBAC",
                    icon = Icons.Default.Group,
                    tint = Color(0xFFA855F7),
                    onClick = {}
                )
            }

            item {
                SettingsMenuRow(
                    title = "Device Grouping",
                    icon = Icons.Default.GridView,
                    tint = BrandCyan,
                    onClick = {}
                )
            }

            item {
                SettingsMenuRow(
                    title = "OTA Updates",
                    icon = Icons.Default.SystemUpdate,
                    tint = BrandAmber,
                    onClick = {}
                )
            }

            item {
                SettingsMenuRow(
                    title = "Backup & Restore",
                    icon = Icons.Default.Backup,
                    tint = BrandGreen,
                    onClick = {}
                )
            }

            item {
                SettingsMenuRow(
                    title = "System & Network",
                    icon = Icons.Default.Router,
                    tint = BrandBlue,
                    subtitle = "Relay Server IP, Port 9200, Web URL, TLS",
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
        backgroundColor = SurfaceDark.copy(alpha = 0.85f),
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
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = tint,
                    modifier = Modifier.size(22.dp)
                )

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
