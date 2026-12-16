package com.smarthome.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.RotateLeft
import androidx.compose.material.icons.automirrored.filled.RotateRight
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AspectRatio
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Layers
import androidx.compose.material.icons.filled.Lightbulb
import androidx.compose.material.icons.filled.NightsStay
import androidx.compose.material.icons.filled.PowerSettingsNew
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Save
import androidx.compose.material.icons.filled.Tv
import androidx.compose.material.icons.filled.ViewInAr
import androidx.compose.material.icons.filled.ZoomIn
import androidx.compose.material.icons.filled.ZoomOut
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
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
import com.smarthome.app.data.model.RoomLayoutCodec
import com.smarthome.app.data.model.RoomSceneModel
import com.smarthome.app.ui.components.AddFurnitureItemDialog
import com.smarthome.app.ui.components.EditRoomDimensionsDialog
import com.smarthome.app.ui.components.RoomBlueprint2DCanvas
import com.smarthome.app.ui.components.RoomScene3DView
import com.smarthome.app.ui.components.RoomStageInspectorCard
import com.smarthome.app.ui.components.SaveRoomSceneDialog
import com.smarthome.app.ui.components.StageSelection
import com.smarthome.app.ui.components.fmt1m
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
import com.smarthome.app.ui.theme.TextPrimary
import com.smarthome.app.ui.theme.TextSecondary
import com.smarthome.app.viewmodel.HomeViewModel
import java.util.Locale

