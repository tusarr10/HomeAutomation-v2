package com.smarthome.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smarthome.app.data.model.RelayModel
import com.smarthome.app.ui.components.GlassCard
import com.smarthome.app.ui.theme.*
import com.smarthome.app.viewmodel.HomeViewModel

@Composable
fun RelaysActuatorsScreen(
    viewModel: HomeViewModel,
    onNavigateBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val bootstrap by viewModel.bootstrapState.collectAsState()
    var selectedTab by remember { mutableStateOf("By Device") } // By Device, By Room, By Type
    val haptic = LocalHapticFeedback.current

    val allRelays = bootstrap.relays
    val allNodes = bootstrap.nodes
    val allRooms = bootstrap.rooms

    // Filter options for By Device
    val deviceOptions = remember(allRelays, allNodes) {
        val nodePairs = allNodes
            .filterNot { it.resolvedName.contains("Breaker", true) }
            .map { it.resolvedNodeId to "${it.resolvedIp.ifBlank { it.resolvedName }} (${it.resolvedRoom})" }
        val relayNodes = allRelays.map { it.nodeId to (it.nodeName ?: it.nodeId) }
        val merged = (nodePairs + relayNodes).distinctBy { it.first }
        listOf("" to "All Nodes") + merged
    }

    // Filter options for By Room
    val roomOptions = remember(allRelays, allRooms) {
        val fromRooms = allRooms.map { it.name }
        val fromRelays = allRelays.map { it.room }.filter { it.isNotBlank() }
        listOf("All Rooms") + (fromRooms + fromRelays).distinct()
    }

    // Filter options for By Type
    val typeOptions = remember(allRelays) {
        listOf("All Types") + allRelays.map { it.function?.ifBlank { "Light" } ?: "Light" }.distinct()
    }

    var selectedNodeId by remember { mutableStateOf("") }
    var selectedRoomFilter by remember { mutableStateOf("All Rooms") }
    var selectedTypeFilter by remember { mutableStateOf("All Types") }
    var channelToReassign by remember { mutableStateOf<RelayModel?>(null) }

    val displayedRelays = remember(allRelays, selectedTab, selectedNodeId, selectedRoomFilter, selectedTypeFilter) {
        when (selectedTab) {
            "By Device" -> if (selectedNodeId.isBlank()) allRelays else allRelays.filter { it.nodeId == selectedNodeId }
            "By Room" -> if (selectedRoomFilter == "All Rooms") allRelays else allRelays.filter { it.room.equals(selectedRoomFilter, true) }
            "By Type" -> if (selectedTypeFilter == "All Types") allRelays else allRelays.filter { (it.function ?: "Light").equals(selectedTypeFilter, true) }
            else -> allRelays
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
                .padding(vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onNavigateBack) {
                Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = TextPrimary)
            }
            Spacer(modifier = Modifier.width(8.dp))
            Text(
                text = "Relays & Actuators",
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.Bold,
                color = TextPrimary
            )
        }

        // 2. Segmented Filter Tabs: By Device | By Room | By Type
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(42.dp)
                .clip(RoundedCornerShape(21.dp))
                .background(SurfaceDark)
                .padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            listOf("By Device", "By Room", "By Type").forEach { tab ->
                val isSelected = selectedTab == tab
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .clip(RoundedCornerShape(17.dp))
                        .background(if (isSelected) BrandBlue else Color.Transparent)
                        .clickable { selectedTab = tab },
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = tab,
                        fontSize = 12.sp,
                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                        color = if (isSelected) Color.White else TextMuted
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        // 3. Dynamic Filter Row (Node picker / Room picker / Type picker)
        LazyRow(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            when (selectedTab) {
                "By Device" -> items(deviceOptions) { (nid, label) ->
                    val isSel = nid == selectedNodeId
                    FilterPill(label = label, selected = isSel) { selectedNodeId = nid }
                }
                "By Room" -> items(roomOptions) { rm ->
                    val isSel = rm == selectedRoomFilter
                    FilterPill(label = rm, selected = isSel) { selectedRoomFilter = rm }
                }
                else -> items(typeOptions) { tp ->
                    val isSel = tp == selectedTypeFilter
                    FilterPill(label = tp, selected = isSel) { selectedTypeFilter = tp }
                }
            }
        }

        Spacer(modifier = Modifier.height(14.dp))

        // 4. Channels Header
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "Channels (${displayedRelays.size})",
                fontSize = 15.sp,
                fontWeight = FontWeight.Bold,
                color = TextPrimary
            )
            Text(
                text = "${displayedRelays.count { it.state }} Active • Tap room to reassign",
                fontSize = 11.sp,
                color = BrandGreen,
                fontWeight = FontWeight.SemiBold
            )
        }

        Spacer(modifier = Modifier.height(10.dp))

        // 5. Channels List
        if (displayedRelays.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f),
                contentAlignment = Alignment.Center
            ) {
                GlassCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(24.dp)) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                        Icon(Icons.Default.ToggleOff, contentDescription = null, tint = TextMuted, modifier = Modifier.size(38.dp))
                        Spacer(modifier = Modifier.height(10.dp))
                        Text("No Relays Match Filter", fontSize = 15.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                        Spacer(modifier = Modifier.height(4.dp))
                        Text("Try selecting 'All Nodes' or 'All Rooms'.", fontSize = 12.sp, color = TextSecondary)
                    }
                }
            }
        } else {
            LazyColumn(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(10.dp),
                contentPadding = PaddingValues(bottom = 12.dp)
            ) {
                items(displayedRelays, key = { "${it.nodeId}_${it.channelId}" }) { relay ->
                    GlassCard(
                        modifier = Modifier.fillMaxWidth(),
                        borderColor = if (relay.state) BrandGreen.copy(alpha = 0.4f) else CardBorder.copy(alpha = 0.3f),
                        backgroundColor = if (relay.state) CardDark.copy(alpha = 0.95f) else SurfaceDark.copy(alpha = 0.8f),
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 12.dp)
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
                                Box(
                                    modifier = Modifier
                                        .size(36.dp)
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(if (relay.state) BrandGreenGlow else SwitchOffBg),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = "CH${relay.channelId}",
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (relay.state) BrandGreen else TextSecondary
                                    )
                                }

                                Column {
                                    Text(
                                        text = relay.name,
                                        fontSize = 15.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = TextPrimary
                                    )
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Text(
                                            text = "GPIO ${relay.gpioPin} • ${relay.nodeIp ?: relay.nodeName ?: relay.nodeId}",
                                            fontSize = 11.sp,
                                            color = TextMuted
                                        )
                                    }
                                    Spacer(modifier = Modifier.height(3.dp))
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(6.dp))
                                            .background(BrandBlue.copy(alpha = 0.16f))
                                            .clickable { channelToReassign = relay }
                                            .padding(horizontal = 7.dp, vertical = 2.dp)
                                    ) {
                                        Text(
                                            text = "Room: ${relay.room}",
                                            fontSize = 10.sp,
                                            color = BrandBlueLight,
                                            fontWeight = FontWeight.SemiBold
                                        )
                                    }
                                }
                            }

                            Switch(
                                checked = relay.state,
                                onCheckedChange = {
                                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                    viewModel.toggleRelay(relay.resolvedNodeId, relay.resolvedChannelId)
                                },
                                colors = SwitchDefaults.colors(
                                    checkedThumbColor = BgDark,
                                    checkedTrackColor = BrandGreen,
                                    uncheckedThumbColor = SwitchOffThumb,
                                    uncheckedTrackColor = SwitchOffBg
                                )
                            )
                        }
                    }
                }
            }
        }

        // 6. Bottom Action Buttons: [ Test All ON ] [ Test All OFF ]
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Button(
                onClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    if (selectedTab == "By Room" && selectedRoomFilter != "All Rooms") {
                        viewModel.batchRoom(selectedRoomFilter, true)
                    } else {
                        viewModel.setAllRelaysState(true)
                    }
                },
                modifier = Modifier.weight(1f).height(46.dp),
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(containerColor = BrandGreen.copy(alpha = 0.2f))
            ) {
                Icon(Icons.Default.PlayArrow, contentDescription = null, tint = BrandGreen, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text("Test All ON", color = BrandGreen, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            }

            Button(
                onClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    if (selectedTab == "By Room" && selectedRoomFilter != "All Rooms") {
                        viewModel.batchRoom(selectedRoomFilter, false)
                    } else {
                        viewModel.setAllRelaysState(false)
                    }
                },
                modifier = Modifier.weight(1f).height(46.dp),
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(containerColor = BrandRed.copy(alpha = 0.2f))
            ) {
                Icon(Icons.Default.Stop, contentDescription = null, tint = BrandRed, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text("Test All OFF", color = BrandRed, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            }
        }
    }

    channelToReassign?.let { relay ->
        AlertDialog(
            onDismissRequest = { channelToReassign = null },
            containerColor = CardDark,
            title = { Text("Assign ${relay.name} to Room", color = TextPrimary, fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    allRooms.forEach { room ->
                        val rId = room.id.toIntOrNull() ?: 1
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(if (room.name.equals(relay.room, true)) BrandGreenGlow else SurfaceDark)
                                .clickable {
                                    viewModel.assignRelayToRoom(rId, relay.nodeId, relay.channelId, room.name)
                                    channelToReassign = null
                                }
                                .padding(12.dp)
                        ) {
                            Text("${room.name} (${room.floor ?: "Ground"})", color = TextPrimary, fontSize = 14.sp)
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { channelToReassign = null }) {
                    Text("Cancel", color = TextSecondary)
                }
            }
        )
    }
}

@Composable
private fun FilterPill(
    label: String,
    selected: Boolean,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(12.dp))
            .background(if (selected) BrandBlue else SurfaceDark)
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 7.dp)
    ) {
        Text(
            text = label,
            fontSize = 12.sp,
            color = if (selected) Color.White else TextSecondary,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium
        )
    }
}
