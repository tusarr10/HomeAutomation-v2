package com.smarthome.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.RotateRight
import androidx.compose.material.icons.filled.AspectRatio
import androidx.compose.material.icons.filled.Bed
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Tv
import androidx.compose.material.icons.filled.Weekend
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smarthome.app.data.model.AppliancePlacement3D
import com.smarthome.app.data.model.RelayModel
import com.smarthome.app.data.model.RoomDimensions
import com.smarthome.app.data.model.RoomFurnitureItem
import com.smarthome.app.data.model.RoomLayoutState
import com.smarthome.app.data.model.RoomSceneAction
import com.smarthome.app.data.model.RoomSceneModel
import com.smarthome.app.ui.theme.BrandAmber
import com.smarthome.app.ui.theme.BrandBlue
import com.smarthome.app.ui.theme.BrandBlueLight
import com.smarthome.app.ui.theme.BrandCyan
import com.smarthome.app.ui.theme.BrandGreen
import com.smarthome.app.ui.theme.BrandRed
import com.smarthome.app.ui.theme.CardBorder
import com.smarthome.app.ui.theme.CardDark
import com.smarthome.app.ui.theme.SurfaceDark
import com.smarthome.app.ui.theme.TextPrimary
import com.smarthome.app.ui.theme.TextSecondary
import java.util.Locale

data class FurniturePreset(
    val type: String,
    val label: String,
    val widthM: Float,
    val depthM: Float,
    val heightM: Float,
    val y: Float = 0f
)

val ROOM_FURNITURE_PRESETS = listOf(
    FurniturePreset("bed", "Bed", 1.75f, 2.0f, 0.58f),
    FurniturePreset("sofa", "Sofa", 2.1f, 0.90f, 0.82f),
    FurniturePreset("wardrobe", "Wardrobe", 0.65f, 1.55f, 2.05f),
    FurniturePreset("tv_console", "TV & Console", 0.45f, 1.5f, 0.55f),
    FurniturePreset("table", "Coffee Table", 1.15f, 0.65f, 0.42f),
    FurniturePreset("desk", "Study Desk", 1.35f, 0.65f, 0.75f),
    FurniturePreset("ac_unit", "Split AC", 1.05f, 0.28f, 0.34f, y = 2.05f),
    FurniturePreset("plant", "Corner Plant", 0.45f, 0.45f, 0.98f),
    FurniturePreset("custom_box", "Custom Block", 0.90f, 0.90f, 0.90f)
)

