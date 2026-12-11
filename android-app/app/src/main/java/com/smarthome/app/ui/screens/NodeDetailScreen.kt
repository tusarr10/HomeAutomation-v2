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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smarthome.app.data.model.RelayModel
import com.smarthome.app.ui.components.GlassCard
import com.smarthome.app.ui.theme.*
import com.smarthome.app.viewmodel.HomeViewModel

@Composable
fun NodeDetailScreen(
    nodeId: String,
    viewModel: HomeViewModel,
    onNavigateBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val bootstrap by viewModel.bootstrapState.collectAsState()
    val actionResult by viewModel.nodeActionResult.collectAsState()
    val logs by viewModel.nodeLogs.collectAsState()
    val haptic = LocalHapticFeedback.current

    val node = bootstrap.nodes.find { it.resolvedNodeId == nodeId }
    val nodeRelays = bootstrap.relays.filter { it.nodeId == nodeId }
    val homes = bootstrap.homes
    val rooms = bootstrap.rooms

    // Editable node config state
    var editName by remember(node?.resolvedNodeId) { mutableStateOf(node?.resolvedName ?: nodeId) }
    var editIp by remember(node?.resolvedNodeId) { mutableStateOf(node?.resolvedIp ?: "") }
    var editAuthUser by remember(node?.resolvedNodeId) { mutableStateOf(node?.authUsername ?: "admin") }
    var editAuthPass by remember(node?.resolvedNodeId) { mutableStateOf(node?.authPassword ?: "admin") }
    var selectedHomeId by remember(node?.resolvedNodeId) { mutableStateOf(node?.homeId?.takeIf { it > 0 } ?: 1) }
    var selectedRoomId by remember(node?.resolvedNodeId) { mutableStateOf(node?.roomId?.takeIf { it > 0 } ?: 1) }
    var selectedRoomName by remember(node?.resolvedNodeId) { mutableStateOf(node?.resolvedRoom ?: "Living Room") }

    var showConfigEditor by remember { mutableStateOf(false) }
    var showLogsDialog by remember { mutableStateOf(false) }
    var showRebootConfirm by remember { mutableStateOf(false) }
    var channelToReassign by remember { mutableStateOf<RelayModel?>(null) }

    LaunchedEffect(nodeId) {
        viewModel.clearNodeActionResult()
    }

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .background(BgDark)
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        contentPadding = PaddingValues(top = 12.dp, bottom = 32.dp)
    ) {
        // 1. Header
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                    IconButton(onClick = onNavigateBack) {
                        Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                    }
                    Spacer(modifier = Modifier.width(4.dp))
                    Column {
                        Text(
                            text = node?.resolvedName ?: nodeId,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary
                        )
                        Text(
                            text = nodeId,
                            fontSize = 11.sp,
                            color = TextMuted
                        )
                    }
                }

                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(10.dp))
                        .background(if (node?.resolvedOnline == true) BrandGreenGlow else SwitchOffBg)
                        .padding(horizontal = 10.dp, vertical = 5.dp)
                ) {
                    Text(
                        text = if (node?.resolvedOnline == true) "ONLINE" else "OFFLINE",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = if (node?.resolvedOnline == true) BrandGreen else TextMuted
                    )
                }
            }
        }

        // Action Status Banner
        actionResult?.let { msg ->
            item {
                GlassCard(
                    modifier = Modifier.fillMaxWidth(),
                    borderColor = BrandCyan.copy(alpha = 0.6f),
                    backgroundColor = BrandBlue.copy(alpha = 0.15f),
                    contentPadding = PaddingValues(12.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(msg, fontSize = 12.sp, color = TextPrimary, modifier = Modifier.weight(1f))
                        IconButton(onClick = { viewModel.clearNodeActionResult() }, modifier = Modifier.size(20.dp)) {
                            Icon(Icons.Default.Close, contentDescription = "Dismiss", tint = TextMuted, modifier = Modifier.size(16.dp))
                        }
                    }
                }
            }
        }

        // 2. Hardware & Assignment Info Card
        item {
            GlassCard(
                modifier = Modifier.fillMaxWidth(),
                borderColor = CardBorder.copy(alpha = 0.6f),
                backgroundColor = CardDark.copy(alpha = 0.95f),
                contentPadding = PaddingValues(16.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("HARDWARE & ASSIGNMENT", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = BrandBlueLight)
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(if (node?.isPaired == true) BrandGreenGlow else BrandAmber.copy(alpha = 0.18f))
                                .padding(horizontal = 8.dp, vertical = 3.dp)
                        ) {
                            Text(
                                text = if (node?.isPaired == true) "PAIRED" else "UNPAIRED",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (node?.isPaired == true) BrandGreen else BrandAmber
                            )
                        }
                    }

                    InfoRow("Assigned Home", node?.resolvedHome ?: "Primary Residence")
                    InfoRow("Assigned Room", node?.resolvedRoom ?: "Unassigned")
                    InfoRow("IP Address", node?.resolvedIp?.ifBlank { "N/A" } ?: "N/A")
                    InfoRow("MAC Address", node?.resolvedMac?.ifBlank { "N/A" } ?: "N/A")
                    InfoRow("MCU / Firmware", "${node?.mcuType ?: "ESP8266"} • v${node?.resolvedFirmware ?: "1.0"}")
                    InfoRow("Signal / Heap", "${node?.rssi ?: 0} dBm • ${(node?.resolvedHeap ?: 0L) / 1024} KB free")
                    val upSec = node?.resolvedUptime ?: 0L
                    InfoRow("Uptime", "${upSec / 3600}h ${(upSec % 3600) / 60}m ${upSec % 60}s")

                    Spacer(modifier = Modifier.height(4.dp))

                    Button(
                        onClick = { showConfigEditor = !showConfigEditor },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = BrandBlue)
                    ) {
                        Icon(Icons.Default.Edit, contentDescription = null, tint = Color.White, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = if (showConfigEditor) "Hide Node Configuration" else "Configure Node & Assign Room",
                            color = Color.White,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }

        // 3. Expandable Node Configuration & Room Assignment Form
        if (showConfigEditor) {
            item {
                GlassCard(
                    modifier = Modifier.fillMaxWidth(),
                    borderColor = BrandBlueLight.copy(alpha = 0.6f),
                    backgroundColor = SurfaceDark,
                    contentPadding = PaddingValues(16.dp)
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("EDIT NODE & ASSIGNMENT", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = BrandBlueLight)

                        OutlinedTextField(
                            value = editName,
                            onValueChange = { editName = it },
                            label = { Text("Node Name") },
                            modifier = Modifier.fillMaxWidth(),
                            singleLine = true
                        )

                        OutlinedTextField(
                            value = editIp,
                            onValueChange = { editIp = it },
                            label = { Text("LAN IP Address") },
                            modifier = Modifier.fillMaxWidth(),
                            singleLine = true
                        )

                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            OutlinedTextField(
                                value = editAuthUser,
                                onValueChange = { editAuthUser = it },
                                label = { Text("Node User") },
                                modifier = Modifier.weight(1f),
                                singleLine = true
                            )
                            OutlinedTextField(
                                value = editAuthPass,
                                onValueChange = { editAuthPass = it },
                                label = { Text("Node Pass") },
                                modifier = Modifier.weight(1f),
                                singleLine = true
                            )
                        }

                        Text("Assign to Home:", fontSize = 12.sp, color = TextSecondary, fontWeight = FontWeight.SemiBold)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(homes) { h ->
                                val hId = h.id.toIntOrNull() ?: 1
                                val isSel = hId == selectedHomeId
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(if (isSel) BrandBlue else CardDark)
                                        .clickable { selectedHomeId = hId }
                                        .padding(horizontal = 12.dp, vertical = 7.dp)
                                ) {
                                    Text(h.name, fontSize = 12.sp, color = if (isSel) Color.White else TextSecondary)
                                }
                            }
                        }

                        Text("Assign to Room:", fontSize = 12.sp, color = TextSecondary, fontWeight = FontWeight.SemiBold)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(rooms) { r ->
                                val rId = r.id.toIntOrNull() ?: 1
                                val isSel = r.name.equals(selectedRoomName, ignoreCase = true)
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(if (isSel) BrandGreen else CardDark)
                                        .clickable {
                                            selectedRoomId = rId
                                            selectedRoomName = r.name
                                        }
                                        .padding(horizontal = 12.dp, vertical = 7.dp)
                                ) {
                                    Text(
                                        r.name,
                                        fontSize = 12.sp,
                                        color = if (isSel) BgDark else TextSecondary,
                                        fontWeight = if (isSel) FontWeight.Bold else FontWeight.Normal
                                    )
                                }
                            }
                        }

                        Button(
                            onClick = {
                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                viewModel.saveNodeConfiguration(
                                    nodeId = nodeId,
                                    name = editName.trim(),
                                    ip = editIp.trim(),
                                    homeId = selectedHomeId,
                                    roomId = selectedRoomId,
                                    roomName = selectedRoomName,
                                    authUser = editAuthUser.trim(),
                                    authPass = editAuthPass.trim()
                                )
                                showConfigEditor = false
                            },
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = BrandGreen)
                        ) {
                            Text("Save & Assign", color = BgDark, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }

        // 4. Hardware Diagnostics & Maintenance Actions
        item {
            Text("Hardware Tools", fontSize = 15.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
            Spacer(modifier = Modifier.height(6.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NodeToolChip("Ping", Icons.Default.NetworkCheck, BrandGreen, Modifier.weight(1f)) {
                    viewModel.pingNode(nodeId)
                }
                NodeToolChip("Sync Pins", Icons.Default.Sync, BrandBlueLight, Modifier.weight(1f)) {
                    viewModel.syncNodePins(nodeId)
                }
                NodeToolChip(
                    if (node?.isPaired == true) "Unpair" else "Pair",
                    Icons.Default.Link,
                    BrandAmber,
                    Modifier.weight(1f)
                ) {
                    viewModel.togglePairNode(nodeId, node?.isPaired == true)
                }
            }
            Spacer(modifier = Modifier.height(8.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                NodeToolChip("I2C Scan", Icons.Default.DeveloperBoard, BrandCyan, Modifier.weight(1f)) {
                    viewModel.scanNodeI2c(nodeId)
                }
                NodeToolChip("Serial Logs", Icons.Default.Terminal, BrandPurple, Modifier.weight(1f)) {
                    viewModel.loadNodeLogs(nodeId)
                    showLogsDialog = true
                }
                NodeToolChip("Reboot", Icons.Default.RestartAlt, BrandRed, Modifier.weight(1f)) {
                    showRebootConfirm = true
                }
            }
        }

        // 5. Channels & Relays on this Node
        item {
            Spacer(modifier = Modifier.height(4.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Node Channels (${nodeRelays.size})", fontSize = 15.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                Text("Tap Room badge to reassign", fontSize = 11.sp, color = TextMuted)
            }
        }

        if (nodeRelays.isEmpty()) {
            item {
                GlassCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(20.dp)) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                        Text("No channels synced for this node.", fontSize = 13.sp, color = TextSecondary)
                        Spacer(modifier = Modifier.height(8.dp))
                        OutlinedButton(onClick = { viewModel.syncNodePins(nodeId) }) {
                            Text("Sync Hardware Pins", color = BrandBlueLight, fontSize = 12.sp)
                        }
                    }
                }
            }
        } else {
            items(nodeRelays, key = { "${it.nodeId}_${it.channelId}" }) { relay ->
                GlassCard(
                    modifier = Modifier.fillMaxWidth(),
                    borderColor = if (relay.state) BrandGreen.copy(alpha = 0.45f) else CardBorder.copy(alpha = 0.35f),
                    backgroundColor = if (relay.state) CardDark else SurfaceDark.copy(alpha = 0.85f),
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp)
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
                                Text(relay.name, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Text("GPIO ${relay.gpioPin}", fontSize = 11.sp, color = TextMuted)
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(6.dp))
                                            .background(BrandBlue.copy(alpha = 0.18f))
                                            .clickable { channelToReassign = relay }
                                            .padding(horizontal = 6.dp, vertical = 2.dp)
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

    // Channel Room Reassignment Dialog
    channelToReassign?.let { relay ->
        AlertDialog(
            onDismissRequest = { channelToReassign = null },
            containerColor = CardDark,
            title = { Text("Assign ${relay.name} to Room", color = TextPrimary, fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    rooms.forEach { room ->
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

    // Hardware Serial Logs Dialog
    if (showLogsDialog) {
        AlertDialog(
            onDismissRequest = { showLogsDialog = false },
            containerColor = Color(0xFF05080F),
            title = { Text("Hardware Serial Logs", color = BrandGreen, fontWeight = FontWeight.Bold) },
            text = {
                LazyColumn(modifier = Modifier.heightIn(max = 320.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    if (logs.isEmpty()) {
                        item { Text("Fetching logs or no logs available...", color = TextMuted, fontSize = 12.sp) }
                    } else {
                        items(logs) { entry ->
                            Text(
                                text = "[${entry.uptimeMs}ms] ${entry.msg}",
                                color = BrandCyan,
                                fontSize = 11.sp,
                                fontFamily = FontFamily.Monospace
                            )
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { showLogsDialog = false }) {
                    Text("Close", color = BrandBlueLight)
                }
            }
        )
    }

    // Reboot Confirmation Dialog
    if (showRebootConfirm) {
        AlertDialog(
            onDismissRequest = { showRebootConfirm = false },
            containerColor = CardDark,
            title = { Text("Reboot Node?", color = BrandRed, fontWeight = FontWeight.Bold) },
            text = { Text("Are you sure you want to reboot ${node?.resolvedName ?: nodeId}?", color = TextSecondary) },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.rebootNode(nodeId)
                        showRebootConfirm = false
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = BrandRed)
                ) {
                    Text("Reboot", color = Color.White)
                }
            },
            dismissButton = {
                TextButton(onClick = { showRebootConfirm = false }) {
                    Text("Cancel", color = TextSecondary)
                }
            }
        )
    }
}

@Composable
private fun InfoRow(label: String, value: String) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, fontSize = 12.sp, color = TextSecondary)
        Text(value, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = TextPrimary)
    }
}

@Composable
private fun NodeToolChip(
    label: String,
    icon: ImageVector,
    tint: Color,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .background(SurfaceDark)
            .clickable(onClick = onClick)
            .padding(vertical = 10.dp),
        contentAlignment = Alignment.Center
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Icon(icon, contentDescription = label, tint = tint, modifier = Modifier.size(18.dp))
            Text(label, fontSize = 11.sp, color = TextPrimary, fontWeight = FontWeight.Medium)
        }
    }
}
