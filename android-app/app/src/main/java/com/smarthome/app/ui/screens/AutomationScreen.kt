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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Lightbulb
import androidx.compose.material.icons.filled.NightsStay
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.PowerSettingsNew
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Thermostat
import androidx.compose.material.icons.filled.Timer
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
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
import com.smarthome.app.data.model.AutomationModel
import com.smarthome.app.data.model.CreateScheduledTaskRequest
import com.smarthome.app.data.model.RelayModel
import com.smarthome.app.data.model.ScheduledTaskModel
import com.smarthome.app.ui.components.GlassCard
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

@Composable
fun AutomationScreen(
    viewModel: HomeViewModel,
    onNavigateBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val automations by viewModel.automationsState.collectAsState()
    val tasksResponse by viewModel.tasksState.collectAsState()
    val bootstrap by viewModel.bootstrapState.collectAsState()
    val actionFeedback by viewModel.nodeActionResult.collectAsState()
    val currentUser by viewModel.currentUser.collectAsState()

    val canManage = currentUser?.canManage == true
    val canControl = currentUser?.canControl ?: false

    var selectedCategory by remember(canManage) { mutableStateOf(if (canManage) "Rules" else "Scenes") }
    var showAddRuleDialog by remember { mutableStateOf(false) }
    var showScheduleDialog by remember { mutableStateOf(false) }

    // Rule builder fields
    var newName by remember { mutableStateOf("") }
    var newTrigger by remember { mutableStateOf("time") }
    var newCondition by remember { mutableStateOf("") }
    var newAction by remember { mutableStateOf("") }

    // 1-second UI countdown clock synchronized with server epoch when refreshed
    var nowEpochSec by remember { mutableLongStateOf(System.currentTimeMillis() / 1000L) }
    LaunchedEffect(tasksResponse.nowEpoch) {
        if (tasksResponse.nowEpoch > 0L) {
            nowEpochSec = tasksResponse.nowEpoch
        }
    }
    LaunchedEffect(Unit) {
        viewModel.refresh()
        while (true) {
            delay(1000L)
            nowEpochSec++
        }
    }

    LaunchedEffect(actionFeedback) {
        if (!actionFeedback.isNullOrBlank()) {
            delay(2500L)
            viewModel.clearNodeActionResult()
        }
    }

    val haptic = LocalHapticFeedback.current
    val activeTaskCount = tasksResponse.pendingCount + tasksResponse.retryingCount

    val filteredAutomations = remember(automations, selectedCategory) {
        when (selectedCategory) {
            "Rules" -> automations.filter {
                val t = it.resolvedTrigger.lowercase()
                !t.contains("scene") && !t.contains("manual")
            }
            "Scenes" -> automations.filter {
                val t = it.resolvedTrigger.lowercase()
                t.contains("scene") || t.contains("manual")
            }
            else -> automations
        }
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
            // 1. Header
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
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "Back",
                            tint = TextPrimary
                        )
                    }
                    Spacer(modifier = Modifier.width(6.dp))
                    Column {
                        Text(
                            text = if (canManage) "Automation & Tasks" else "Scenes",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary
                        )
                        Text(
                            text = if (canManage) "${automations.size} rules/scenes • $activeTaskCount active timer(s)" else "One-tap household & room scenes",
                            fontSize = 11.sp,
                            color = TextSecondary
                        )
                    }
                }
                IconButton(onClick = { viewModel.refresh(); if (canManage) viewModel.refreshTasks() }) {
                    Icon(Icons.Default.Refresh, contentDescription = "Refresh", tint = TextSecondary)
                }
            }

            // 2. Segmented Tabs: [ Rules | Scenes | Tasks ] (only for managers)
            if (canManage) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(42.dp)
                    .clip(RoundedCornerShape(21.dp))
                    .background(SurfaceDark)
                    .padding(4.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                val tabs = listOf("Rules", "Scenes", "Tasks")
                tabs.forEach { category ->
                    val isSelected = selectedCategory == category
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight()
                            .clip(RoundedCornerShape(17.dp))
                            .background(if (isSelected) BrandBlue else Color.Transparent)
                            .clickable {
                                selectedCategory = category
                                if (category == "Tasks") viewModel.refreshTasks()
                            },
                        contentAlignment = Alignment.Center
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Text(
                                text = category,
                                fontSize = 12.sp,
                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                color = if (isSelected) Color.White else TextMuted
                            )
                            if (category == "Tasks" && activeTaskCount > 0) {
                                Box(
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .background(if (isSelected) Color.White else BrandAmber)
                                        .padding(horizontal = 6.dp, vertical = 1.dp)
                                ) {
                                    Text(
                                        text = activeTaskCount.toString(),
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (isSelected) BrandBlue else BgDark
                                    )
                                }
                            }
                        }
                    }
                }
            }
            }

            Spacer(modifier = Modifier.height(12.dp))

            // 3. Content per active tab
            if (selectedCategory == "Tasks") {
                PendingTasksTabContent(
                    tasks = tasksResponse.tasks,
                    relays = bootstrap.relays,
                    pendingCount = tasksResponse.pendingCount,
                    retryingCount = tasksResponse.retryingCount,
                    failedCount = tasksResponse.failedCount,
                    completedCount = tasksResponse.completedCount,
                    nowEpochSec = nowEpochSec,
                    onRunNow = { viewModel.runTaskNow(it) },
                    onCancel = { viewModel.cancelScheduledTask(it) },
                    onClearHistory = { viewModel.clearCompletedTasks() }
                )
            } else {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    contentPadding = PaddingValues(bottom = 86.dp)
                ) {
                    if (selectedCategory == "Scenes" && canControl) {
                        item {
                            WholeHomeScenesRow(
                                onTriggerHomePreset = { preset ->
                                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                    viewModel.triggerQuickScene(preset)
                                }
                            )
                        }
                    }

                    if (filteredAutomations.isEmpty()) {
                        item {
                            GlassCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(24.dp)) {
                                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                                    Icon(Icons.Default.AutoAwesome, contentDescription = null, tint = TextMuted, modifier = Modifier.size(38.dp))
                                    Spacer(modifier = Modifier.height(10.dp))
                                    Text(
                                        text = if (selectedCategory == "Scenes") "No Custom Scenes Yet" else "No Trigger Rules Found",
                                        fontSize = 15.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = TextPrimary
                                    )
                                    Spacer(modifier = Modifier.height(4.dp))
                                    Text(
                                        text = if (canManage) {
                                            "Tap '+ Add' below to create a live ${selectedCategory.lowercase().removeSuffix("s")}."
                                        } else {
                                            "No playable custom scenes configured yet."
                                        },
                                        fontSize = 12.sp,
                                        color = TextSecondary
                                    )
                                }
                            }
                        }
                    } else {
                        items(filteredAutomations, key = { it.id.ifBlank { it.name } }) { rule ->
                            AutomationRuleCard(
                                rule = rule,
                                isScene = selectedCategory == "Scenes" || rule.resolvedTrigger.contains("scene", true) || rule.resolvedTrigger.contains("manual", true),
                                canManage = canManage,
                                canControl = canControl,
                                onToggle = {
                                    if (canManage) {
                                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                        viewModel.toggleAutomation(rule.id)
                                    }
                                },
                                onRun = {
                                    if (canControl) {
                                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                        viewModel.triggerAutomation(rule.id)
                                    }
                                },
                                onDelete = { if (canManage) viewModel.deleteAutomation(rule.id) }
                            )
                        }
                    }
                }
            }
        }

        // Transient Action Feedback Toast
        actionFeedback?.takeIf { it.isNotBlank() }?.let { msg ->
            Row(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .padding(top = 56.dp, start = 20.dp, end = 20.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(Color(0xEE0B2922))
                    .border(1.dp, BrandGreen, RoundedCornerShape(10.dp))
                    .padding(horizontal = 12.dp, vertical = 7.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(Icons.Default.Check, contentDescription = null, tint = BrandGreen, modifier = Modifier.size(15.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text(msg, color = TextPrimary, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
            }
        }

        // 4. Contextual Floating Action Button (Managers & Admins only)
        if (canManage) {
        Box(
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(end = 20.dp, bottom = 18.dp)
        ) {
            Button(
                onClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    if (selectedCategory == "Tasks") {
                        showScheduleDialog = true
                    } else {
                        newTrigger = if (selectedCategory == "Scenes") "scene" else "time"
                        showAddRuleDialog = true
                    }
                },
                shape = RoundedCornerShape(24.dp),
                colors = ButtonDefaults.buttonColors(containerColor = BrandBlue),
                contentPadding = PaddingValues(horizontal = 18.dp, vertical = 12.dp)
            ) {
                Icon(
                    imageVector = if (selectedCategory == "Tasks") Icons.Default.Timer else Icons.Default.Add,
                    contentDescription = null,
                    tint = Color.White,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = when (selectedCategory) {
                        "Tasks" -> "Schedule Timer"
                        "Scenes" -> "Add Scene"
                        else -> "Add Rule"
                    },
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )
            }
        }
        }
    }

    // Add Automation Rule / Scene Dialog
    if (showAddRuleDialog) {
        val triggerChoices = listOf("time", "timer", "scene", "relay_on", "relay_off", "motion", "voltage")
        AlertDialog(
            onDismissRequest = { showAddRuleDialog = false },
            containerColor = CardDark,
            title = {
                Text(
                    text = if (selectedCategory == "Scenes") "Create Multi-Room Scene" else "Create Automation Rule",
                    color = TextPrimary,
                    fontWeight = FontWeight.Bold
                )
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = newName,
                        onValueChange = { newName = it },
                        label = { Text("Name") },
                        placeholder = { Text("e.g. Evening Lights") },
                        singleLine = true,
                        colors = darkFieldColors(),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Text("Trigger Type:", color = TextSecondary, fontSize = 11.sp)
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        triggerChoices.forEach { t ->
                            val sel = newTrigger == t
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(if (sel) BrandBlue else SurfaceDark)
                                    .border(1.dp, if (sel) BrandCyan else CardBorder, RoundedCornerShape(8.dp))
                                    .clickable { newTrigger = t }
                                    .padding(horizontal = 9.dp, vertical = 5.dp)
                            ) {
                                Text(t, color = if (sel) Color.White else TextSecondary, fontSize = 11.sp)
                            }
                        }
                    }
                    OutlinedTextField(
                        value = newCondition,
                        onValueChange = { newCondition = it },
                        label = { Text("Condition (optional)") },
                        placeholder = { Text("e.g. time == 18:30 or voltage > 265") },
                        singleLine = true,
                        colors = darkFieldColors(),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = newAction,
                        onValueChange = { newAction = it },
                        label = { Text("Action") },
                        placeholder = { Text("e.g. Living Room ON") },
                        singleLine = true,
                        colors = darkFieldColors(),
                        modifier = Modifier.fillMaxWidth()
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
                            showAddRuleDialog = false
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = BrandBlue)
                ) {
                    Text("Save", color = Color.White)
                }
            },
            dismissButton = {
                TextButton(onClick = { showAddRuleDialog = false }) {
                    Text("Cancel", color = TextSecondary)
                }
            }
        )
    }

    // Quick Timer Scheduler Dialog (POST /api/v1/tasks)
    if (showScheduleDialog) {
        QuickTimerSchedulerDialog(
            relays = bootstrap.relays,
            onDismiss = { showScheduleDialog = false },
            onSubmit = { req ->
                viewModel.createScheduledTask(req)
                showScheduleDialog = false
            }
        )
    }
}

