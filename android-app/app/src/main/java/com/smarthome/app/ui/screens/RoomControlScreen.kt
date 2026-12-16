package com.smarthome.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.AcUnit
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AspectRatio
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Fullscreen
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Lightbulb
import androidx.compose.material.icons.filled.Memory
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.NightsStay
import androidx.compose.material.icons.filled.Outlet
import androidx.compose.material.icons.filled.PanTool
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.PowerSettingsNew
import androidx.compose.material.icons.filled.Save
import androidx.compose.material.icons.filled.Sensors
import androidx.compose.material.icons.filled.ToggleOff
import androidx.compose.material.icons.filled.Cyclone
import androidx.compose.material.icons.filled.Tv
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smarthome.app.data.model.RelayCategory
import com.smarthome.app.data.model.RelayModel
import com.smarthome.app.data.model.RoomLayoutCodec
import com.smarthome.app.data.model.RoomSceneAction
import com.smarthome.app.data.model.RoomSceneModel
import com.smarthome.app.ui.components.AddFurnitureItemDialog
import com.smarthome.app.ui.components.EditRoomDimensionsDialog
import com.smarthome.app.ui.components.GlassCard
import com.smarthome.app.ui.components.RoomBlueprint2DCanvas
import com.smarthome.app.ui.components.RoomScene3DView
import com.smarthome.app.ui.components.RoomStageInspectorCard
import com.smarthome.app.ui.components.SaveRoomSceneDialog
import com.smarthome.app.ui.components.StageSelection
import com.smarthome.app.ui.theme.BgDark
import com.smarthome.app.ui.theme.BrandAmber
import com.smarthome.app.ui.theme.BrandBlue
import com.smarthome.app.ui.theme.BrandBlueLight
import com.smarthome.app.ui.theme.BrandCyan
import com.smarthome.app.ui.theme.BrandGreen
import com.smarthome.app.ui.theme.BrandPurple
import com.smarthome.app.ui.theme.BrandRed
import com.smarthome.app.ui.theme.CardBorder
import com.smarthome.app.ui.theme.CardDark
import com.smarthome.app.ui.theme.SurfaceDark
import com.smarthome.app.ui.theme.SwitchOffBg
import com.smarthome.app.ui.theme.SwitchOffThumb
import com.smarthome.app.ui.theme.TextMuted
import com.smarthome.app.ui.theme.TextPrimary
import com.smarthome.app.ui.theme.TextSecondary
import com.smarthome.app.viewmodel.HomeViewModel
import kotlinx.coroutines.delay

private data class SwitchboardGroup(
    val boardIndex: Int,
    val nodeId: String,
    val boardName: String,
    val ip: String,
    val isOnline: Boolean,
    val relays: List<RelayModel>
)