@Composable
fun RoomStageInspectorCard(
    selectedItem: StageSelection,
    layoutState: RoomLayoutState,
    relays: List<RelayModel>,
    onUpdateFurniture: (RoomFurnitureItem) -> Unit,
    onDeleteFurniture: (String) -> Unit,
    onUpdateAppliance: (String, AppliancePlacement3D) -> Unit,
    onClearSelection: () -> Unit,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(CardDark)
            .border(1.dp, BrandCyan.copy(alpha = 0.55f), RoundedCornerShape(14.dp))
            .padding(horizontal = 12.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        when (selectedItem) {
            is StageSelection.Furniture -> {
                val item = layoutState.furniture.find { it.id == selectedItem.id } ?: return
                Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = "${item.label} • ${fmt1m(item.widthM)}×${fmt1m(item.depthM)}×${fmt1m(item.heightM)}m",
                        color = BrandCyan,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.weight(1f)
                    )
                    TextButton(
                        onClick = { onUpdateFurniture(item.copy(rotationDeg = (item.rotationDeg + 45f) % 360f)) },
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp)
                    ) {
                        Icon(Icons.AutoMirrored.Filled.RotateRight, contentDescription = null, tint = BrandAmber, modifier = Modifier.size(15.dp))
                        Spacer(modifier = Modifier.width(3.dp))
                        Text("45°", color = BrandAmber, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                    IconButton(onClick = { onDeleteFurniture(item.id) }, modifier = Modifier.size(28.dp)) {
                        Icon(Icons.Default.Delete, contentDescription = "Delete", tint = BrandRed, modifier = Modifier.size(16.dp))
                    }
                    IconButton(onClick = onClearSelection, modifier = Modifier.size(28.dp)) {
                        Icon(Icons.Default.Check, contentDescription = "Done", tint = BrandGreen, modifier = Modifier.size(16.dp))
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    MetricSlider("Pos X ${fmt1m(item.x)}m", item.x, 0.2f..(layoutState.dimensions.width - 0.2f).coerceAtLeast(0.4f), Modifier.weight(1f)) {
                        onUpdateFurniture(item.copy(x = it))
                    }
                    MetricSlider("Pos Z ${fmt1m(item.z)}m", item.z, 0.2f..(layoutState.dimensions.depth - 0.2f).coerceAtLeast(0.4f), Modifier.weight(1f)) {
                        onUpdateFurniture(item.copy(z = it))
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    MetricSlider("W ${fmt1m(item.widthM)}m", item.widthM, 0.3f..layoutState.dimensions.width, Modifier.weight(1f)) {
                        onUpdateFurniture(item.copy(widthM = it))
                    }
                    MetricSlider("D ${fmt1m(item.depthM)}m", item.depthM, 0.3f..layoutState.dimensions.depth, Modifier.weight(1f)) {
                        onUpdateFurniture(item.copy(depthM = it))
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    MetricSlider("H ${fmt1m(item.heightM)}m", item.heightM, 0.15f..layoutState.dimensions.height, Modifier.weight(1f)) {
                        onUpdateFurniture(item.copy(heightM = it))
                    }
                    MetricSlider(
                        "Elev Y ${fmt1m(item.y)}m",
                        item.y,
                        0.0f..(layoutState.dimensions.height - 0.2f).coerceAtLeast(0.5f),
                        Modifier.weight(1f)
                    ) { onUpdateFurniture(item.copy(y = it)) }
                }
            }
            is StageSelection.Appliance -> {
                val app = layoutState.appliances[selectedItem.key] ?: return
                val relayName = relays.find {
                    it.resolvedNodeId == app.nodeId && it.resolvedChannelId == app.channelId
                }?.name ?: "Channel ${app.channelId}"

                Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = "$relayName • Scale ${String.format(Locale.US, "%.1fx", app.scale)} • Elev ${fmt1m(app.y)}m",
                        color = BrandCyan,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.weight(1f)
                    )
                    IconButton(onClick = onClearSelection, modifier = Modifier.size(28.dp)) {
                        Icon(Icons.Default.Check, contentDescription = "Done", tint = BrandGreen, modifier = Modifier.size(16.dp))
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    MetricSlider("Pos X ${fmt1m(app.x)}m", app.x, 0.2f..(layoutState.dimensions.width - 0.2f).coerceAtLeast(0.4f), Modifier.weight(1f)) {
                        onUpdateAppliance(selectedItem.key, app.copy(x = it))
                    }
                    MetricSlider("Pos Z ${fmt1m(app.z)}m", app.z, 0.2f..(layoutState.dimensions.depth - 0.2f).coerceAtLeast(0.4f), Modifier.weight(1f)) {
                        onUpdateAppliance(selectedItem.key, app.copy(z = it))
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    MetricSlider("Size ${String.format(Locale.US, "%.1fx", app.scale)}", app.scale, 0.6f..2.0f, Modifier.weight(1f)) {
                        onUpdateAppliance(selectedItem.key, app.copy(scale = it))
                    }
                    MetricSlider("Elev Y ${fmt1m(app.y)}m", app.y, 0.0f..layoutState.dimensions.height, Modifier.weight(1f)) {
                        onUpdateAppliance(selectedItem.key, app.copy(y = it))
                    }
                }
            }
        }
    }
}

@Composable
private fun MetricSlider(
    label: String,
    value: Float,
    range: ClosedFloatingPointRange<Float>,
    modifier: Modifier = Modifier,
    onValueChange: (Float) -> Unit
) {
    Column(modifier = modifier) {
        Text(label, color = TextSecondary, fontSize = 10.sp, fontWeight = FontWeight.Medium)
        Slider(
            value = value.coerceIn(range.start, range.endInclusive),
            onValueChange = onValueChange,
            valueRange = range,
            colors = SliderDefaults.colors(
                thumbColor = BrandCyan,
                activeTrackColor = BrandBlueLight,
                inactiveTrackColor = CardBorder
            ),
            modifier = Modifier.height(24.dp)
        )
    }
}

@Composable
fun AddFurnitureItemDialog(
    dimensions: RoomDimensions,
    onDismiss: () -> Unit,
    onAddItem: (RoomFurnitureItem) -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = CardDark,
        titleContentColor = TextPrimary,
        title = { Text("Add 3D / 2D Room Item", fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    "Added items can be dragged anywhere and resized via their corner knob or sliders.",
                    color = TextSecondary,
                    fontSize = 12.sp
                )
                Spacer(modifier = Modifier.height(4.dp))
                ROOM_FURNITURE_PRESETS.chunked(3).forEach { rowPresets ->
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        rowPresets.forEach { preset ->
                            Column(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(SurfaceDark)
                                    .border(1.dp, CardBorder, RoundedCornerShape(10.dp))
                                    .clickable {
                                        val newId = "f_${preset.type}_${System.currentTimeMillis() % 10000}"
                                        val newItem = RoomFurnitureItem(
                                            id = newId,
                                            type = preset.type,
                                            label = preset.label,
                                            x = (dimensions.width * 0.5f).coerceIn(0.4f, dimensions.width - 0.4f),
                                            y = preset.y.coerceIn(0f, (dimensions.height - 0.3f).coerceAtLeast(0.1f)),
                                            z = (dimensions.depth * 0.5f).coerceIn(0.4f, dimensions.depth - 0.4f),
                                            widthM = preset.widthM.coerceAtMost(dimensions.width),
                                            depthM = preset.depthM.coerceAtMost(dimensions.depth),
                                            heightM = preset.heightM.coerceAtMost(dimensions.height)
                                        )
                                        onAddItem(newItem)
                                    }
                                    .padding(vertical = 10.dp, horizontal = 6.dp),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Icon(
                                    imageVector = when (preset.type) {
                                        "bed" -> Icons.Default.Bed
                                        "sofa" -> Icons.Default.Weekend
                                        "tv_console" -> Icons.Default.Tv
                                        else -> Icons.Default.AspectRatio
                                    },
                                    contentDescription = preset.label,
                                    tint = BrandCyan,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(preset.label, color = TextPrimary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) { Text("Close", color = TextSecondary) }
        }
    )
}

@Composable
fun EditRoomDimensionsDialog(
    initialDimensions: RoomDimensions,
    onDismiss: () -> Unit,
    onApply: (RoomDimensions) -> Unit
) {
    var widthText by remember { mutableStateOf(fmt1m(initialDimensions.width)) }
    var depthText by remember { mutableStateOf(fmt1m(initialDimensions.depth)) }
    var heightText by remember { mutableStateOf(fmt1m(initialDimensions.height)) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = CardDark,
        titleContentColor = TextPrimary,
        title = { Text("Room Dimensions (Meters)", fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                MetricTextField("Width (X meters)", widthText) { widthText = it }
                MetricTextField("Depth (Z meters)", depthText) { depthText = it }
                MetricTextField("Ceiling Height (Y meters)", heightText) { heightText = it }
            }
        },
        confirmButton = {
            Button(
                colors = ButtonDefaults.buttonColors(containerColor = BrandBlue),
                onClick = {
                    val w = (widthText.toFloatOrNull() ?: initialDimensions.width).coerceIn(2.0f, 15.0f)
                    val d = (depthText.toFloatOrNull() ?: initialDimensions.depth).coerceIn(2.0f, 15.0f)
                    val h = (heightText.toFloatOrNull() ?: initialDimensions.height).coerceIn(2.0f, 6.0f)
                    onApply(RoomDimensions(w, d, h))
                }
            ) {
                Text("Apply", color = Color.White)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel", color = TextSecondary) }
        }
    )
}

@Composable
fun SaveRoomSceneDialog(
    roomRelays: List<RelayModel>,
    existingCount: Int,
    onDismiss: () -> Unit,
    onSaveScene: (RoomSceneModel) -> Unit
) {
    var sceneName by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = CardDark,
        titleContentColor = TextPrimary,
        title = { Text("Save Current Room State as Scene", fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    "Captures all ${roomRelays.size} switches' current ON/OFF states for one-tap activation.",
                    color = TextSecondary,
                    fontSize = 12.sp
                )
                MetricTextField("Scene Name (e.g. Evening Relax)", sceneName) { sceneName = it }
            }
        },
        confirmButton = {
            Button(
                colors = ButtonDefaults.buttonColors(containerColor = BrandGreen),
                onClick = {
                    val clean = sceneName.trim().ifBlank { "Custom Scene ${existingCount + 1}" }
                    onSaveScene(
                        RoomSceneModel(
                            id = "scene_${System.currentTimeMillis()}",
                            name = clean,
                            icon = "sparkles",
                            builtin = false,
                            actions = roomRelays.map {
                                RoomSceneAction(
                                    nodeId = it.resolvedNodeId,
                                    channelId = it.resolvedChannelId,
                                    state = it.state,
                                    delaySec = 0
                                )
                            }
                        )
                    )
                }
            ) {
                Text("Save Scene", color = Color.White)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel", color = TextSecondary) }
        }
    )
}

@Composable
private fun MetricTextField(label: String, value: String, onValueChange: (String) -> Unit) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        label = { Text(label, color = TextSecondary, fontSize = 12.sp) },
        singleLine = true,
        colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = BrandCyan,
            unfocusedBorderColor = CardBorder,
            focusedTextColor = TextPrimary,
            unfocusedTextColor = TextPrimary
        ),
        modifier = Modifier.fillMaxWidth()
    )
}

fun fmt1m(v: Float): String = String.format(Locale.US, "%.1f", v)