@Composable
private fun WholeHomeScenesRow(onTriggerHomePreset: (String) -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        HomePresetChip("Home (Living ON)", Icons.Default.Home, BrandGreen) { onTriggerHomePreset("home") }
        HomePresetChip("All ON", Icons.Default.Lightbulb, BrandAmber) { onTriggerHomePreset("all on") }
        HomePresetChip("Goodnight (All OFF)", Icons.Default.NightsStay, BrandPurple) { onTriggerHomePreset("all off") }
        HomePresetChip("Away Mode", Icons.Default.PowerSettingsNew, BrandRed) { onTriggerHomePreset("away") }
    }
}

@Composable
private fun HomePresetChip(
    label: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    accent: Color,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(10.dp))
            .background(accent.copy(alpha = 0.16f))
            .border(1.dp, accent.copy(alpha = 0.45f), RoundedCornerShape(10.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(5.dp)
    ) {
        Icon(icon, contentDescription = null, tint = accent, modifier = Modifier.size(14.dp))
        Text(label, color = TextPrimary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun AutomationRuleCard(
    rule: AutomationModel,
    isScene: Boolean,
    canManage: Boolean = true,
    canControl: Boolean = true,
    onToggle: () -> Unit,
    onRun: () -> Unit,
    onDelete: () -> Unit
) {
    val (ruleIcon, iconTint) = when {
        isScene -> Pair(Icons.Default.PlayArrow, BrandPurple)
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
                    Icon(ruleIcon, contentDescription = null, tint = iconTint, modifier = Modifier.size(20.dp))
                }

                Column {
                    Text(rule.name, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = rule.triggerDescription.ifBlank { "Trigger: ${rule.resolvedTrigger}" },
                        fontSize = 11.sp,
                        color = TextSecondary,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                    if (rule.action.isNotBlank()) {
                        Text(
                            text = "Action: ${rule.action}",
                            fontSize = 10.sp,
                            color = TextMuted,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }

            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                if (isScene) {
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(if (canControl) BrandBlue.copy(alpha = 0.22f) else SurfaceDark)
                            .border(1.dp, if (canControl) BrandBlueLight.copy(alpha = 0.5f) else CardBorder, RoundedCornerShape(8.dp))
                            .let { if (canControl) it.clickable(onClick = onRun) else it }
                            .padding(horizontal = 9.dp, vertical = 5.dp)
                    ) {
                        Text(
                            text = if (canControl) "Run" else "View",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (canControl) BrandBlueLight else TextMuted
                        )
                    }
                }
                if (canManage) {
                    Switch(
                        checked = rule.enabled,
                        onCheckedChange = { onToggle() },
                        colors = SwitchDefaults.colors(
                            checkedThumbColor = BgDark,
                            checkedTrackColor = BrandGreen,
                            uncheckedThumbColor = SwitchOffThumb,
                            uncheckedTrackColor = SwitchOffBg
                        )
                    )
                    IconButton(onClick = onDelete, modifier = Modifier.size(28.dp)) {
                        Icon(Icons.Default.Delete, contentDescription = "Delete", tint = TextMuted, modifier = Modifier.size(16.dp))
                    }
                }
            }
        }
    }
}

@Composable
private fun PendingTasksTabContent(
    tasks: List<ScheduledTaskModel>,
    relays: List<RelayModel>,
    pendingCount: Int,
    retryingCount: Int,
    failedCount: Int,
    completedCount: Int,
    nowEpochSec: Long,
    onRunNow: (Long) -> Unit,
    onCancel: (Long) -> Unit,
    onClearHistory: () -> Unit
) {
    Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        // Queue summary header
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(SurfaceDark)
                .border(1.dp, CardBorder, RoundedCornerShape(12.dp))
                .padding(horizontal = 12.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("${pendingCount + retryingCount} Active", color = BrandCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Text("$completedCount Done", color = BrandGreen, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                if (failedCount > 0) {
                    Text("$failedCount Failed", color = BrandRed, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
            }
            if (completedCount + failedCount > 0) {
                Text(
                    text = "Clear History",
                    color = BrandAmber,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.clickable(onClick = onClearHistory)
                )
            }
        }

        if (tasks.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                GlassCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(24.dp)) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                        Icon(Icons.Default.Schedule, contentDescription = null, tint = TextMuted, modifier = Modifier.size(40.dp))
                        Spacer(modifier = Modifier.height(10.dp))
                        Text("No Scheduled Tasks", fontSize = 15.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "Tap '+ Schedule Timer' below to turn any light, fan, or switch ON/OFF after a countdown or clock time.",
                            fontSize = 12.sp,
                            color = TextSecondary
                        )
                    }
                }
            }
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                verticalArrangement = Arrangement.spacedBy(10.dp),
                contentPadding = PaddingValues(bottom = 86.dp)
            ) {
                items(tasks, key = { it.id }) { task ->
                    val relayMatch = relays.find { it.resolvedNodeId == task.nodeId && it.resolvedChannelId == task.channelId }
                    val targetLabel = relayMatch?.let { "${it.name} (${it.room})" } ?: "${task.nodeId} • CH${task.channelId}"
                    val statusUpper = task.status.uppercase()
                    val statusColor = when (statusUpper) {
                        "PENDING" -> BrandBlueLight
                        "RETRYING" -> BrandAmber
                        "COMPLETED" -> BrandGreen
                        "FAILED" -> BrandRed
                        else -> TextSecondary
                    }
                    val remainingSec = (task.executeAt - nowEpochSec).coerceAtLeast(0L)
                    val verb = if (task.targetState) "ON" else "OFF"

                    GlassCard(
                        modifier = Modifier.fillMaxWidth(),
                        borderColor = statusColor.copy(alpha = 0.45f),
                        backgroundColor = SurfaceDark.copy(alpha = 0.92f),
                        contentPadding = PaddingValues(13.dp)
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(6.dp))
                                            .background(statusColor.copy(alpha = 0.2f))
                                            .padding(horizontal = 7.dp, vertical = 2.dp)
                                    ) {
                                        Text(statusUpper, color = statusColor, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                                    }
                                    Text(
                                        text = task.title.ifBlank { "Turn $verb $targetLabel" },
                                        color = TextPrimary,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                Text(
                                    text = if (task.targetState) "→ ON" else "→ OFF",
                                    color = if (task.targetState) BrandGreen else BrandAmber,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }

                            Text(
                                text = "$targetLabel • Source: ${task.sourceType}",
                                color = TextSecondary,
                                fontSize = 11.sp
                            )

                            if (statusUpper == "PENDING" || statusUpper == "RETRYING") {
                                val countdownText = formatCountdown(remainingSec)
                                Text(
                                    text = if (statusUpper == "RETRYING") {
                                        "Retrying (${task.attempt}/${task.maxAttempts}) in $countdownText"
                                    } else {
                                        "$verb in $countdownText"
                                    },
                                    color = BrandCyan,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }

                            if (task.lastError.isNotBlank()) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Icon(Icons.Default.Warning, contentDescription = null, tint = BrandRed, modifier = Modifier.size(13.dp))
                                    Text(
                                        text = if (statusUpper == "FAILED" && task.notifyOnFail) {
                                            "${task.lastError} • Alert Sent"
                                        } else task.lastError,
                                        color = BrandRed,
                                        fontSize = 11.sp
                                    )
                                }
                            }

                            if (statusUpper == "PENDING" || statusUpper == "RETRYING") {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.End,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(8.dp))
                                            .background(BrandGreen.copy(alpha = 0.18f))
                                            .clickable { onRunNow(task.id) }
                                            .padding(horizontal = 10.dp, vertical = 5.dp)
                                    ) {
                                        Text("Run Now", color = BrandGreen, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                    }
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(8.dp))
                                            .background(BrandRed.copy(alpha = 0.18f))
                                            .clickable { onCancel(task.id) }
                                            .padding(horizontal = 10.dp, vertical = 5.dp)
                                    ) {
                                        Text("Cancel", color = BrandRed, fontSize = 11.sp, fontWeight = FontWeight.Bold)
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
private fun QuickTimerSchedulerDialog(
    relays: List<RelayModel>,
    onDismiss: () -> Unit,
    onSubmit: (CreateScheduledTaskRequest) -> Unit
) {
    var selectedRelay by remember { mutableStateOf(relays.firstOrNull()) }
    var targetState by remember { mutableStateOf(false) }
    var delayMinutesText by remember { mutableStateOf("44") }
    var delayHoursText by remember { mutableStateOf("0") }
    var clockTimeText by remember { mutableStateOf("") }
    var customTitle by remember { mutableStateOf("") }

    val quickDurations = listOf(
        "1m" to (0 to 1),
        "15m" to (0 to 15),
        "30m" to (0 to 30),
        "44m" to (0 to 44),
        "1h" to (1 to 0),
        "1h 44m" to (1 to 44),
        "2h" to (2 to 0)
    )

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = CardDark,
        title = { Text("Schedule Switch Timer", color = TextPrimary, fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                if (relays.isEmpty()) {
                    Text("No relays available to schedule yet.", color = BrandRed, fontSize = 12.sp)
                } else {
                    Text("Select Switch / Appliance:", color = TextSecondary, fontSize = 11.sp)
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(max = 140.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(SurfaceDark)
                            .border(1.dp, CardBorder, RoundedCornerShape(10.dp))
                            .padding(6.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        LazyColumn {
                            items(relays, key = { "${it.resolvedNodeId}_${it.resolvedChannelId}" }) { relay ->
                                val isSel = selectedRelay?.resolvedNodeId == relay.resolvedNodeId &&
                                    selectedRelay?.resolvedChannelId == relay.resolvedChannelId
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(if (isSel) BrandBlue.copy(alpha = 0.25f) else Color.Transparent)
                                        .clickable { selectedRelay = relay }
                                        .padding(horizontal = 8.dp, vertical = 6.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(
                                        text = "${relay.name} (${relay.room})",
                                        color = if (isSel) BrandCyan else TextPrimary,
                                        fontSize = 12.sp,
                                        fontWeight = if (isSel) FontWeight.Bold else FontWeight.Normal
                                    )
                                    Text("CH${relay.resolvedChannelId}", color = TextMuted, fontSize = 11.sp)
                                }
                            }
                        }
                    }
                }

                // Target State ON / OFF
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(true to "Turn ON", false to "Turn OFF").forEach { (st, lbl) ->
                        val sel = targetState == st
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(10.dp))
                                .background(if (sel) (if (st) BrandGreen else BrandRed).copy(alpha = 0.22f) else SurfaceDark)
                                .border(1.dp, if (sel) (if (st) BrandGreen else BrandRed) else CardBorder, RoundedCornerShape(10.dp))
                                .clickable { targetState = st }
                                .padding(vertical = 8.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(lbl, color = TextPrimary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }

                Text("Quick Delay Presets:", color = TextSecondary, fontSize = 11.sp)
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    quickDurations.forEach { (label, pair) ->
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(SurfaceDark)
                                .border(1.dp, BrandCyan.copy(alpha = 0.4f), RoundedCornerShape(8.dp))
                                .clickable {
                                    delayHoursText = pair.first.toString()
                                    delayMinutesText = pair.second.toString()
                                    clockTimeText = ""
                                }
                                .padding(horizontal = 8.dp, vertical = 5.dp)
                        ) {
                            Text(label, color = BrandCyan, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = delayHoursText,
                        onValueChange = { delayHoursText = it },
                        label = { Text("Hours") },
                        singleLine = true,
                        colors = darkFieldColors(),
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = delayMinutesText,
                        onValueChange = { delayMinutesText = it },
                        label = { Text("Minutes") },
                        singleLine = true,
                        colors = darkFieldColors(),
                        modifier = Modifier.weight(1f)
                    )
                }

                OutlinedTextField(
                    value = clockTimeText,
                    onValueChange = { clockTimeText = it },
                    label = { Text("Or Exact Time (HH:MM, optional)") },
                    placeholder = { Text("e.g. 22:30") },
                    singleLine = true,
                    colors = darkFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = customTitle,
                    onValueChange = { customTitle = it },
                    label = { Text("Title (optional)") },
                    placeholder = { Text("e.g. Fan Auto-OFF") },
                    singleLine = true,
                    colors = darkFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )
            }
        },
        confirmButton = {
            Button(
                enabled = selectedRelay != null,
                onClick = {
                    val target = selectedRelay ?: return@Button
                    val h = (delayHoursText.toIntOrNull() ?: 0).coerceAtLeast(0)
                    val m = (delayMinutesText.toIntOrNull() ?: 0).coerceAtLeast(0)
                    val totalSec = if (clockTimeText.isNotBlank()) 0 else (h * 3600 + m * 60).coerceAtLeast(10)
                    onSubmit(
                        CreateScheduledTaskRequest(
                            title = customTitle.trim(),
                            sourceType = "TIMER",
                            nodeId = target.resolvedNodeId,
                            channelId = target.resolvedChannelId,
                            state = targetState,
                            delaySeconds = totalSec,
                            executeAtTime = clockTimeText.trim(),
                            maxAttempts = 2,
                            retryDelaySec = 15,
                            notifyOnFail = true
                        )
                    )
                },
                colors = ButtonDefaults.buttonColors(containerColor = BrandBlue)
            ) {
                Text("Schedule", color = Color.White)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel", color = TextSecondary)
            }
        }
    )
}

@Composable
private fun darkFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = BrandCyan,
    unfocusedBorderColor = CardBorder,
    focusedTextColor = TextPrimary,
    unfocusedTextColor = TextPrimary
)

private fun formatCountdown(seconds: Long): String {
    if (seconds <= 0L) return "now"
    val h = seconds / 3600L
    val m = (seconds % 3600L) / 60L
    val s = seconds % 60L
    return when {
        h > 0 -> "${h}h ${m}m ${s}s"
        m > 0 -> "${m}m ${s}s"
        else -> "${s}s"
    }
}
