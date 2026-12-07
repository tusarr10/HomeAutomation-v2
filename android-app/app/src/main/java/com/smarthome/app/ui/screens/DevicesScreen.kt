package com.smarthome.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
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
    onNavigateToNodeDetail: (String) -> Unit,
    onNavigateToRelays: () -> Unit,
    onNavigateToSensors: () -> Unit,
    onNavigateToBreaker: () -> Unit,
    onNavigateBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val bootstrap by viewModel.bootstrapState.collectAsState()
    val profile by viewModel.connectionProfile.collectAsState()
    val activeFilter by viewModel.deviceFilter.collectAsState()
    val activeRoomFilter by viewModel.deviceRoomFilter.collectAsState()
    val searchQuery by viewModel.deviceSearchQuery.collectAsState()

    val allNodes = bootstrap.nodes
    val breaker = bootstrap.breaker

    val roomFilterOptions = remember(bootstrap.rooms, allNodes) {
        val fromRooms = bootstrap.rooms.map { it.name }
        val fromNodes = allNodes.map { it.resolvedRoom }.filter { it != "Unassigned" }
        (listOf("All Rooms") + (fromRooms + fromNodes).distinct()).distinct()
    }

    val onlineCount = allNodes.count { it.resolvedOnline }
    val offlineCount = allNodes.count { !it.resolvedOnline }

    val filteredNodes = remember(allNodes, activeFilter, activeRoomFilter, searchQuery) {
        allNodes.filter { node ->
            val matchesStatus = when (activeFilter) {
                "Online" -> node.resolvedOnline
                "Offline" -> !node.resolvedOnline
                else -> true
            }
            val matchesRoom = activeRoomFilter == "All Rooms" ||
                    node.resolvedRoom.equals(activeRoomFilter, ignoreCase = true) ||
                    (node.room?.equals(activeRoomFilter, ignoreCase = true) == true)

            val matchesSearch = searchQuery.isBlank() ||
                    node.resolvedName.contains(searchQuery, ignoreCase = true) ||
                    node.resolvedIp.contains(searchQuery, ignoreCase = true) ||
                    node.resolvedMac.contains(searchQuery, ignoreCase = true) ||
                    node.resolvedRoom.contains(searchQuery, ignoreCase = true) ||
                    node.resolvedNodeId.contains(searchQuery, ignoreCase = true)

            matchesStatus && matchesRoom && matchesSearch
        }
    }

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
                .padding(vertical = 10.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                IconButton(onClick = onNavigateBack) {
                    Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                }
                Text(
                    text = "Devices",
                    style = MaterialTheme.typography.headlineMedium,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary
                )
            }

            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                IconButton(onClick = { viewModel.batchPingNodes() }) {
                    Icon(Icons.Default.NetworkCheck, contentDescription = "Ping Fleet", tint = BrandGreen)
                }
                IconButton(onClick = onNavigateToSensors) {
                    Icon(Icons.Default.Sensors, contentDescription = "Sensors", tint = BrandCyan)
                }
                IconButton(onClick = onNavigateToRelays) {
                    Icon(Icons.Default.ToggleOn, contentDescription = "Relays", tint = BrandBlueLight)
                }
            }
        }

        // 2. Online Status Filter Chips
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

        Spacer(modifier = Modifier.height(10.dp))

        // 3. Room Filter Chips Row (Filter devices by assigned Room)
        LazyRow(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            items(roomFilterOptions) { roomOpt ->
                val isSel = activeRoomFilter == roomOpt
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (isSel) BrandGreenGlow else SurfaceDark)
                        .clickable { viewModel.setDeviceRoomFilter(roomOpt) }
                        .padding(horizontal = 12.dp, vertical = 6.dp)
                ) {
                    Text(
                        text = roomOpt,
                        fontSize = 11.sp,
                        fontWeight = if (isSel) FontWeight.Bold else FontWeight.Medium,
                        color = if (isSel) BrandGreen else TextSecondary
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        // 4. Search Bar
        OutlinedTextField(
            value = searchQuery,
            onValueChange = { viewModel.setDeviceSearchQuery(it) },
            placeholder = { Text("Search name, IP, MAC, room, node ID...", color = TextMuted, fontSize = 13.sp) },
            leadingIcon = {
                Icon(Icons.Default.Search, contentDescription = "Search", tint = TextMuted, modifier = Modifier.size(20.dp))
            },
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp),
            shape = RoundedCornerShape(16.dp),
            colors = OutlinedTextFieldDefaults.colors(
                focusedContainerColor = SurfaceDark,
                unfocusedContainerColor = SurfaceDark,
                focusedBorderColor = BrandBlueLight,
                unfocusedBorderColor = CardBorder.copy(alpha = 0.5f),
                focusedTextColor = TextPrimary,
                unfocusedTextColor = TextPrimary
            ),
            singleLine = true
        )

        Spacer(modifier = Modifier.height(12.dp))

        // 5. Device Cards List
        if (filteredNodes.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f),
                contentAlignment = Alignment.Center
            ) {
                GlassCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(24.dp)) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                        Icon(Icons.Default.DevicesOther, contentDescription = null, tint = TextMuted, modifier = Modifier.size(40.dp))
                        Spacer(modifier = Modifier.height(12.dp))
                        Text(
                            text = if (allNodes.isEmpty()) "No Devices Connected" else "No Matching Devices",
                            fontSize = 16.sp,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = if (allNodes.isEmpty()) "Connect ESP8266/ESP32 nodes to ${profile.activeBaseUrl}"
                            else "No devices in '$activeRoomFilter' match '$activeFilter'.",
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
                contentPadding = PaddingValues(bottom = 24.dp)
            ) {
                items(filteredNodes, key = { it.resolvedNodeId }) { node ->
                    val nid = node.resolvedNodeId
                    val isBreaker = node.resolvedName.contains("Breaker", ignoreCase = true) || nid.contains("30487", ignoreCase = true)
                    val channelCount = bootstrap.relays.count { it.nodeId == nid }.takeIf { it > 0 } ?: node.relaysCount

                    GlassCard(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                if (isBreaker) onNavigateToBreaker() else onNavigateToNodeDetail(nid)
                            },
                        borderColor = if (node.resolvedOnline) BrandGreen.copy(alpha = 0.38f) else CardBorder.copy(alpha = 0.4f),
                        backgroundColor = SurfaceDark.copy(alpha = 0.94f),
                        contentPadding = PaddingValues(14.dp)
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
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
                                    Box(
                                        modifier = Modifier
                                            .size(42.dp)
                                            .clip(RoundedCornerShape(10.dp))
                                            .background(if (node.resolvedOnline) BrandBlue.copy(alpha = 0.18f) else SwitchOffBg),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            imageVector = if (isBreaker) Icons.Default.Bolt else Icons.Default.Memory,
                                            contentDescription = null,
                                            tint = if (node.resolvedOnline) BrandBlueLight else TextMuted,
                                            modifier = Modifier.size(22.dp)
                                        )
                                    }

                                    Column {
                                        Text(
                                            text = node.resolvedName,
                                            fontSize = 15.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = TextPrimary
                                        )
                                        Text(
                                            text = "${node.resolvedIp.ifBlank { "No IP" }} • $nid",
                                            fontSize = 11.sp,
                                            color = TextSecondary
                                        )
                                    }
                                }

                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(if (node.resolvedOnline) BrandGreenGlow else SwitchOffBg)
                                        .padding(horizontal = 10.dp, vertical = 5.dp)
                                ) {
                                    Text(
                                        text = if (node.resolvedOnline) "Online" else "Offline",
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (node.resolvedOnline) BrandGreen else TextMuted
                                    )
                                }
                            }

                            // Room, Home, Firmware, Channels & Configure hint row
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(6.dp))
                                            .background(BrandBlue.copy(alpha = 0.15f))
                                            .padding(horizontal = 7.dp, vertical = 3.dp)
                                    ) {
                                        Text(
                                            text = "Room: ${node.resolvedRoom}",
                                            fontSize = 10.sp,
                                            color = BrandBlueLight,
                                            fontWeight = FontWeight.SemiBold
                                        )
                                    }
                                    if (!isBreaker) {
                                        Box(
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(6.dp))
                                                .background(CardDark)
                                                .padding(horizontal = 7.dp, vertical = 3.dp)
                                        ) {
                                            Text(
                                                text = "$channelCount ch • v${node.resolvedFirmware}",
                                                fontSize = 10.sp,
                                                color = TextSecondary
                                            )
                                        }
                                    }
                                }

                                if (isBreaker) {
                                    Text(
                                        text = "${"%.1f".format(breaker.displayVoltage)}V • ${"%.0f".format(breaker.displayPower)}W",
                                        fontSize = 11.sp,
                                        color = BrandCyan,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                } else {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Text("Configure", fontSize = 11.sp, color = BrandGreen, fontWeight = FontWeight.SemiBold)
                                        Icon(Icons.Default.ChevronRight, contentDescription = null, tint = BrandGreen, modifier = Modifier.size(16.dp))
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun DeviceFilterChip(
    label: String,
    selected: Boolean,
    dotColor: Color? = null,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(16.dp))
            .background(if (selected) BrandBlue else SurfaceDark)
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 8.dp)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            dotColor?.let {
                Box(
                    modifier = Modifier
                        .size(8.dp)
                        .clip(CircleShape)
                        .background(it)
                )
            }
            Text(
                text = label,
                fontSize = 12.sp,
                fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                color = if (selected) Color.White else TextSecondary
            )
        }
    }
}