@Composable
fun RoomControlScreen(
    roomName: String,
    viewModel: HomeViewModel,
    onNavigateBack: () -> Unit,
    onNavigateToNodeDetail: (String) -> Unit,
    onNavigateToFloorPlan: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val bootstrap by viewModel.bootstrapState.collectAsState()
    val actionFeedback by viewModel.nodeActionResult.collectAsState()
    val currentUser by viewModel.currentUser.collectAsState()
    val canManage = currentUser?.canManage == true
    val canControl = currentUser?.canControl ?: false
    val haptic = LocalHapticFeedback.current

    val matchedRoom = remember(bootstrap.rooms, roomName) {
        bootstrap.rooms.find { it.name.trim().equals(roomName.trim(), ignoreCase = true) }
    }
    val hasRoomAccess = remember(currentUser, matchedRoom, bootstrap.rooms, roomName) {
        val user = currentUser ?: return@remember true
        if (matchedRoom != null) user.canAccessRoom(matchedRoom)
        else user.canAccessRoomName(roomName, bootstrap.rooms)
    }
    val roomId = matchedRoom?.id?.toIntOrNull() ?: 0
    val roomRelays = remember(bootstrap.relays, roomName) {
        bootstrap.relays.filter { it.room.trim().equals(roomName.trim(), ignoreCase = true) }
    }

    val boardIds = remember(roomRelays) { roomRelays.map { it.resolvedNodeId }.distinct() }
    val boardIndexByNodeId = remember(boardIds) { boardIds.mapIndexed { idx, nid -> nid to (idx + 1) }.toMap() }

    var isDirty by remember(roomName) { mutableStateOf(false) }
    var layoutState by remember(roomName) {
        mutableStateOf(RoomLayoutCodec.parse(matchedRoom?.layoutJson, roomName, roomRelays))
    }

    LaunchedEffect(matchedRoom?.layoutJson, roomRelays.size, isDirty) {
        if (!isDirty) {
            layoutState = RoomLayoutCodec.parse(matchedRoom?.layoutJson, roomName, roomRelays)
        }
    }

    LaunchedEffect(actionFeedback) {
        if (!actionFeedback.isNullOrBlank()) {
            delay(2300L)
            viewModel.clearNodeActionResult()
        }
    }

    var activeTab by remember(roomName) {
        mutableStateOf(if (layoutState.defaultView == "2d") "2D Blueprint" else "3D View")
    }
    var isEditMode by remember { mutableStateOf(false) }
    var selectedItem by remember { mutableStateOf<StageSelection?>(null) }
    var categoryFilter by remember { mutableStateOf<RelayCategory?>(null) }
    var editingRelay by remember { mutableStateOf<RelayModel?>(null) }

    var yawDeg by remember { mutableFloatStateOf(-36f) }
    var pitchDeg by remember { mutableFloatStateOf(34f) }
    var zoomScale by remember { mutableFloatStateOf(1.0f) }

    var showOverflowMenu by remember { mutableStateOf(false) }
    var showAddItemDialog by remember { mutableStateOf(false) }
    var showDimensionsDialog by remember { mutableStateOf(false) }
    var showSaveSceneDialog by remember { mutableStateOf(false) }

    LaunchedEffect(canManage) {
        if (!canManage && isEditMode) {
            isEditMode = false
        }
    }

    val filteredRelays = remember(roomRelays, categoryFilter) {
        if (categoryFilter == null) roomRelays
        else roomRelays.filter { RelayCategory.classify(it) == categoryFilter }
    }

    val switchboards = remember(filteredRelays, roomRelays, bootstrap.nodes) {
        filteredRelays
            .groupBy { it.resolvedNodeId }
            .map { (nodeId, relays) ->
                val node = bootstrap.nodes.find { it.resolvedNodeId == nodeId }
                val firstRelay = relays.firstOrNull()
                SwitchboardGroup(
                    boardIndex = boardIndexByNodeId[nodeId] ?: 1,
                    nodeId = nodeId,
                    boardName = node?.resolvedName ?: firstRelay?.nodeName ?: nodeId,
                    ip = node?.resolvedIp ?: firstRelay?.nodeIp.orEmpty(),
                    isOnline = node?.resolvedOnline ?: false,
                    relays = relays.sortedBy { it.resolvedChannelId }
                )
            }
            .sortedBy { it.boardIndex }
    }

    val allSwitchboards = remember(roomRelays, bootstrap.nodes) {
        roomRelays
            .groupBy { it.resolvedNodeId }
            .map { (nodeId, relays) ->
                val node = bootstrap.nodes.find { it.resolvedNodeId == nodeId }
                val firstRelay = relays.firstOrNull()
                SwitchboardGroup(
                    boardIndex = boardIndexByNodeId[nodeId] ?: 1,
                    nodeId = nodeId,
                    boardName = node?.resolvedName ?: firstRelay?.nodeName ?: nodeId,
                    ip = node?.resolvedIp ?: firstRelay?.nodeIp.orEmpty(),
                    isOnline = node?.resolvedOnline ?: false,
                    relays = relays.sortedBy { it.resolvedChannelId }
                )
            }
            .sortedBy { it.boardIndex }
    }

    val totalBoardsCount = boardIds.size

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(BgDark)
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            // 1. Header matching Reference Top Bar (Back | Title + Board/Appliance subtitle | Edit Pencil | Overflow)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(start = 6.dp, end = 6.dp, top = 8.dp, bottom = 4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = onNavigateBack) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                }

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = roomName,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "$totalBoardsCount ${if (totalBoardsCount == 1) "Switchboard" else "Switchboards"} • ${roomRelays.size} Appliances",
                        fontSize = 11.sp,
                        color = TextSecondary
                    )
                }

                if (canManage && activeTab != "Switchboard") {
                    if (isEditMode) {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(9.dp))
                                    .background(SurfaceDark)
                                    .border(1.dp, CardBorder, RoundedCornerShape(9.dp))
                                    .clickable {
                                        isDirty = false
                                        layoutState = RoomLayoutCodec.parse(matchedRoom?.layoutJson, roomName, roomRelays)
                                        isEditMode = false
                                        selectedItem = null
                                    }
                                    .padding(horizontal = 9.dp, vertical = 6.dp)
                            ) {
                                Text("Exit", color = TextSecondary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                            }
                            Row(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(9.dp))
                                    .background(if (isDirty) BrandGreen else BrandBlue)
                                    .clickable {
                                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                        val updated = layoutState.copy(defaultView = if (activeTab == "2D Blueprint") "2d" else "3d")
                                        layoutState = updated
                                        viewModel.saveRoomLayout(roomId, roomName, updated)
                                        isDirty = false
                                        isEditMode = false
                                        selectedItem = null
                                    }
                                    .padding(horizontal = 10.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(Icons.Default.Save, contentDescription = "Save & Publish", tint = Color.White, modifier = Modifier.size(14.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(if (isDirty) "Publish" else "Done", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    } else {
                        Row(
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .background(SurfaceDark)
                                .border(1.dp, CardBorder, RoundedCornerShape(10.dp))
                                .clickable { isEditMode = true }
                                .padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Icon(Icons.Default.Edit, contentDescription = "Edit Layout", tint = TextPrimary, modifier = Modifier.size(14.dp))
                            Text("Edit Layout", color = TextPrimary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }

                Box {
                    IconButton(onClick = { showOverflowMenu = true }) {
                        Icon(Icons.Default.MoreVert, contentDescription = "Room Options", tint = TextPrimary)
                    }
                    DropdownMenu(
                        expanded = showOverflowMenu,
                        onDismissRequest = { showOverflowMenu = false }
                    ) {
                        if (canManage) {
                            DropdownMenuItem(
                                text = { Text("Add 3D / 2D Item") },
                                onClick = {
                                    showOverflowMenu = false
                                    isEditMode = true
                                    if (activeTab == "Switchboard") activeTab = "3D View"
                                    showAddItemDialog = true
                                }
                            )
                            DropdownMenuItem(
                                text = { Text("Room Dimensions (${fmt1(layoutState.dimensions.width)}×${fmt1(layoutState.dimensions.depth)}m)") },
                                onClick = {
                                    showOverflowMenu = false
                                    showDimensionsDialog = true
                                }
                            )
                            DropdownMenuItem(
                                text = { Text("Save State as Scene") },
                                onClick = {
                                    showOverflowMenu = false
                                    showSaveSceneDialog = true
                                }
                            )
                        }
                        DropdownMenuItem(
                            text = { Text("Reset Camera") },
                            onClick = {
                                showOverflowMenu = false
                                yawDeg = -36f
                                pitchDeg = 34f
                                zoomScale = 1.0f
                            }
                        )
                        DropdownMenuItem(
                            text = { Text("Fullscreen Stage") },
                            onClick = {
                                showOverflowMenu = false
                                onNavigateToFloorPlan(roomName)
                            }
                        )
                    }
                }
            }

            // 2. 3-Tab Segmented Bar: [ Switchboard | 2D Blueprint | 3D View ]
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 6.dp)
                    .height(42.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(SurfaceDark)
                    .border(1.dp, CardBorder, RoundedCornerShape(12.dp))
                    .padding(3.dp),
                horizontalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                listOf("Switchboard", "2D Blueprint", "3D View").forEach { tab ->
                    val selected = activeTab == tab
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight()
                            .clip(RoundedCornerShape(9.dp))
                            .background(
                                if (selected) Brush.horizontalGradient(listOf(Color(0xFF4F46E5), Color(0xFF7C3AED)))
                                else Brush.horizontalGradient(listOf(Color.Transparent, Color.Transparent))
                            )
                            .clickable {
                                activeTab = tab
                                if (tab == "Switchboard") {
                                    isEditMode = false
                                    selectedItem = null
                                }
                            },
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = tab,
                            color = if (selected) Color.White else TextSecondary,
                            fontSize = 12.sp,
                            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                            maxLines = 1
                        )
                    }
                }
            }

            if (!hasRoomAccess) {
                Box(modifier = Modifier.fillMaxSize().padding(24.dp), contentAlignment = Alignment.Center) {
                    GlassCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(24.dp)) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                            Icon(Icons.Default.Home, contentDescription = null, tint = BrandAmber, modifier = Modifier.size(38.dp))
                            Text("Room Access Restricted", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                            Text("Your account is restricted to specific assigned rooms.", fontSize = 12.sp, color = TextSecondary)
                            Button(onClick = onNavigateBack, colors = ButtonDefaults.buttonColors(containerColor = BrandBlue)) {
                                Text("Back to My Rooms", color = Color.White)
                            }
                        }
                    }
                }
            } else {
            // 3. Tab Body
            when (activeTab) {
                "2D Blueprint", "3D View" -> {
                    val is3D = activeTab == "3D View"
                    val stageHeight = when {
                        isEditMode && selectedItem != null -> 270.dp
                        is3D -> 408.dp
                        else -> 368.dp
                    }

                    // 3. Main 3D / 2D Interactive Viewer (Unobstructed edge-to-edge stage)
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(stageHeight)
                            .padding(horizontal = 8.dp, vertical = 4.dp)
                            .clip(RoundedCornerShape(16.dp))
                            .border(
                                width = if (isEditMode) 1.5.dp else 1.dp,
                                color = if (isEditMode) BrandCyan else CardBorder,
                                shape = RoundedCornerShape(16.dp)
                            )
                    ) {
                        if (is3D) {
                            RoomScene3DView(
                                layoutState = layoutState,
                                relays = roomRelays,
                                boardIndexByNodeId = boardIndexByNodeId,
                                isEditMode = isEditMode,
                                categoryFilter = categoryFilter,
                                selectedItem = selectedItem,
                                onSelectItem = { selectedItem = it },
                                onToggleRelay = { nid, ch ->
                                    if (canControl) {
                                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                        viewModel.toggleRelay(nid, ch)
                                    }
                                },
                                onOpenFullscreen = { onNavigateToFloorPlan(roomName) },
                                showOverlaySelectedCard = false,
                                modifier = Modifier.fillMaxSize()
                            )
                        } else {
                            RoomBlueprint2DCanvas(
                                layoutState = layoutState,
                                relays = roomRelays,
                                boardIndexByNodeId = boardIndexByNodeId,
                                isEditMode = isEditMode,
                                categoryFilter = categoryFilter,
                                selectedItem = selectedItem,
                                onSelectItem = { selectedItem = it },
                                onMoveFurniture = { id, nx, nz ->
                                    isDirty = true
                                    layoutState = layoutState.copy(
                                        furniture = layoutState.furniture.map { item ->
                                            if (item.id == id) item.copy(x = nx, z = nz) else item
                                        }
                                    )
                                },
                                onResizeFurniture = { id, newW, newD ->
                                    isDirty = true
                                    layoutState = layoutState.copy(
                                        furniture = layoutState.furniture.map { item ->
                                            if (item.id == id) item.copy(widthM = newW, depthM = newD) else item
                                        }
                                    )
                                },
                                onMoveAppliance = { key, nx, nz ->
                                    val existing = layoutState.appliances[key] ?: return@RoomBlueprint2DCanvas
                                    isDirty = true
                                    layoutState = layoutState.copy(
                                        appliances = layoutState.appliances + (key to existing.copy(x = nx, z = nz))
                                    )
                                },
                                onResizeAppliance = { key, newScale ->
                                    val existing = layoutState.appliances[key] ?: return@RoomBlueprint2DCanvas
                                    isDirty = true
                                    layoutState = layoutState.copy(
                                        appliances = layoutState.appliances + (key to existing.copy(scale = newScale))
                                    )
                                },
                                onToggleRelay = { nid, ch ->
                                    if (canControl) {
                                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                        viewModel.toggleRelay(nid, ch)
                                    }
                                },
                                showOverlaySelectedCard = false,
                                modifier = Modifier.fillMaxSize()
                            )
                        }

                        // Edit Toolbar inside Stage bottom-right
                        if (isEditMode) {
                            Row(
                                modifier = Modifier
                                    .align(Alignment.BottomEnd)
                                    .padding(8.dp),
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                StageSmallActionPill(Icons.Default.AspectRatio, "Room Size", BrandAmber) {
                                    showDimensionsDialog = true
                                }
                                StageSmallActionPill(Icons.Default.Add, "Add Item", BrandCyan, filled = true) {
                                    showAddItemDialog = true
                                }
                            }
                        }
                    }

                    // In Edit Mode (especially for 3D GLBs), quick item selector strip
                    if (isEditMode) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 14.dp, vertical = 2.dp)
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            roomRelays.forEach { relay ->
                                val k = "${relay.resolvedNodeId}:${relay.resolvedChannelId}"
                                val sel = selectedItem is StageSelection.Appliance && (selectedItem as StageSelection.Appliance).key == k
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(if (sel) BrandBlue.copy(alpha = 0.25f) else SurfaceDark)
                                        .border(1.dp, if (sel) BrandBlueLight else CardBorder, RoundedCornerShape(8.dp))
                                        .clickable { selectedItem = StageSelection.Appliance(k) }
                                        .padding(horizontal = 8.dp, vertical = 4.dp)
                                ) {
                                    Text(relay.name, color = if (sel) BrandCyan else TextSecondary, fontSize = 10.sp)
                                }
                            }
                            layoutState.furniture.forEach { item ->
                                val sel = selectedItem is StageSelection.Furniture && (selectedItem as StageSelection.Furniture).id == item.id
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(if (sel) BrandPurple.copy(alpha = 0.25f) else SurfaceDark)
                                        .border(1.dp, if (sel) BrandPurple else CardBorder, RoundedCornerShape(8.dp))
                                        .clickable { selectedItem = StageSelection.Furniture(item.id) }
                                        .padding(horizontal = 8.dp, vertical = 4.dp)
                                ) {
                                    Text(item.label, color = if (sel) BrandCyan else TextSecondary, fontSize = 10.sp)
                                }
                            }
                        }
                    }

                    // Selected Move / Resize Sliders Inspector when in Edit Mode
                    if (isEditMode && selectedItem != null) {
                        RoomStageInspectorCard(
                            selectedItem = selectedItem!!,
                            layoutState = layoutState,
                            relays = roomRelays,
                            onUpdateFurniture = { updatedItem ->
                                isDirty = true
                                layoutState = layoutState.copy(
                                    furniture = layoutState.furniture.map {
                                        if (it.id == updatedItem.id) updatedItem else it
                                    }
                                )
                            },
                            onDeleteFurniture = { id ->
                                isDirty = true
                                layoutState = layoutState.copy(
                                    furniture = layoutState.furniture.filterNot { it.id == id }
                                )
                                selectedItem = null
                            },
                            onUpdateAppliance = { key, updatedPlacement ->
                                isDirty = true
                                layoutState = layoutState.copy(
                                    appliances = layoutState.appliances + (key to updatedPlacement)
                                )
                            },
                            onClearSelection = { selectedItem = null },
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 4.dp)
                        )
                    }

                    // 4. Pinned Selected Appliance Information & ON/OFF Control directly under Stage
                    val selectedApplianceTuple = remember(selectedItem, roomRelays, layoutState.appliances) {
                        val sel = selectedItem as? StageSelection.Appliance ?: return@remember null
                        val relay = roomRelays.find { "${it.resolvedNodeId}:${it.resolvedChannelId}" == sel.key } ?: return@remember null
                        val placement = layoutState.appliances[sel.key]
                        relay to placement
                    }

                    if (!isEditMode) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 14.dp, vertical = 4.dp)
                        ) {
                            if (selectedApplianceTuple != null) {
                                val (selRelay, selPlacement) = selectedApplianceTuple
                                val selCat = RelayCategory.classify(selRelay)
                                val selBoard = boardIndexByNodeId[selRelay.resolvedNodeId] ?: 1
                                val posLabel = selPlacement?.let { " • (${fmt1(it.x)}, ${fmt1(it.z)}m)" }.orEmpty()
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(CardDark)
                                        .border(
                                            1.dp,
                                            if (selRelay.state) BrandGreen.copy(alpha = 0.55f) else BrandBlueLight.copy(alpha = 0.55f),
                                            RoundedCornerShape(14.dp)
                                        )
                                        .padding(horizontal = 12.dp, vertical = 8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(34.dp)
                                            .clip(CircleShape)
                                            .background(if (selRelay.state) BrandGreen.copy(alpha = 0.16f) else SwitchOffBg),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            imageVector = relayIconVector(selCat, selRelay),
                                            contentDescription = null,
                                            tint = if (selRelay.state) BrandGreen else TextSecondary,
                                            modifier = Modifier.size(18.dp)
                                        )
                                    }
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = selRelay.name,
                                            color = TextPrimary,
                                            fontSize = 13.sp,
                                            fontWeight = FontWeight.Bold,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        Text(
                                            text = "Board $selBoard • CH${selRelay.resolvedChannelId} (GPIO${selRelay.gpioPin})$posLabel",
                                            color = TextSecondary,
                                            fontSize = 11.sp,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(7.dp))
                                            .background(if (selRelay.state) BrandGreen.copy(alpha = 0.18f) else SurfaceDark)
                                            .padding(horizontal = 7.dp, vertical = 3.dp)
                                    ) {
                                        Text(
                                            text = if (selRelay.state) "ON" else "OFF",
                                            color = if (selRelay.state) BrandGreen else TextMuted,
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.Bold
                                        )
                                    }
                                    Switch(
                                        checked = selRelay.state,
                                        enabled = canControl,
                                        onCheckedChange = {
                                            if (canControl) {
                                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                                viewModel.toggleRelay(selRelay.resolvedNodeId, selRelay.resolvedChannelId)
                                            }
                                        },
                                        colors = SwitchDefaults.colors(
                                            checkedThumbColor = Color.White,
                                            checkedTrackColor = BrandGreen,
                                            uncheckedThumbColor = SwitchOffThumb,
                                            uncheckedTrackColor = SwitchOffBg
                                        )
                                    )
                                    IconButton(onClick = { selectedItem = null }, modifier = Modifier.size(24.dp)) {
                                        Icon(Icons.Default.Close, contentDescription = "Clear Selection", tint = TextMuted, modifier = Modifier.size(15.dp))
                                    }
                                }
                            } else {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(SurfaceDark)
                                        .border(1.dp, CardBorder, RoundedCornerShape(10.dp))
                                        .padding(horizontal = 12.dp, vertical = 7.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Icon(Icons.Default.PanTool, contentDescription = null, tint = TextMuted, modifier = Modifier.size(13.dp))
                                    Text(
                                        text = if (is3D) "Tap any 3D appliance to select & control • Drag to orbit, pinch to zoom"
                                        else "Tap any appliance icon on the blueprint to inspect & toggle",
                                        color = TextSecondary,
                                        fontSize = 11.sp,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                        }
                    }

                    // 5–7. Category Filters -> Switchboards & Appliances -> Scenes
                    LazyColumn(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f)
                            .padding(horizontal = 14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        contentPadding = PaddingValues(top = 6.dp, bottom = 24.dp)
                    ) {

                        // 5. Appliance Category Filters
                        if (roomRelays.isNotEmpty()) {
                            item(key = "stage_category_filters") {
                                RoomCategoryFilterRow(
                                    roomRelays = roomRelays,
                                    categoryFilter = categoryFilter,
                                    onSelectFilter = { categoryFilter = it }
                                )
                            }
                        }

                        // 6. Switchboard Cards & Live Appliance List
                        if (allSwitchboards.isNotEmpty()) {
                            item(key = "stage_switchboards") {
                                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Text(
                                        text = "Switchboards",
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = TextPrimary
                                    )
                                    LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                        items(allSwitchboards, key = { it.nodeId }) { board ->
                                            val activeCnt = board.relays.count { it.state }
                                            GlassCard(
                                                modifier = Modifier
                                                    .width(194.dp)
                                                    .let { if (canManage) it.clickable { onNavigateToNodeDetail(board.nodeId) } else it },
                                                borderColor = if (board.isOnline) BrandBlueLight.copy(alpha = 0.45f) else CardBorder,
                                                backgroundColor = SurfaceDark,
                                                contentPadding = PaddingValues(11.dp)
                                            ) {
                                                Row(
                                                    modifier = Modifier.fillMaxWidth(),
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.SpaceBetween
                                                ) {
                                                    Row(
                                                        verticalAlignment = Alignment.CenterVertically,
                                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                                        modifier = Modifier.weight(1f)
                                                    ) {
                                                        Box(
                                                            modifier = Modifier
                                                                .size(30.dp)
                                                                .clip(RoundedCornerShape(8.dp))
                                                                .background(BrandBlue.copy(alpha = 0.2f)),
                                                            contentAlignment = Alignment.Center
                                                        ) {
                                                            Icon(Icons.Default.Memory, contentDescription = null, tint = BrandCyan, modifier = Modifier.size(16.dp))
                                                        }
                                                        Column {
                                                            Text(
                                                                text = "Board ${board.boardIndex} (${board.relays.size}CH)",
                                                                color = TextPrimary,
                                                                fontSize = 12.sp,
                                                                fontWeight = FontWeight.Bold,
                                                                maxLines = 1
                                                            )
                                                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                                                Box(
                                                                    modifier = Modifier
                                                                        .size(6.dp)
                                                                        .clip(CircleShape)
                                                                        .background(if (board.isOnline) BrandGreen else TextMuted)
                                                                )
                                                                Text(
                                                                    text = "${if (board.isOnline) "Online" else "Offline"} • $activeCnt/${board.relays.size} ON",
                                                                    color = if (board.isOnline) BrandGreen else TextMuted,
                                                                    fontSize = 10.sp
                                                                )
                                                            }
                                                        }
                                                    }
                                                    Icon(Icons.Default.ChevronRight, contentDescription = null, tint = TextSecondary, modifier = Modifier.size(16.dp))
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }

                        item(key = "stage_appliances_header") {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "Appliances (${filteredRelays.size})",
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = TextPrimary
                                )
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    if (canControl) {
                                        BatchActionPill("All ON", BrandGreen) {
                                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                            viewModel.batchRoom(roomName, true)
                                        }
                                        BatchActionPill("All OFF", BrandRed) {
                                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                            viewModel.batchRoom(roomName, false)
                                        }
                                    } else {
                                        Text("Read-only", fontSize = 11.sp, color = BrandAmber, fontWeight = FontWeight.SemiBold)
                                    }
                                }
                            }
                        }

                        if (filteredRelays.isEmpty()) {
                            item(key = "stage_empty") { EmptyRoomRelaysCard(roomName) }
                        } else {
                            items(filteredRelays, key = { "stage_${it.resolvedNodeId}_${it.resolvedChannelId}" }) { relay ->
                                val bIdx = boardIndexByNodeId[relay.resolvedNodeId] ?: 1
                                RelayApplianceRowCard(
                                    relay = relay,
                                    boardIndex = bIdx,
                                    canManage = canManage,
                                    canControl = canControl,
                                    onEdit = { if (canManage) editingRelay = relay },
                                    onToggle = {
                                        if (canControl) {
                                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                            viewModel.toggleRelay(relay.resolvedNodeId, relay.resolvedChannelId)
                                        }
                                    }
                                )
                            }
                        }

                        // 7. Scenes (Sleep, Movie, Leave Room + Custom Scenes)
                        item(key = "stage_scenes") {
                            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = "Scenes",
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = TextPrimary
                                    )
                                    if (canManage) {
                                        Text(
                                            text = "+ Save Scene",
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = BrandCyan,
                                            modifier = Modifier.clickable { showSaveSceneDialog = true }
                                        )
                                    }
                                }

                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .horizontalScroll(rememberScrollState()),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    layoutState.scenes.forEach { scene ->
                                        val shortName = when (scene.id) {
                                            "builtin_sleep" -> "Sleep"
                                            "builtin_movie" -> "Movie"
                                            "builtin_leave" -> "Leave"
                                            else -> scene.name
                                        }
                                        val (bgStart, bgEnd, vec) = when (scene.icon) {
                                            "moon" -> Triple(Color(0xFF312E81), Color(0xFF4C1D95), Icons.Default.NightsStay)
                                            "tv" -> Triple(Color(0xFF1E3A8A), Color(0xFF1D4ED8), Icons.Default.PlayArrow)
                                            "door" -> Triple(Color(0xFF064E3B), Color(0xFF047857), Icons.Default.Home)
                                            else -> Triple(Color(0xFF164E63), Color(0xFF0E7490), Icons.Default.Lightbulb)
                                        }
                                        SceneSquareTile(shortName, vec, bgStart, bgEnd) {
                                            if (canControl) {
                                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                                viewModel.executeRoomScene(scene)
                                            }
                                        }
                                    }
                                    if (canControl) {
                                        SceneSquareTile(
                                            label = "All OFF",
                                            icon = Icons.Default.PowerSettingsNew,
                                            bgStart = Color(0xFF7F1D1D),
                                            bgEnd = Color(0xFF450A0A)
                                        ) {
                                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                            viewModel.batchRoom(roomName, false)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                else -> {
                    // SWITCHBOARD TAB: Full Board-Grouped View with Category Filters + Per-Board Batches
                    LazyColumn(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f)
                            .padding(horizontal = 16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                        contentPadding = PaddingValues(top = 6.dp, bottom = 28.dp)
                    ) {
                        if (roomRelays.isNotEmpty()) {
                            item {
                                RoomCategoryFilterRow(
                                    roomRelays = roomRelays,
                                    categoryFilter = categoryFilter,
                                    onSelectFilter = { categoryFilter = it }
                                )
                            }
                        }

                        if (roomRelays.isEmpty()) {
                            item { EmptyRoomRelaysCard(roomName) }
                        } else {
                            switchboards.forEach { board ->
                                item(key = "board_hdr_${board.nodeId}") {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clip(RoundedCornerShape(14.dp))
                                            .background(SurfaceDark)
                                            .border(
                                                1.dp,
                                                if (board.isOnline) BrandCyan.copy(alpha = 0.45f) else CardBorder,
                                                RoundedCornerShape(14.dp)
                                            )
                                            .let { if (canManage) it.clickable { onNavigateToNodeDetail(board.nodeId) } else it }
                                            .padding(horizontal = 12.dp, vertical = 10.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(7.dp))
                                                .background(BrandCyan.copy(alpha = 0.18f))
                                                .padding(horizontal = 7.dp, vertical = 3.dp)
                                        ) {
                                            Text("B${board.boardIndex}", color = BrandCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                        }
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Column(modifier = Modifier.weight(1f)) {
                                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                                Text(
                                                    text = board.boardName,
                                                    color = TextPrimary,
                                                    fontSize = 13.sp,
                                                    fontWeight = FontWeight.Bold,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                                Box(
                                                    modifier = Modifier
                                                        .size(7.dp)
                                                        .clip(CircleShape)
                                                        .background(if (board.isOnline) BrandGreen else TextMuted)
                                                )
                                            }
                                            val activeBoard = board.relays.count { it.state }
                                            Text(
                                                text = "${board.ip.ifBlank { board.nodeId }} • $activeBoard/${board.relays.size} ON",
                                                color = TextSecondary,
                                                fontSize = 11.sp
                                            )
                                        }
                                        if (canControl) {
                                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                                BatchActionPill("ON", BrandGreen) {
                                                    viewModel.executeRoomScene(
                                                        RoomSceneModel(
                                                            id = "board_on_${board.nodeId}",
                                                            name = "${board.boardName} ON",
                                                            actions = board.relays.map {
                                                                RoomSceneAction(it.resolvedNodeId, it.resolvedChannelId, state = true)
                                                            }
                                                        )
                                                    )
                                                }
                                                BatchActionPill("OFF", BrandRed) {
                                                    viewModel.executeRoomScene(
                                                        RoomSceneModel(
                                                            id = "board_off_${board.nodeId}",
                                                            name = "${board.boardName} OFF",
                                                            actions = board.relays.map {
                                                                RoomSceneAction(it.resolvedNodeId, it.resolvedChannelId, state = false)
                                                            }
                                                        )
                                                    )
                                                }
                                            }
                                        }
                                    }
                                }

                                items(board.relays, key = { "${it.resolvedNodeId}_${it.resolvedChannelId}" }) { relay ->
                                    RelayApplianceRowCard(
                                        relay = relay,
                                        boardIndex = board.boardIndex,
                                        canManage = canManage,
                                        canControl = canControl,
                                        onEdit = { if (canManage) editingRelay = relay },
                                        onToggle = {
                                            if (canControl) {
                                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                                viewModel.toggleRelay(relay.resolvedNodeId, relay.resolvedChannelId)
                                            }
                                        }
                                    )
                                }
                            }
                        }
                    }
                }
            }
            }
        }

        // Transient Action Toast
        actionFeedback?.takeIf { it.isNotBlank() }?.let { msg ->
            Row(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .padding(top = 60.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(Color(0xEB0B2922))
                    .border(1.dp, BrandGreen, RoundedCornerShape(10.dp))
                    .padding(horizontal = 12.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(Icons.Default.Check, contentDescription = null, tint = BrandGreen, modifier = Modifier.size(14.dp))
                Spacer(modifier = Modifier.width(5.dp))
                Text(msg, color = TextPrimary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
            }
        }
    }

    // Dialogs
    if (showAddItemDialog) {
        AddFurnitureItemDialog(
            dimensions = layoutState.dimensions,
            onDismiss = { showAddItemDialog = false },
            onAddItem = { newItem ->
                layoutState = layoutState.copy(furniture = layoutState.furniture + newItem)
                selectedItem = StageSelection.Furniture(newItem.id)
                isDirty = true
                showAddItemDialog = false
            }
        )
    }

    if (showDimensionsDialog) {
        EditRoomDimensionsDialog(
            initialDimensions = layoutState.dimensions,
            onDismiss = { showDimensionsDialog = false },
            onApply = { newDims ->
                layoutState = layoutState.copy(dimensions = newDims)
                isDirty = true
                showDimensionsDialog = false
            }
        )
    }

    if (showSaveSceneDialog) {
        SaveRoomSceneDialog(
            roomRelays = roomRelays,
            existingCount = layoutState.scenes.size,
            onDismiss = { showSaveSceneDialog = false },
            onSaveScene = { newScene ->
                val updated = layoutState.copy(scenes = layoutState.scenes + newScene)
                layoutState = updated
                viewModel.saveRoomLayout(roomId, roomName, updated)
                showSaveSceneDialog = false
            }
        )
    }

    editingRelay?.let { target ->
        ConfigureRelayDialog(
            target = target,
            roomName = roomName,
            onDismiss = { editingRelay = null },
            onSave = { name, fn, ic ->
                viewModel.updateRelayAdvancedConfig(
                    nodeId = target.resolvedNodeId,
                    channelId = target.resolvedChannelId,
                    name = name,
                    room = roomName,
                    function = fn,
                    icon = ic
                )
                editingRelay = null
            }
        )
    }
}

@Composable
private fun RelayApplianceRowCard(
    relay: RelayModel,
    boardIndex: Int,
    canManage: Boolean = true,
    canControl: Boolean = true,
    onEdit: () -> Unit,
    onToggle: () -> Unit
) {
    val cat = RelayCategory.classify(relay)
    val accent = when (cat) {
        RelayCategory.FAN -> BrandCyan
        RelayCategory.LIGHT -> BrandAmber
        RelayCategory.MEDIA -> BrandBlueLight
        RelayCategory.SOCKET -> BrandGreen
        RelayCategory.SENSOR -> BrandPurple
    }
    val iconVector: ImageVector = relayIconVector(cat, relay)

    GlassCard(
        modifier = Modifier
            .fillMaxWidth()
            .let { if (canManage) it.clickable(onClick = onEdit) else it },
        borderColor = if (relay.state) accent.copy(alpha = 0.45f) else CardBorder.copy(alpha = 0.35f),
        backgroundColor = if (relay.state) CardDark.copy(alpha = 0.96f) else SurfaceDark.copy(alpha = 0.88f),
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
                        .size(40.dp)
                        .clip(CircleShape)
                        .background(if (relay.state) accent.copy(alpha = 0.22f) else SwitchOffBg),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = iconVector,
                        contentDescription = null,
                        tint = if (relay.state) accent else TextSecondary,
                        modifier = Modifier.size(21.dp)
                    )
                }

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = relay.name,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = TextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = "Board $boardIndex • CH${relay.resolvedChannelId} (GPIO${relay.gpioPin})",
                        fontSize = 11.sp,
                        color = TextMuted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            Switch(
                checked = relay.state,
                enabled = canControl,
                onCheckedChange = { if (canControl) onToggle() },
                colors = SwitchDefaults.colors(
                    checkedThumbColor = Color.White,
                    checkedTrackColor = BrandGreen,
                    uncheckedThumbColor = SwitchOffThumb,
                    uncheckedTrackColor = SwitchOffBg
                )
            )
        }
    }
}