@Composable
fun FloorPlanScreen(
    roomName: String,
    viewModel: HomeViewModel,
    onNavigateBack: () -> Unit,
    onNavigateToDevices: () -> Unit = {},
    modifier: Modifier = Modifier
) {
    val bootstrap by viewModel.bootstrapState.collectAsState()
    val actionFeedback by viewModel.nodeActionResult.collectAsState()
    val currentUser by viewModel.currentUser.collectAsState()
    val canManage = currentUser?.canManage == true
    val canControl = currentUser?.canControl ?: false
    val haptic = LocalHapticFeedback.current

    LaunchedEffect(actionFeedback) {
        if (!actionFeedback.isNullOrBlank()) {
            kotlinx.coroutines.delay(2400)
            viewModel.clearNodeActionResult()
        }
    }

    val matchedRoom = remember(bootstrap.rooms, roomName) {
        bootstrap.rooms.find { it.name.equals(roomName, ignoreCase = true) }
    }
    val roomId = matchedRoom?.id?.toIntOrNull() ?: 0
    val roomRelays = remember(bootstrap.relays, roomName) {
        bootstrap.relays.filter { it.room.equals(roomName, ignoreCase = true) }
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

    var is3D by remember(roomName) { mutableStateOf(layoutState.defaultView != "2d") }
    var isEditMode by remember { mutableStateOf(false) }
    var selectedItem by remember { mutableStateOf<StageSelection?>(null) }
    var categoryFilter by remember { mutableStateOf<RelayCategory?>(null) }

    LaunchedEffect(canManage) {
        if (!canManage && isEditMode) {
            isEditMode = false
        }
    }

    var yawDeg by remember { mutableFloatStateOf(-36f) }
    var pitchDeg by remember { mutableFloatStateOf(34f) }
    var zoomScale by remember { mutableFloatStateOf(1.0f) }

    var showAddItemDialog by remember { mutableStateOf(false) }
    var showDimensionsDialog by remember { mutableStateOf(false) }
    var showSaveSceneDialog by remember { mutableStateOf(false) }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BgDark)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(start = 8.dp, end = 12.dp, top = 10.dp, bottom = 6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onNavigateBack) {
                Icon(Icons.Default.Close, contentDescription = "Back", tint = TextPrimary)
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = roomName,
                    color = TextPrimary,
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = "Board: ${boardIds.size} | Appliances: ${roomRelays.size} • ${fmt1m(layoutState.dimensions.width)}m × ${fmt1m(layoutState.dimensions.depth)}m",
                    color = TextSecondary,
                    fontSize = 11.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }

            if (canManage) {
                if (isEditMode) {
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (isDirty) BrandGreen else BrandBlue)
                            .clickable {
                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                val updated = layoutState.copy(defaultView = if (is3D) "3d" else "2d")
                                layoutState = updated
                                viewModel.saveRoomLayout(roomId, roomName, updated)
                                isDirty = false
                                isEditMode = false
                                selectedItem = null
                            }
                            .padding(horizontal = 10.dp, vertical = 7.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Default.Save, contentDescription = "Save Layout", tint = Color.White, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(if (isDirty) "Save" else "Done", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }
                } else {
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(CardDark)
                            .border(1.dp, CardBorder, RoundedCornerShape(10.dp))
                            .clickable { isEditMode = true }
                            .padding(horizontal = 10.dp, vertical = 7.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Default.Edit, contentDescription = "Edit Layout", tint = BrandCyan, modifier = Modifier.size(15.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Edit Layout", color = TextPrimary, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier
                    .clip(RoundedCornerShape(10.dp))
                    .background(SurfaceDark)
                    .border(1.dp, CardBorder, RoundedCornerShape(10.dp))
                    .padding(3.dp)
            ) {
                ModePill("3D View", Icons.Default.ViewInAr, is3D, Modifier.clickable {
                    is3D = true
                    layoutState = layoutState.copy(defaultView = "3d")
                })
                ModePill("2D Blueprint", Icons.Default.Layers, !is3D, Modifier.clickable {
                    is3D = false
                    layoutState = layoutState.copy(defaultView = "2d")
                })
            }

            Spacer(modifier = Modifier.weight(1f))

            Row(
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .background(SurfaceDark)
                    .border(1.dp, CardBorder, RoundedCornerShape(8.dp))
                    .padding(horizontal = 8.dp, vertical = 5.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text("${String.format(Locale.US, "%.0f", bootstrap.breaker.displayVoltage)} V", color = BrandAmber, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Text("${String.format(Locale.US, "%.2f", bootstrap.breaker.displayPower / 1000.0)} kW", color = BrandCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                val activeCount = roomRelays.count { it.state }
                Text("$activeCount ON", color = if (activeCount > 0) BrandGreen else TextSecondary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
            }
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .padding(horizontal = 8.dp, vertical = 4.dp)
                .clip(RoundedCornerShape(18.dp))
                .border(
                    width = if (isEditMode) 1.5.dp else 1.dp,
                    color = if (isEditMode) BrandCyan.copy(alpha = 0.65f) else CardBorder,
                    shape = RoundedCornerShape(18.dp)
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
                    onToggleRelay = { nodeId, channelId ->
                        if (canControl) {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            viewModel.toggleRelay(nodeId, channelId)
                        }
                    },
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
                            furniture = layoutState.furniture.map { item -> if (item.id == id) item.copy(x = nx, z = nz) else item }
                        )
                    },
                    onResizeFurniture = { id, newW, newD ->
                        isDirty = true
                        layoutState = layoutState.copy(
                            furniture = layoutState.furniture.map { item -> if (item.id == id) item.copy(widthM = newW, depthM = newD) else item }
                        )
                    },
                    onMoveAppliance = { key, nx, nz ->
                        val existing = layoutState.appliances[key] ?: return@RoomBlueprint2DCanvas
                        isDirty = true
                        layoutState = layoutState.copy(appliances = layoutState.appliances + (key to existing.copy(x = nx, z = nz)))
                    },
                    onResizeAppliance = { key, newScale ->
                        val existing = layoutState.appliances[key] ?: return@RoomBlueprint2DCanvas
                        isDirty = true
                        layoutState = layoutState.copy(appliances = layoutState.appliances + (key to existing.copy(scale = newScale)))
                    },
                    onToggleRelay = { nodeId, channelId ->
                        if (canControl) {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            viewModel.toggleRelay(nodeId, channelId)
                        }
                    },
                    modifier = Modifier.fillMaxSize()
                )
            }

            if (isEditMode) {
                Row(
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .padding(10.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(Color(0xE6131C31))
                            .border(1.dp, CardBorder, RoundedCornerShape(10.dp))
                            .clickable { showDimensionsDialog = true }
                            .padding(horizontal = 10.dp, vertical = 7.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.AspectRatio, contentDescription = null, tint = BrandAmber, modifier = Modifier.size(15.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Room Size", color = TextPrimary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(BrandCyan)
                            .clickable { showAddItemDialog = true }
                            .padding(horizontal = 11.dp, vertical = 7.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Add, contentDescription = null, tint = Color(0xFF06101E), modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(3.dp))
                            Text("Add Item", color = Color(0xFF06101E), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }

            actionFeedback?.takeIf { it.isNotBlank() }?.let { msg ->
                Row(
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(10.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(Color(0xE60B2922))
                        .border(1.dp, BrandGreen, RoundedCornerShape(10.dp))
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(Icons.Default.Check, contentDescription = null, tint = BrandGreen, modifier = Modifier.size(14.dp))
                    Spacer(modifier = Modifier.width(5.dp))
                    Text(msg, color = TextPrimary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }

        if (isEditMode && selectedItem != null) {
            RoomStageInspectorCard(
                selectedItem = selectedItem!!,
                layoutState = layoutState,
                relays = roomRelays,
                onUpdateFurniture = { updatedItem ->
                    isDirty = true
                    layoutState = layoutState.copy(
                        furniture = layoutState.furniture.map { if (it.id == updatedItem.id) updatedItem else it }
                    )
                },
                onDeleteFurniture = { id ->
                    isDirty = true
                    layoutState = layoutState.copy(furniture = layoutState.furniture.filterNot { it.id == id })
                    selectedItem = null
                },
                onUpdateAppliance = { key, updatedPlacement ->
                    isDirty = true
                    layoutState = layoutState.copy(appliances = layoutState.appliances + (key to updatedPlacement))
                },
                onClearSelection = { selectedItem = null },
                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
            )
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(SurfaceDark)
                .border(1.dp, CardBorder)
                .padding(horizontal = 12.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                FilterChipPill("All (${roomRelays.size})", categoryFilter == null, BrandBlueLight) { categoryFilter = null }
                val fans = roomRelays.count { RelayCategory.classify(it) == RelayCategory.FAN }
                if (fans > 0) FilterChipPill("Fans ($fans)", categoryFilter == RelayCategory.FAN, BrandCyan) {
                    categoryFilter = if (categoryFilter == RelayCategory.FAN) null else RelayCategory.FAN
                }
                val lights = roomRelays.count { RelayCategory.classify(it) == RelayCategory.LIGHT }
                if (lights > 0) FilterChipPill("Lights ($lights)", categoryFilter == RelayCategory.LIGHT, BrandAmber) {
                    categoryFilter = if (categoryFilter == RelayCategory.LIGHT) null else RelayCategory.LIGHT
                }
                val media = roomRelays.count { RelayCategory.classify(it) == RelayCategory.MEDIA }
                if (media > 0) FilterChipPill("Media ($media)", categoryFilter == RelayCategory.MEDIA, BrandPurple) {
                    categoryFilter = if (categoryFilter == RelayCategory.MEDIA) null else RelayCategory.MEDIA
                }
                val sockets = roomRelays.count { RelayCategory.classify(it) == RelayCategory.SOCKET }
                if (sockets > 0) FilterChipPill("Sockets ($sockets)", categoryFilter == RelayCategory.SOCKET, BrandGreen) {
                    categoryFilter = if (categoryFilter == RelayCategory.SOCKET) null else RelayCategory.SOCKET
                }
                Spacer(modifier = Modifier.width(6.dp))
                if (canControl) {
                    FilterChipPill("All ON", false, BrandGreen) { viewModel.batchRoom(roomName, true) }
                    FilterChipPill("All OFF", false, BrandRed) { viewModel.batchRoom(roomName, false) }
                }
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Scenes:", color = TextSecondary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                layoutState.scenes.forEach { scene ->
                    SceneChip(scene) {
                        if (canControl) {
                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                            viewModel.executeRoomScene(scene)
                        }
                    }
                }
                if (canManage) {
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(CardDark)
                            .border(1.dp, BrandBlueLight.copy(alpha = 0.5f), RoundedCornerShape(10.dp))
                            .clickable { showSaveSceneDialog = true }
                            .padding(horizontal = 9.dp, vertical = 5.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Default.Add, contentDescription = null, tint = BrandBlueLight, modifier = Modifier.size(13.dp))
                        Spacer(modifier = Modifier.width(3.dp))
                        Text("Save Scene", color = BrandBlueLight, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
            }
        }
    }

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
}

@Composable
private fun ModePill(label: String, icon: ImageVector, selected: Boolean, modifier: Modifier = Modifier) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .background(
                if (selected) Brush.horizontalGradient(listOf(BrandBlue, BrandPurple))
                else Brush.horizontalGradient(listOf(Color.Transparent, Color.Transparent))
            )
            .padding(horizontal = 10.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(icon, contentDescription = label, tint = if (selected) Color.White else TextSecondary, modifier = Modifier.size(14.dp))
        Spacer(modifier = Modifier.width(5.dp))
        Text(label, color = if (selected) Color.White else TextSecondary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun SmallIconBtn(icon: ImageVector, desc: String, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .size(28.dp)
            .clip(RoundedCornerShape(7.dp))
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(icon, contentDescription = desc, tint = TextSecondary, modifier = Modifier.size(16.dp))
    }
}

@Composable
private fun FilterChipPill(label: String, selected: Boolean, accent: Color, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(10.dp))
            .background(if (selected) accent.copy(alpha = 0.22f) else CardDark)
            .border(1.dp, if (selected) accent else CardBorder, RoundedCornerShape(10.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 5.dp)
    ) {
        Text(label, color = if (selected) accent else TextSecondary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun SceneChip(scene: RoomSceneModel, onClick: () -> Unit) {
    val accent = when (scene.icon) {
        "moon" -> BrandPurple
        "tv" -> BrandBlueLight
        "door" -> BrandAmber
        else -> BrandCyan
    }
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(10.dp))
            .background(accent.copy(alpha = 0.16f))
            .border(1.dp, accent.copy(alpha = 0.45f), RoundedCornerShape(10.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 5.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            imageVector = when (scene.icon) {
                "moon" -> Icons.Default.NightsStay
                "tv" -> Icons.Default.Tv
                "door" -> Icons.Default.PowerSettingsNew
                else -> Icons.Default.Lightbulb
            },
            contentDescription = null,
            tint = accent,
            modifier = Modifier.size(13.dp)
        )
        Spacer(modifier = Modifier.width(5.dp))
        Text(scene.name, color = TextPrimary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
    }
}
