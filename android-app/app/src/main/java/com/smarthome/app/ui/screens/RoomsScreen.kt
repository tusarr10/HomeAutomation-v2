package com.smarthome.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smarthome.app.data.model.HomeModel
import com.smarthome.app.data.model.RelayAssignmentItem
import com.smarthome.app.data.model.RelayCategory
import com.smarthome.app.data.model.RoomModel
import com.smarthome.app.ui.components.GlassCard
import com.smarthome.app.ui.theme.*
import com.smarthome.app.viewmodel.HomeViewModel

@Composable
fun RoomsScreen(
    viewModel: HomeViewModel,
    onSelectRoom: (String) -> Unit,
    onNavigateBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val bootstrap by viewModel.bootstrapState.collectAsState()
    val syncBanner by viewModel.hierarchySyncBanner.collectAsState()
    val currentUser by viewModel.currentUser.collectAsState()
    val canManage = currentUser?.canManage == true
    var selectedTab by remember { mutableStateOf("Rooms") }
    var showCreateDialog by remember { mutableStateOf(false) }

    var editingRoom by remember { mutableStateOf<RoomModel?>(null) }
    var deletingRoom by remember { mutableStateOf<RoomModel?>(null) }
    var assignChannelsRoom by remember { mutableStateOf<RoomModel?>(null) }
    var editingHome by remember { mutableStateOf<HomeModel?>(null) }
    var deletingHome by remember { mutableStateOf<HomeModel?>(null) }

    var newName by remember { mutableStateOf("") }
    var newFloorOrAddr by remember { mutableStateOf("") }

    val allRelays = bootstrap.relays
    val allHomes = bootstrap.homes
    val allNodes = bootstrap.nodes
    val haptic = LocalHapticFeedback.current

    val roomsList: List<RoomModel> = remember(bootstrap.rooms, allRelays, allNodes, currentUser) {
        val baseRooms = mutableListOf<RoomModel>()
        val existingNames = mutableSetOf<String>()
        bootstrap.rooms.forEach { rm ->
            val key = rm.name.trim().lowercase()
            if (key.isNotBlank() && existingNames.add(key)) {
                baseRooms.add(rm.copy(name = rm.name.trim()))
            }
        }
        val extraRoomNames = (allRelays.map { it.room } + allNodes.map { it.resolvedRoom })
            .map { it.trim() }
            .filter {
                val lower = it.lowercase()
                it.isNotBlank() && lower != "unassigned" && lower != "unknown" && existingNames.add(lower)
            }

        extraRoomNames.forEachIndexed { idx, rName ->
            baseRooms.add(
                RoomModel(
                    id = "extra_$idx",
                    name = rName,
                    floor = if (rName.equals("Mains", true)) "Main DB" else "Zone",
                    icon = if (rName.equals("Mains", true)) "bolt" else "room"
                )
            )
        }
        val user = currentUser
        if (user != null && user.hasRestrictedRoomScopes()) {
            baseRooms.filter { user.canAccessRoom(it) }
        } else {
            baseRooms
        }
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BgDark)
            .padding(horizontal = 16.dp)
    ) {
        // 1. Header with back arrow, title, and + Add Home/Room button
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 12.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onNavigateBack) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                }
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = "Rooms & Homes",
                    style = MaterialTheme.typography.headlineMedium,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary
                )
            }

            if (canManage) {
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(12.dp))
                        .background(BrandBlue)
                        .clickable {
                            newName = ""
                            newFloorOrAddr = if (selectedTab == "Homes") "" else "Ground"
                            showCreateDialog = true
                        }
                        .padding(horizontal = 12.dp, vertical = 7.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        Icon(Icons.Default.Add, contentDescription = null, tint = Color.White, modifier = Modifier.size(16.dp))
                        Text(
                            text = if (selectedTab == "Homes") "Add Home" else "Add Room",
                            color = Color.White,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }

        // 2. Segmented Toggle [ Homes | Rooms ]
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(44.dp)
                .clip(RoundedCornerShape(22.dp))
                .background(SurfaceDark)
                .padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .clip(RoundedCornerShape(18.dp))
                    .background(if (selectedTab == "Homes") BrandBlue else Color.Transparent)
                    .clickable { selectedTab = "Homes" },
                contentAlignment = Alignment.Center
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Icon(
                        imageVector = Icons.Default.Home,
                        contentDescription = null,
                        tint = if (selectedTab == "Homes") Color.White else TextMuted,
                        modifier = Modifier.size(16.dp)
                    )
                    Text(
                        text = "Homes (${allHomes.size})",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (selectedTab == "Homes") Color.White else TextMuted
                    )
                }
            }

            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .clip(RoundedCornerShape(18.dp))
                    .background(if (selectedTab == "Rooms") BrandBlue else Color.Transparent)
                    .clickable { selectedTab = "Rooms" },
                contentAlignment = Alignment.Center
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Icon(
                        imageVector = Icons.Default.MeetingRoom,
                        contentDescription = null,
                        tint = if (selectedTab == "Rooms") Color.White else TextMuted,
                        modifier = Modifier.size(16.dp)
                    )
                    Text(
                        text = "Rooms (${roomsList.size})",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (selectedTab == "Rooms") Color.White else TextMuted
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(10.dp))

        syncBanner?.let { banner ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 10.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(BrandGreenGlow)
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Icon(Icons.Default.Sync, contentDescription = null, tint = BrandGreen, modifier = Modifier.size(16.dp))
                Text(banner, fontSize = 12.sp, color = BrandGreen, fontWeight = FontWeight.Medium)
            }
        }

        if (selectedTab == "Homes") {
            if (allHomes.isEmpty()) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    GlassCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(24.dp)) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                            Icon(Icons.Default.Home, contentDescription = null, tint = TextMuted, modifier = Modifier.size(40.dp))
                            Spacer(modifier = Modifier.height(10.dp))
                            Text("No Homes Registered", fontSize = 15.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                            Text("Tap '+ Add Home' above to create one.", fontSize = 12.sp, color = TextSecondary)
                        }
                    }
                }
            } else {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    contentPadding = PaddingValues(bottom = 24.dp)
                ) {
                    items(allHomes, key = { it.id.ifBlank { it.name } }) { home ->
                        val hId = home.id.toIntOrNull() ?: 1
                        val rCount = home.roomsCount.takeIf { it > 0 } ?: roomsList.size
                        val nCount = home.nodesCount.takeIf { it > 0 } ?: allNodes.count { it.homeId == hId || it.homeId == 0 }

                        GlassCard(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { selectedTab = "Rooms" },
                            borderColor = BrandGreen.copy(alpha = 0.5f),
                            backgroundColor = CardDark.copy(alpha = 0.95f),
                            contentPadding = PaddingValues(16.dp)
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
                                            .size(44.dp)
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(BrandGreenGlow),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(Icons.Default.Home, contentDescription = null, tint = BrandGreen, modifier = Modifier.size(24.dp))
                                    }
                                    Column {
                                        Text(home.name, fontSize = 16.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                                        Text(
                                            text = "$rCount rooms • $nCount nodes • ${home.timezone ?: "Local"}",
                                            fontSize = 12.sp,
                                            color = TextSecondary
                                        )
                                        if (!home.description.isNullOrBlank()) {
                                            Text(home.description, fontSize = 11.sp, color = TextMuted)
                                        }
                                    }
                                }
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    if (canManage) {
                                        var homeMenuExpanded by remember { mutableStateOf(false) }
                                        Box {
                                            IconButton(onClick = { homeMenuExpanded = true }, modifier = Modifier.size(32.dp)) {
                                                Icon(Icons.Default.MoreVert, contentDescription = "Home Actions", tint = TextSecondary, modifier = Modifier.size(18.dp))
                                            }
                                            DropdownMenu(
                                                expanded = homeMenuExpanded,
                                                onDismissRequest = { homeMenuExpanded = false }
                                            ) {
                                                DropdownMenuItem(
                                                    text = { Text("Rename Home") },
                                                    onClick = {
                                                        homeMenuExpanded = false
                                                        newName = home.name
                                                        newFloorOrAddr = home.address ?: ""
                                                        editingHome = home
                                                    }
                                                )
                                                if (hId != 1) {
                                                    DropdownMenuItem(
                                                        text = { Text("Delete Home", color = BrandRed) },
                                                        onClick = {
                                                            homeMenuExpanded = false
                                                            deletingHome = home
                                                        }
                                                    )
                                                }
                                            }
                                        }
                                    }
                                    Icon(Icons.Default.ChevronRight, contentDescription = null, tint = TextMuted)
                                }
                            }
                        }
                    }
                }
            }
        } else if (roomsList.isEmpty()) {
            Box(modifier = Modifier.fillMaxWidth().weight(1f), contentAlignment = Alignment.Center) {
                GlassCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(24.dp)) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                        Icon(Icons.Default.MeetingRoom, contentDescription = null, tint = TextMuted, modifier = Modifier.size(44.dp))
                        Spacer(modifier = Modifier.height(12.dp))
                        Text("No Rooms Found", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = if (canManage) "Tap '+ Add Room' above to create a room." else "Ask an administrator to assign rooms to your account.",
                            fontSize = 13.sp,
                            color = TextSecondary
                        )
                    }
                }
            }
        } else {
            LazyVerticalGrid(
                columns = GridCells.Fixed(2),
                modifier = Modifier.fillMaxSize(),
                horizontalArrangement = Arrangement.spacedBy(14.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
                contentPadding = PaddingValues(bottom = 24.dp)
            ) {
                items(roomsList, key = { it.name.lowercase() }) { room ->
                    val roomRelays = allRelays.filter { it.room.trim().equals(room.name.trim(), ignoreCase = true) }
                    val relaysInRoom = roomRelays.size
                    val activeCount = roomRelays.count { it.state }
                    val boardIdsInRoom = roomRelays.map { it.resolvedNodeId }.distinct()
                    val nodesInRoom = allNodes.count { it.resolvedRoom.trim().equals(room.name.trim(), ignoreCase = true) }
                    val switchboardCount = maxOf(boardIdsInRoom.size, nodesInRoom)

                    val lights = roomRelays.filter { RelayCategory.classify(it) == RelayCategory.LIGHT }
                    val fans = roomRelays.filter { RelayCategory.classify(it) == RelayCategory.FAN }
                    val media = roomRelays.filter { RelayCategory.classify(it) == RelayCategory.MEDIA }
                    val sockets = roomRelays.filter { RelayCategory.classify(it) == RelayCategory.SOCKET }

                    val (roomIcon, iconColor) = when {
                        room.name.contains("living", true) -> Pair(Icons.Default.Weekend, BrandGreen)
                        room.name.contains("bed", true) -> Pair(Icons.Default.Bed, BrandPurple)
                        room.name.contains("tv", true) -> Pair(Icons.Default.Tv, BrandBlueLight)
                        room.name.contains("dining", true) -> Pair(Icons.Default.Restaurant, Color(0xFFEC4899))
                        room.name.contains("kitchen", true) -> Pair(Icons.Default.SoupKitchen, BrandAmber)
                        room.name.contains("veranda", true) || room.name.contains("garden", true) || room.name.contains("balcony", true) -> Pair(Icons.Default.Yard, BrandGreen)
                        room.name.contains("bath", true) -> Pair(Icons.Default.Shower, BrandCyan)
                        room.name.contains("utility", true) || room.name.contains("hall", true) || room.name.contains("corridor", true) -> Pair(Icons.Default.Settings, BrandCyan)
                        room.name.contains("mains", true) -> Pair(Icons.Default.Bolt, BrandAmber)
                        room.name.contains("general", true) || room.name.contains("unassigned", true) -> Pair(Icons.Default.GridView, BrandBlueLight)
                        else -> Pair(Icons.Default.MeetingRoom, BrandBlueLight)
                    }

                    GlassCard(
                        modifier = Modifier
                            .fillMaxWidth()
                            .defaultMinSize(minHeight = 186.dp)
                            .clickable { onSelectRoom(room.name) },
                        borderColor = if (activeCount > 0) BrandGreen.copy(alpha = 0.65f) else if (switchboardCount > 0) iconColor.copy(alpha = 0.35f) else CardBorder.copy(alpha = 0.45f),
                        backgroundColor = if (activeCount > 0) CardDark.copy(alpha = 0.96f) else SurfaceDark.copy(alpha = 0.88f),
                        contentPadding = PaddingValues(13.dp)
                    ) {
                        Column(
                            modifier = Modifier.fillMaxWidth(),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(36.dp)
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(iconColor.copy(alpha = 0.16f)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(imageVector = roomIcon, contentDescription = null, tint = iconColor, modifier = Modifier.size(20.dp))
                                }

                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                    if (relaysInRoom > 0) {
                                        Box(
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(8.dp))
                                                .background(if (activeCount > 0) BrandGreenGlow else SurfaceDark)
                                                .padding(horizontal = 7.dp, vertical = 3.dp)
                                        ) {
                                            Text(
                                                text = "$activeCount/$relaysInRoom ON",
                                                fontSize = 10.sp,
                                                color = if (activeCount > 0) BrandGreen else TextMuted,
                                                fontWeight = FontWeight.Bold
                                            )
                                        }
                                    }
                                    if (canManage) {
                                        var roomMenuExpanded by remember { mutableStateOf(false) }
                                        Box {
                                            IconButton(
                                                onClick = { roomMenuExpanded = true },
                                                modifier = Modifier.size(26.dp)
                                            ) {
                                                Icon(Icons.Default.MoreVert, contentDescription = "Room Options", tint = TextSecondary, modifier = Modifier.size(16.dp))
                                            }
                                            DropdownMenu(
                                                expanded = roomMenuExpanded,
                                                onDismissRequest = { roomMenuExpanded = false }
                                            ) {
                                                DropdownMenuItem(
                                                    text = { Text("Assign Channels") },
                                                    onClick = {
                                                        roomMenuExpanded = false
                                                        assignChannelsRoom = room
                                                    }
                                                )
                                                if (room.id.toIntOrNull() != null) {
                                                    DropdownMenuItem(
                                                        text = { Text("Rename Room") },
                                                        onClick = {
                                                            roomMenuExpanded = false
                                                            newName = room.name
                                                            newFloorOrAddr = room.floor ?: "Ground"
                                                            editingRoom = room
                                                        }
                                                    )
                                                    DropdownMenuItem(
                                                        text = { Text("Delete Room", color = BrandRed) },
                                                        onClick = {
                                                            roomMenuExpanded = false
                                                            deletingRoom = room
                                                        }
                                                    )
                                                }
                                            }
                                        }
                                    }
                                }
                            }

                            Column {
                                Text(
                                    text = room.name,
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = TextPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(
                                    text = "$switchboardCount ${if (switchboardCount == 1) "board" else "boards"} • ${room.floor ?: "Ground"}",
                                    fontSize = 11.sp,
                                    color = TextSecondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }

                            // Category summary counters row (Lights, Fans, Media, Sockets)
                            if (roomRelays.isNotEmpty()) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    if (lights.isNotEmpty()) {
                                        RoomMiniCategoryCounter(Icons.Default.Lightbulb, lights.count { it.state }, lights.size, BrandAmber)
                                    }
                                    if (fans.isNotEmpty()) {
                                        RoomMiniCategoryCounter(Icons.Default.Cyclone, fans.count { it.state }, fans.size, BrandCyan)
                                    }
                                    if (media.isNotEmpty()) {
                                        RoomMiniCategoryCounter(Icons.Default.Tv, media.count { it.state }, media.size, BrandBlueLight)
                                    }
                                    if (sockets.isNotEmpty()) {
                                        RoomMiniCategoryCounter(Icons.Default.Outlet, sockets.count { it.state }, sockets.size, BrandGreen)
                                    }
                                }

                                // Quick inline toggles (up to 3) + 1-tap All OFF / All ON
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                                        roomRelays.take(3).forEach { relay ->
                                            val cat = RelayCategory.classify(relay)
                                            val accent = when (cat) {
                                                RelayCategory.FAN -> BrandCyan
                                                RelayCategory.LIGHT -> BrandAmber
                                                RelayCategory.MEDIA -> BrandBlueLight
                                                RelayCategory.SOCKET -> BrandGreen
                                                RelayCategory.SENSOR -> BrandPurple
                                            }
                                            Box(
                                                modifier = Modifier
                                                    .size(28.dp)
                                                    .clip(CircleShape)
                                                    .background(if (relay.state) accent.copy(alpha = 0.25f) else SwitchOffBg)
                                                    .border(
                                                        1.dp,
                                                        if (relay.state) accent else CardBorder,
                                                        CircleShape
                                                    )
                                                    .clickable {
                                                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                                        viewModel.toggleRelay(relay.resolvedNodeId, relay.resolvedChannelId)
                                                    },
                                                contentAlignment = Alignment.Center
                                            ) {
                                                Icon(
                                                    imageVector = when (cat) {
                                                        RelayCategory.FAN -> Icons.Default.Cyclone
                                                        RelayCategory.LIGHT -> Icons.Default.Lightbulb
                                                        RelayCategory.MEDIA -> Icons.Default.Tv
                                                        RelayCategory.SOCKET -> Icons.Default.Outlet
                                                        RelayCategory.SENSOR -> Icons.Default.Sensors
                                                    },
                                                    contentDescription = relay.name,
                                                    tint = if (relay.state) accent else TextSecondary,
                                                    modifier = Modifier.size(14.dp)
                                                )
                                            }
                                        }
                                    }

                                    val turnOn = activeCount == 0
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(8.dp))
                                            .background(if (turnOn) BrandGreen.copy(alpha = 0.16f) else BrandRed.copy(alpha = 0.18f))
                                            .clickable {
                                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                                viewModel.batchRoom(room.name, turnOn)
                                            }
                                            .padding(horizontal = 8.dp, vertical = 4.dp)
                                    ) {
                                        Text(
                                            text = if (turnOn) "All ON" else "All OFF",
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = if (turnOn) BrandGreen else BrandRed
                                        )
                                    }
                                }
                            } else {
                                Text(
                                    text = "Tap ⋮ to assign channels",
                                    fontSize = 10.sp,
                                    color = TextMuted
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    if (showCreateDialog) {
        val isHomeMode = selectedTab == "Homes"
        AlertDialog(
            onDismissRequest = { showCreateDialog = false },
            containerColor = CardDark,
            title = {
                Text(
                    if (isHomeMode) "Create New Home" else "Create New Room",
                    color = TextPrimary,
                    fontWeight = FontWeight.Bold
                )
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = newName,
                        onValueChange = { newName = it },
                        label = { Text(if (isHomeMode) "Home Name" else "Room Name") },
                        placeholder = { Text(if (isHomeMode) "e.g. Second Floor" else "e.g. Kitchen") },
                        singleLine = true
                    )
                    OutlinedTextField(
                        value = newFloorOrAddr,
                        onValueChange = { newFloorOrAddr = it },
                        label = { Text(if (isHomeMode) "Address" else "Floor") },
                        placeholder = { Text(if (isHomeMode) "e.g. City Center" else "Ground / First") },
                        singleLine = true
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (newName.isNotBlank()) {
                            if (isHomeMode) {
                                viewModel.createHome(newName.trim(), newFloorOrAddr.trim())
                            } else {
                                val firstHomeId = allHomes.firstOrNull()?.id?.toIntOrNull() ?: 1
                                viewModel.createRoom(firstHomeId, newName.trim(), newFloorOrAddr.trim().ifBlank { "Ground" })
                            }
                            showCreateDialog = false
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = BrandBlue)
                ) {
                    Text("Create", color = Color.White)
                }
            },
            dismissButton = {
                TextButton(onClick = { showCreateDialog = false }) {
                    Text("Cancel", color = TextSecondary)
                }
            }
        )
    }

    // Rename Room Dialog
    editingRoom?.let { targetRoom ->
        AlertDialog(
            onDismissRequest = { editingRoom = null },
            containerColor = CardDark,
            title = { Text("Rename Room", color = TextPrimary, fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = newName,
                        onValueChange = { newName = it },
                        label = { Text("Room Name") },
                        singleLine = true
                    )
                    OutlinedTextField(
                        value = newFloorOrAddr,
                        onValueChange = { newFloorOrAddr = it },
                        label = { Text("Floor") },
                        singleLine = true
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val rId = targetRoom.id.toIntOrNull()
                        if (rId != null && newName.isNotBlank()) {
                            val hId = targetRoom.homeId?.toIntOrNull()?.takeIf { it > 0 } ?: (allHomes.firstOrNull()?.id?.toIntOrNull() ?: 1)
                            viewModel.updateRoom(rId, hId, newName.trim(), newFloorOrAddr.trim().ifBlank { "Ground" }, targetRoom.icon ?: "room")
                        }
                        editingRoom = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = BrandBlue)
                ) { Text("Save", color = Color.White) }
            },
            dismissButton = {
                TextButton(onClick = { editingRoom = null }) { Text("Cancel", color = TextSecondary) }
            }
        )
    }

    // Delete Room Confirmation
    deletingRoom?.let { targetRoom ->
        AlertDialog(
            onDismissRequest = { deletingRoom = null },
            containerColor = CardDark,
            title = { Text("Delete Room?", color = BrandRed, fontWeight = FontWeight.Bold) },
            text = { Text("Delete '${targetRoom.name}'? Relays inside will revert to General.", color = TextSecondary) },
            confirmButton = {
                Button(
                    onClick = {
                        targetRoom.id.toIntOrNull()?.let { viewModel.deleteRoom(it) }
                        deletingRoom = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = BrandRed)
                ) { Text("Delete", color = Color.White) }
            },
            dismissButton = {
                TextButton(onClick = { deletingRoom = null }) { Text("Cancel", color = TextSecondary) }
            }
        )
    }

    // Rename Home Dialog
    editingHome?.let { targetHome ->
        AlertDialog(
            onDismissRequest = { editingHome = null },
            containerColor = CardDark,
            title = { Text("Edit Home", color = TextPrimary, fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = newName,
                        onValueChange = { newName = it },
                        label = { Text("Home Name") },
                        singleLine = true
                    )
                    OutlinedTextField(
                        value = newFloorOrAddr,
                        onValueChange = { newFloorOrAddr = it },
                        label = { Text("Address / Location") },
                        singleLine = true
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val hId = targetHome.id.toIntOrNull() ?: 1
                        if (newName.isNotBlank()) {
                            viewModel.updateHome(hId, newName.trim(), newFloorOrAddr.trim())
                        }
                        editingHome = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = BrandBlue)
                ) { Text("Save", color = Color.White) }
            },
            dismissButton = {
                TextButton(onClick = { editingHome = null }) { Text("Cancel", color = TextSecondary) }
            }
        )
    }

    // Delete Home Confirmation
    deletingHome?.let { targetHome ->
        AlertDialog(
            onDismissRequest = { deletingHome = null },
            containerColor = CardDark,
            title = { Text("Delete Home?", color = BrandRed, fontWeight = FontWeight.Bold) },
            text = { Text("Delete '${targetHome.name}'?", color = TextSecondary) },
            confirmButton = {
                Button(
                    onClick = {
                        targetHome.id.toIntOrNull()?.let { viewModel.deleteHome(it) }
                        deletingHome = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = BrandRed)
                ) { Text("Delete", color = Color.White) }
            },
            dismissButton = {
                TextButton(onClick = { deletingHome = null }) { Text("Cancel", color = TextSecondary) }
            }
        )
    }

    // Channel-Level Room Reassignment Sheet / Dialog
    assignChannelsRoom?.let { targetRoom ->
        val selectedMap = remember(targetRoom.name, allRelays) {
            mutableStateMapOf<String, Boolean>().apply {
                allRelays.forEach { r ->
                    val key = "${r.resolvedNodeId}:${r.resolvedChannelId}"
                    put(key, r.room.equals(targetRoom.name, ignoreCase = true))
                }
            }
        }
        AlertDialog(
            onDismissRequest = { assignChannelsRoom = null },
            containerColor = CardDark,
            title = {
                Column {
                    Text("Assign Channels to ${targetRoom.name}", color = TextPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                    Text("Select relay channels that belong to this room", color = TextSecondary, fontSize = 11.sp)
                }
            },
            text = {
                if (allRelays.isEmpty()) {
                    Text("No relay channels available.", color = TextMuted, fontSize = 12.sp)
                } else {
                    LazyColumn(modifier = Modifier.heightIn(max = 320.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        items(allRelays, key = { "${it.resolvedNodeId}:${it.resolvedChannelId}" }) { relay ->
                            val key = "${relay.resolvedNodeId}:${relay.resolvedChannelId}"
                            val checked = selectedMap[key] == true
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(SurfaceDark)
                                    .clickable { selectedMap[key] = !checked }
                                    .padding(horizontal = 10.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "${relay.name} (Ch ${relay.resolvedChannelId})",
                                        color = TextPrimary,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                    Text(
                                        text = "${relay.resolvedNodeId} • Current: ${relay.room}",
                                        color = TextSecondary,
                                        fontSize = 10.sp
                                    )
                                }
                                Checkbox(
                                    checked = checked,
                                    onCheckedChange = { selectedMap[key] = it },
                                    colors = CheckboxDefaults.colors(checkedColor = BrandGreen)
                                )
                            }
                        }
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val rId = targetRoom.id.toIntOrNull() ?: 0
                        val changed = allRelays.mapNotNull { relay ->
                            val key = "${relay.resolvedNodeId}:${relay.resolvedChannelId}"
                            val wasInRoom = relay.room.equals(targetRoom.name, ignoreCase = true)
                            val nowInRoom = selectedMap[key] == true
                            when {
                                !wasInRoom && nowInRoom -> RelayAssignmentItem(
                                    nodeId = relay.resolvedNodeId,
                                    channelId = relay.resolvedChannelId,
                                    assigned = true,
                                    targetRoom = targetRoom.name
                                )
                                wasInRoom && !nowInRoom -> RelayAssignmentItem(
                                    nodeId = relay.resolvedNodeId,
                                    channelId = relay.resolvedChannelId,
                                    assigned = false,
                                    targetRoom = "General"
                                )
                                else -> null
                            }
                        }
                        viewModel.assignChannelsToRoom(rId, targetRoom.name, changed)
                        assignChannelsRoom = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = BrandGreen)
                ) { Text("Save Assignments", color = BgDark, fontWeight = FontWeight.Bold) }
            },
            dismissButton = {
                TextButton(onClick = { assignChannelsRoom = null }) { Text("Cancel", color = TextSecondary) }
            }
        )
    }
}

@Composable
private fun RoomMiniCategoryCounter(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    activeCount: Int,
    totalCount: Int,
    tint: Color
) {
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(6.dp))
            .background(if (activeCount > 0) tint.copy(alpha = 0.16f) else SurfaceDark)
            .padding(horizontal = 5.dp, vertical = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(2.dp)
    ) {
        Icon(icon, contentDescription = null, tint = if (activeCount > 0) tint else TextMuted, modifier = Modifier.size(11.dp))
        Text(
            text = "$activeCount/$totalCount",
            fontSize = 9.sp,
            fontWeight = FontWeight.SemiBold,
            color = if (activeCount > 0) tint else TextSecondary
        )
    }
}
