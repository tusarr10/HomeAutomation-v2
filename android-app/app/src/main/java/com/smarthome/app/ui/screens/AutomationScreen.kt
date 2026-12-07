package com.smarthome.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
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
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smarthome.app.ui.components.GlassCard
import com.smarthome.app.ui.theme.*
import com.smarthome.app.viewmodel.HomeViewModel

@Composable
fun AutomationScreen(
    viewModel: HomeViewModel,
    onNavigateBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val automations by viewModel.automationsState.collectAsState()
    var selectedCategory by remember { mutableStateOf("Rules") }
    var showAddDialog by remember { mutableStateOf(false) }

    var newName by remember { mutableStateOf("") }
    var newTrigger by remember { mutableStateOf("time") }
    var newCondition by remember { mutableStateOf("") }
    var newAction by remember { mutableStateOf("") }

    val haptic = LocalHapticFeedback.current

    LaunchedEffect(Unit) {
        viewModel.refresh()
    }

    val filteredAutomations = remember(automations, selectedCategory) {
        when (selectedCategory) {
            "Rules" -> automations.filter {
                val t = it.resolvedTrigger.lowercase()
                t.contains("time") || t.contains("sensor") || t.contains("threshold") || t.isBlank()
            }
            "Scenes" -> automations.filter {
                val t = it.resolvedTrigger.lowercase()
                t.contains("scene") || t.contains("manual")
            }
            "Schedules" -> automations.filter {
                val t = it.resolvedTrigger.lowercase()
                t.contains("schedule") || t.contains("cron") || t.contains("time")
            }
            else -> automations
        }.ifEmpty { automations }
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(BgDark)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 16.dp)
        ) {
            // 1. Top Header
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = onNavigateBack) {
                        Icon(
                            imageVector = Icons.Default.ArrowBack,
                            contentDescription = "Back",
                            tint = TextPrimary
                        )
                    }
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "Automation (${automations.size})",
                        style = MaterialTheme.typography.headlineMedium,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                }
                IconButton(onClick = { viewModel.refresh() }) {
                    Icon(Icons.Default.Refresh, contentDescription = "Refresh", tint = TextSecondary)
                }
            }

            // 2. Tabs Row: [ Rules | Scenes | Schedules ]
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(42.dp)
                    .clip(RoundedCornerShape(21.dp))
                    .background(SurfaceDark)
                    .padding(4.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                listOf("Rules", "Scenes", "Schedules").forEach { category ->
                    val isSelected = selectedCategory == category
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight()
                            .clip(RoundedCornerShape(17.dp))
                            .background(if (isSelected) BrandBlue else Color.Transparent)
                            .clickable { selectedCategory = category },
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = category,
                            fontSize = 12.sp,
                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                            color = if (isSelected) Color.White else TextMuted
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            // 3. Automations List
            if (filteredAutomations.isEmpty()) {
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
                                imageVector = Icons.Default.AutoAwesome,
                                contentDescription = null,
                                tint = TextMuted,
                                modifier = Modifier.size(38.dp)
                            )
                            Spacer(modifier = Modifier.height(10.dp))
                            Text(
                                text = "No Automations Found",
                                fontSize = 15.sp,
                                fontWeight = FontWeight.Bold,
                                color = TextPrimary
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = "Tap '+ Add Rule' below to create a live automation rule.",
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
                    contentPadding = PaddingValues(bottom = 84.dp)
                ) {
                    items(filteredAutomations, key = { it.id.ifBlank { it.name } }) { rule ->
                        val (ruleIcon, iconTint) = when {
                            rule.name.contains("light", ignoreCase = true) -> Pair(Icons.Default.Lightbulb, BrandAmber)
                            rule.name.contains("off", ignoreCase = true) || rule.name.contains("night", ignoreCase = true) -> Pair(Icons.Default.PowerSettingsNew, BrandRed)
                            rule.name.contains("temp", ignoreCase = true) || rule.name.contains("fan", ignoreCase = true) -> Pair(Icons.Default.Thermostat, BrandGreen)
                            else -> Pair(Icons.Default.AutoAwesome, BrandBlueLight)
                        }

                        GlassCard(
                            modifier = Modifier.fillMaxWidth(),
                            borderColor = if (rule.enabled) CardBorder.copy(alpha = 0.6f) else CardBorder.copy(alpha = 0.25f),
                            backgroundColor = if (rule.enabled) SurfaceDark.copy(alpha = 0.94f) else SurfaceDark.copy(alpha = 0.55f),
                            contentPadding = PaddingValues(14.dp)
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
                                            .background(iconTint.copy(alpha = 0.16f)),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            imageVector = ruleIcon,
                                            contentDescription = null,
                                            tint = iconTint,
                                            modifier = Modifier.size(20.dp)
                                        )
                                    }

                                    Column {
                                        Text(
                                            text = rule.name,
                                            fontSize = 15.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = TextPrimary
                                        )
                                        Spacer(modifier = Modifier.height(2.dp))
                                        Text(
                                            text = rule.triggerDescription.ifBlank { "Trigger: ${rule.resolvedTrigger}" },
                                            fontSize = 12.sp,
                                            color = TextSecondary
                                        )
                                        if (rule.action.isNotBlank()) {
                                            Text(
                                                text = "Action: ${rule.action}",
                                                fontSize = 11.sp,
                                                color = TextMuted
                                            )
                                        }
                                    }
                                }

                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Switch(
                                        checked = rule.enabled,
                                        onCheckedChange = {
                                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                            viewModel.toggleAutomation(rule.id)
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
            }
        }

        // 4. Floating Action Button: [ + Add Rule ]
        Box(
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(end = 20.dp, bottom = 18.dp)
        ) {
            Button(
                onClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    showAddDialog = true
                },
                shape = RoundedCornerShape(24.dp),
                colors = ButtonDefaults.buttonColors(containerColor = BrandBlue),
                contentPadding = PaddingValues(horizontal = 20.dp, vertical = 12.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.Add,
                    contentDescription = "Add Rule",
                    tint = Color.White,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = "Add Rule",
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )
            }
        }
    }

    if (showAddDialog) {
        AlertDialog(
            onDismissRequest = { showAddDialog = false },
            containerColor = CardDark,
            title = { Text("Create Automation Rule", color = TextPrimary, fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = newName,
                        onValueChange = { newName = it },
                        label = { Text("Rule Name") },
                        placeholder = { Text("e.g. Evening Lights") },
                        singleLine = true
                    )
                    OutlinedTextField(
                        value = newTrigger,
                        onValueChange = { newTrigger = it },
                        label = { Text("Trigger Type (time / sensor / scene)") },
                        singleLine = true
                    )
                    OutlinedTextField(
                        value = newCondition,
                        onValueChange = { newCondition = it },
                        label = { Text("Condition") },
                        placeholder = { Text("e.g. time == 18:30") },
                        singleLine = true
                    )
                    OutlinedTextField(
                        value = newAction,
                        onValueChange = { newAction = it },
                        label = { Text("Action") },
                        placeholder = { Text("e.g. Living Room ON") },
                        singleLine = true
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (newName.isNotBlank()) {
                            viewModel.createAutomation(newName.trim(), newTrigger.trim(), newCondition.trim(), newAction.trim())
                            newName = ""
                            newCondition = ""
                            newAction = ""
                            showAddDialog = false
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = BrandBlue)
                ) {
                    Text("Save Rule", color = Color.White)
                }
            },
            dismissButton = {
                TextButton(onClick = { showAddDialog = false }) {
                    Text("Cancel", color = TextSecondary)
                }
            }
        )
    }
}