@Composable
private fun SceneSquareTile(
    label: String,
    icon: ImageVector,
    bgStart: Color,
    bgEnd: Color,
    onClick: () -> Unit
) {
    Column(
        modifier = Modifier
            .width(82.dp)
            .clip(RoundedCornerShape(14.dp))
            .background(Brush.verticalGradient(listOf(bgStart, bgEnd)))
            .border(1.dp, Color.White.copy(alpha = 0.14f), RoundedCornerShape(14.dp))
            .clickable(onClick = onClick)
            .padding(vertical = 12.dp, horizontal = 6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Icon(icon, contentDescription = label, tint = Color.White, modifier = Modifier.size(22.dp))
        Text(label, color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
private fun BatchActionPill(label: String, accent: Color, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(10.dp))
            .background(accent.copy(alpha = 0.18f))
            .border(1.dp, accent.copy(alpha = 0.45f), RoundedCornerShape(10.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 5.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Icon(Icons.Default.PowerSettingsNew, contentDescription = null, tint = accent, modifier = Modifier.size(12.dp))
        Text(label, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = accent)
    }
}

@Composable
private fun StageSmallActionPill(
    icon: ImageVector,
    label: String,
    accent: Color,
    filled: Boolean = false,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(9.dp))
            .background(if (filled) accent else Color(0xE6131C31))
            .border(1.dp, if (filled) accent else CardBorder, RoundedCornerShape(9.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 9.dp, vertical = 5.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(icon, contentDescription = null, tint = if (filled) Color(0xFF06101E) else accent, modifier = Modifier.size(14.dp))
        Spacer(modifier = Modifier.width(3.dp))
        Text(label, color = if (filled) Color(0xFF06101E) else TextPrimary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun EmptyRoomRelaysCard(roomName: String) {
    GlassCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(24.dp)) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
            Icon(Icons.Default.ToggleOff, contentDescription = null, tint = TextMuted, modifier = Modifier.size(36.dp))
            Spacer(modifier = Modifier.height(10.dp))
            Text("No Appliances Assigned to $roomName", fontSize = 15.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = "Assign relay channels from Devices → Configure to see switchboards and appliances here.",
                fontSize = 12.sp,
                color = TextSecondary
            )
        }
    }
}

@Composable
private fun ConfigureRelayDialog(
    target: RelayModel,
    roomName: String,
    onDismiss: () -> Unit,
    onSave: (String, String, String) -> Unit
) {
    var nameInput by remember(target) { mutableStateOf(target.name) }
    var selectedFn by remember(target) { mutableStateOf(target.function?.takeIf { it.isNotBlank() } ?: "Light") }
    var selectedIcon by remember(target) { mutableStateOf(target.icon?.takeIf { it.isNotBlank() } ?: "bulb") }

    val presets = listOf(
        Triple("Light", "bulb", Icons.Default.Lightbulb),
        Triple("Fan", "fan", Icons.Default.Cyclone),
        Triple("Socket", "socket", Icons.Default.Outlet),
        Triple("TV / Media", "tv", Icons.Default.Tv),
        Triple("AC Unit", "ac", Icons.Default.AcUnit)
    )

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = CardDark,
        titleContentColor = TextPrimary,
        title = { Text("Configure Appliance ($roomName)", fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = nameInput,
                    onValueChange = { nameInput = it },
                    label = { Text("Appliance Name", color = TextSecondary, fontSize = 12.sp) },
                    singleLine = true,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = BrandCyan,
                        unfocusedBorderColor = CardBorder,
                        focusedTextColor = TextPrimary,
                        unfocusedTextColor = TextPrimary
                    ),
                    modifier = Modifier.fillMaxWidth()
                )
                Text("Appliance Icon & Category:", color = TextSecondary, fontSize = 12.sp)
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    presets.forEach { (fn, ic, vec) ->
                        val isSel = selectedIcon == ic || selectedFn.equals(fn, ignoreCase = true)
                        Column(
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .background(if (isSel) BrandCyan.copy(alpha = 0.2f) else SurfaceDark)
                                .border(1.dp, if (isSel) BrandCyan else CardBorder, RoundedCornerShape(10.dp))
                                .clickable {
                                    selectedFn = fn
                                    selectedIcon = ic
                                }
                                .padding(horizontal = 10.dp, vertical = 8.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Icon(vec, contentDescription = fn, tint = if (isSel) BrandCyan else TextSecondary, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.height(3.dp))
                            Text(fn, color = TextPrimary, fontSize = 10.sp)
                        }
                    }
                }
            }
        },
        confirmButton = {
            Button(
                colors = ButtonDefaults.buttonColors(containerColor = BrandBlue),
                onClick = { onSave(nameInput, selectedFn, selectedIcon) }
            ) {
                Text("Save", color = Color.White)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel", color = TextSecondary) }
        }
    )
}

@Composable
private fun RoomCategoryFilterRow(
    roomRelays: List<RelayModel>,
    categoryFilter: RelayCategory?,
    onSelectFilter: (RelayCategory?) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        RoomCategoryChip("All (${roomRelays.size})", categoryFilter == null, BrandBlueLight) {
            onSelectFilter(null)
        }
        val fans = roomRelays.count { RelayCategory.classify(it) == RelayCategory.FAN }
        if (fans > 0) {
            RoomCategoryChip("Fans ($fans)", categoryFilter == RelayCategory.FAN, BrandCyan) {
                onSelectFilter(if (categoryFilter == RelayCategory.FAN) null else RelayCategory.FAN)
            }
        }
        val lights = roomRelays.count { RelayCategory.classify(it) == RelayCategory.LIGHT }
        if (lights > 0) {
            RoomCategoryChip("Lights ($lights)", categoryFilter == RelayCategory.LIGHT, BrandAmber) {
                onSelectFilter(if (categoryFilter == RelayCategory.LIGHT) null else RelayCategory.LIGHT)
            }
        }
        val media = roomRelays.count { RelayCategory.classify(it) == RelayCategory.MEDIA }
        if (media > 0) {
            RoomCategoryChip("Media ($media)", categoryFilter == RelayCategory.MEDIA, BrandPurple) {
                onSelectFilter(if (categoryFilter == RelayCategory.MEDIA) null else RelayCategory.MEDIA)
            }
        }
        val sockets = roomRelays.count { RelayCategory.classify(it) == RelayCategory.SOCKET }
        if (sockets > 0) {
            RoomCategoryChip("Sockets ($sockets)", categoryFilter == RelayCategory.SOCKET, BrandGreen) {
                onSelectFilter(if (categoryFilter == RelayCategory.SOCKET) null else RelayCategory.SOCKET)
            }
        }
    }
}

private fun relayIconVector(cat: RelayCategory, relay: RelayModel): ImageVector {
    return when (cat) {
        RelayCategory.FAN -> Icons.Default.Cyclone
        RelayCategory.LIGHT -> Icons.Default.Lightbulb
        RelayCategory.MEDIA -> if ((relay.name + (relay.function ?: "")).contains("ac", true)) Icons.Default.AcUnit else Icons.Default.Tv
        RelayCategory.SOCKET -> Icons.Default.Outlet
        RelayCategory.SENSOR -> Icons.Default.Sensors
    }
}

@Composable
private fun RoomCategoryChip(
    label: String,
    selected: Boolean,
    accent: Color,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(10.dp))
            .background(if (selected) accent.copy(alpha = 0.22f) else SurfaceDark)
            .border(1.dp, if (selected) accent else CardBorder, RoundedCornerShape(10.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 11.dp, vertical = 5.dp)
    ) {
        Text(
            text = label,
            color = if (selected) accent else TextSecondary,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold
        )
    }
}

private fun fmt1(v: Float): String = String.format(java.util.Locale.US, "%.1f", v)
