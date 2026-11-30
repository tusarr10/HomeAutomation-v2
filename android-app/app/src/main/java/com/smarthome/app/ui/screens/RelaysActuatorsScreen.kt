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

    // Get unique device nodes
    val deviceNames = remember(allRelays, bootstrap.nodes) {
        val fromNodes = bootstrap.nodes.map { it.name.ifBlank { it.nodeId } }
        val fromRelays = allRelays.map { it.nodeName ?: it.nodeId }
        val merged = (fromNodes + fromRelays).distinct().filter { it.isNotBlank() }
        if (merged.isEmpty()) listOf("All Devices") else merged
    }

    var selectedDevice by remember(deviceNames) { mutableStateOf(deviceNames.firstOrNull() ?: "All Devices") }

    // Filter relays based on tab
    val displayedRelays = remember(allRelays, selectedTab, selectedDevice) {
        when (selectedTab) {
            "By Device" -> {
                if (selectedDevice == "All Devices") allRelays
                else allRelays.filter { (it.nodeName ?: it.nodeId).equals(selectedDevice, ignoreCase = true) }
            }
            "By Room" -> allRelays.sortedBy { it.room }
            "By Type" -> allRelays.sortedBy { it.deviceType }
            else -> allRelays
        }
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BgDark)
            .padding(horizontal = 16.dp)
    ) {
        // 1. Top Header with back arrow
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

        Spacer(modifier = Modifier.height(14.dp))

        // 3. Device Selector Row (when By Device is active)
        if (selectedTab == "By Device" && deviceNames.size > 1) {
            LazyRow(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(deviceNames) { dev ->
                    val isSel = dev == selectedDevice
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(12.dp))
                            .background(if (isSel) BrandBlue else SurfaceDark)
                            .clickable { selectedDevice = dev }
                            .padding(horizontal = 12.dp, vertical = 8.dp)
                    ) {
                        Text(
                            text = dev,
                            fontSize = 12.sp,
                            color = if (isSel) Color.White else TextSecondary,
                            fontWeight = if (isSel) FontWeight.Bold else FontWeight.Medium
                        )
                    }
                }
            }
            Spacer(modifier = Modifier.height(14.dp))
        }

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
                text = "${displayedRelays.count { it.state }} Active",
                fontSize = 12.sp,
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
                GlassCard(
                    modifier = Modifier.fillMaxWidth(),
                    contentPadding = PaddingValues(24.dp)
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(
                            imageVector = Icons.Default.ToggleOff,
                            contentDescription = null,
                            tint = TextMuted,
                            modifier = Modifier.size(38.dp)
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Text(
                            text = "No Relays Found",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "Ensure ESP nodes are registered and channels are synchronized.",
                            fontSize = 12.sp,
                            color = TextSecondary
                        )
                    }
                }
            }
        } else {
            LazyColumn(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(10.dp),
                contentPadding = PaddingValues(bottom = 16.dp)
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
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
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
                                    Text(
                                        text = "GPIO ${relay.gpioPin} • ${relay.room} • ${relay.nodeName ?: relay.nodeId}",
                                        fontSize = 12.sp,
                                        color = TextMuted
                                    )
                                }
                            }

                            Switch(
                                checked = relay.state,
                                onCheckedChange = {
                                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                    viewModel.toggleRelay(relay.nodeId, relay.channelId)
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
                .padding(vertical = 14.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Button(
                onClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    viewModel.setAllRelaysState(true)
                },
                modifier = Modifier
                    .weight(1f)
                    .height(48.dp),
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(containerColor = BrandGreen.copy(alpha = 0.2f))
            ) {
                Icon(
                    imageVector = Icons.Default.PlayArrow,
                    contentDescription = null,
                    tint = BrandGreen,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text("Test All ON", color = BrandGreen, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            }

            Button(
                onClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    viewModel.setAllRelaysState(false)
                },
                modifier = Modifier
                    .weight(1f)
                    .height(48.dp),
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(containerColor = BrandRed.copy(alpha = 0.2f))
            ) {
                Icon(
                    imageVector = Icons.Default.Stop,
                    contentDescription = null,
                    tint = BrandRed,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text("Test All OFF", color = BrandRed, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            }
        }
    }
}
