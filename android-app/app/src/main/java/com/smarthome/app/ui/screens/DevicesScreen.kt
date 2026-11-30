package com.smarthome.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smarthome.app.ui.components.GlassCard
import com.smarthome.app.ui.theme.*
import com.smarthome.app.viewmodel.HomeViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DevicesScreen(
    viewModel: HomeViewModel,
    onNavigateToRelays: () -> Unit,
    onNavigateToBreaker: () -> Unit,
    onNavigateBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val bootstrap by viewModel.bootstrapState.collectAsState()
    val profile by viewModel.connectionProfile.collectAsState()
    val activeFilter by viewModel.deviceFilter.collectAsState()
    val searchQuery by viewModel.deviceSearchQuery.collectAsState()

    val allNodes = bootstrap.nodes

    val onlineCount = allNodes.count { it.isOnline }
    val offlineCount = allNodes.count { !it.isOnline }

    val filteredNodes = remember(allNodes, activeFilter, searchQuery) {
        allNodes.filter { node ->
            val matchesFilter = when (activeFilter) {
                "Online" -> node.isOnline
                "Offline" -> !node.isOnline
                else -> true
            }
            val matchesSearch = searchQuery.isBlank() ||
                    node.name.contains(searchQuery, ignoreCase = true) ||
                    node.ip.contains(searchQuery, ignoreCase = true) ||
                    node.nodeId.contains(searchQuery, ignoreCase = true)

            matchesFilter && matchesSearch
        }
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BgDark)
            .padding(horizontal = 16.dp)
    ) {
        // 1. Top Header with title and relays icon
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 12.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                IconButton(onClick = onNavigateBack) {
                    Icon(
                        imageVector = Icons.Default.Menu,
                        contentDescription = "Menu",
                        tint = TextPrimary
                    )
                }
                Text(
                    text = "Devices (${allNodes.size})",
                    style = MaterialTheme.typography.headlineMedium,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary
                )
            }

            IconButton(onClick = onNavigateToRelays) {
                Icon(
                    imageVector = Icons.Default.ToggleOn,
                    contentDescription = "Relays",
                    tint = BrandBlue
                )
            }
        }

        // 2. Filter Chips Row: All | Online | Offline
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            DeviceFilterChip(
                label = "All (${allNodes.size})",
                selected = activeFilter == "All",
                onClick = { viewModel.setDeviceFilter("All") }
            )
            DeviceFilterChip(
                label = "Online ($onlineCount)",
                selected = activeFilter == "Online",
                dotColor = BrandGreen,
                onClick = { viewModel.setDeviceFilter("Online") }
            )
            DeviceFilterChip(
                label = "Offline ($offlineCount)",
                selected = activeFilter == "Offline",
                dotColor = SwitchOffThumb,
                onClick = { viewModel.setDeviceFilter("Offline") }
            )
        }

        Spacer(modifier = Modifier.height(14.dp))

        // 3. Search Bar
        OutlinedTextField(
            value = searchQuery,
            onValueChange = { viewModel.setDeviceSearchQuery(it) },
            placeholder = { Text("Search device (name, IP, node ID)...", color = TextMuted, fontSize = 13.sp) },
            leadingIcon = {
                Icon(
                    imageVector = Icons.Default.Search,
                    contentDescription = "Search",
                    tint = TextMuted,
                    modifier = Modifier.size(20.dp)
                )
            },
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp),
            shape = RoundedCornerShape(16.dp),
            colors = OutlinedTextFieldDefaults.colors(
                focusedContainerColor = SurfaceDark,
                unfocusedContainerColor = SurfaceDark,
                focusedBorderColor = BrandBlue,
                unfocusedBorderColor = CardBorder.copy(alpha = 0.5f),
                focusedTextColor = TextPrimary,
                unfocusedTextColor = TextPrimary
            ),
            singleLine = true
        )

        Spacer(modifier = Modifier.height(16.dp))

        // 4. Device Cards List
        if (filteredNodes.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f),
                contentAlignment = Alignment.Center
            ) {
                GlassCard(
                    modifier = Modifier.fillMaxWidth(),
                    contentPadding = PaddingValues(24.dp)
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(
                            imageVector = Icons.Default.DevicesOther,
                            contentDescription = null,
                            tint = TextMuted,
                            modifier = Modifier.size(40.dp)
                        )
                        Spacer(modifier = Modifier.height(12.dp))
                        Text(
                            text = if (allNodes.isEmpty()) "No Devices Connected" else "No Matching Devices",
                            fontSize = 16.sp,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = if (allNodes.isEmpty()) "Connect your ESP8266 or smart breaker to ${profile.activeBaseUrl}"
                            else "No devices match the filter '$activeFilter' and search '$searchQuery'",
                            fontSize = 12.sp,
                            color = TextSecondary
                        )
                    }
                }
            }
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                verticalArrangement = Arrangement.spacedBy(12.dp),
                contentPadding = PaddingValues(bottom = 90.dp)
            ) {
                items(filteredNodes, key = { it.nodeId }) { node ->
                    val isBreaker = node.name.contains("Breaker", ignoreCase = true) || node.nodeId.contains("30487", ignoreCase = true)

                    GlassCard(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                if (isBreaker) onNavigateToBreaker() else onNavigateToRelays()
                            },
                        borderColor = if (node.isOnline) BrandGreen.copy(alpha = 0.35f) else CardBorder.copy(alpha = 0.3f),
                        backgroundColor = SurfaceDark.copy(alpha = 0.85f),
                        contentPadding = PaddingValues(14.dp)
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
                                        .background(if (node.isOnline) BrandBlue.copy(alpha = 0.15f) else SwitchOffBg),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        imageVector = if (isBreaker) Icons.Default.Bolt else Icons.Default.Memory,
                                        contentDescription = null,
                                        tint = if (node.isOnline) BrandBlue else TextMuted,
                                        modifier = Modifier.size(22.dp)
                                    )
                                }

                                Column {
                                    Text(
                                        text = node.name.ifBlank { node.nodeId },
                                        fontSize = 15.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = TextPrimary
                                    )
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text(
                                        text = "${node.nodeId} • ${if (node.ip.isNotBlank()) node.ip else "No IP"}",
                                        fontSize = 12.sp,
                                        color = TextSecondary
                                    )
                                    if (node.freeHeap > 0) {
                                        Text(
                                            text = "Free Heap: ${node.freeHeap / 1024} KB • RSSI: ${node.rssi} dBm",
                                            fontSize = 11.sp,
                                            color = TextMuted
                                        )
                                    }
                                }
                            }

                            // Status Pill
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(
                                        if (node.isOnline) BrandGreen.copy(alpha = 0.15f)
                                        else SwitchOffBg
                                    )
                                    .padding(horizontal = 10.dp, vertical = 5.dp)
                            ) {
                                Text(
                                    text = if (node.isOnline) "Online" else "Offline",
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = if (node.isOnline) BrandGreen else TextMuted
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
