package com.smarthome.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.smarthome.app.data.model.AuthSessionModel
import com.smarthome.app.data.model.ConnectionState
import com.smarthome.app.ui.components.GlassCard
import com.smarthome.app.ui.theme.*
import com.smarthome.app.viewmodel.HomeViewModel
import kotlinx.coroutines.launch

@Composable
fun SettingsManagementScreen(
    viewModel: HomeViewModel,
    onNavigateToRooms: () -> Unit,
    onNavigateToBreaker: () -> Unit,
    onNavigateToSolar: () -> Unit,
    onNavigateToSolarBill: () -> Unit,
    onNavigateToAnalytics: () -> Unit,
    onNavigateToSensors: () -> Unit,
    onNavigateToRelays: () -> Unit,
    onNavigateToUsers: () -> Unit,
    onNavigateToAlerts: () -> Unit,
    onNavigateToSystemNetwork: () -> Unit,
    onNavigateBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val profile by viewModel.connectionProfile.collectAsState()
    val users by viewModel.usersState.collectAsState()
    val currentUser by viewModel.currentUser.collectAsState()
    val ownSessions by viewModel.ownSessionsState.collectAsState()
    val isConnected = profile.connectionState == ConnectionState.CONNECTED_LAN ||
        profile.connectionState == ConnectionState.CONNECTED_REMOTE

    val canManage = currentUser?.canManage == true
    val isAdmin = currentUser?.isAdmin == true
    val scope = rememberCoroutineScope()

    var showEditProfileDialog by remember { mutableStateOf(false) }
    var showChangePasswordDialog by remember { mutableStateOf(false) }
    var showSessionsDialog by remember { mutableStateOf(false) }
    var showLogoutConfirm by remember { mutableStateOf(false) }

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
                Icon(
                    imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                    contentDescription = "Back",
                    tint = TextPrimary
                )
            }
            Spacer(modifier = Modifier.width(6.dp))
            Text(
                text = if (canManage) "Settings & Management" else "My Account",
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.Bold,
                color = TextPrimary
            )
        }

        // 2. Signed-In User Profile Card
        val badgeColor = when {
            isAdmin -> BrandBlueLight
            canManage -> BrandGreen
            currentUser?.canControl == true -> BrandPurple
            else -> BrandAmber
        }
        GlassCard(
            modifier = Modifier
                .fillMaxWidth()
                .clickable { showEditProfileDialog = true },
            backgroundColor = CardDark.copy(alpha = 0.95f),
            borderColor = badgeColor.copy(alpha = 0.55f),
            contentPadding = PaddingValues(16.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Box(
                        modifier = Modifier
                            .size(48.dp)
                            .clip(CircleShape)
                            .background(badgeColor),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = currentUser?.displayName?.firstOrNull()?.uppercase() ?: "U",
                            fontSize = 20.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                    }

                    Column(modifier = Modifier.weight(1f)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text(
                                text = currentUser?.displayName ?: "Account",
                                fontSize = 17.sp,
                                fontWeight = FontWeight.Bold,
                                color = TextPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(badgeColor.copy(alpha = 0.18f))
                                    .padding(horizontal = 7.dp, vertical = 2.dp)
                            ) {
                                Text(
                                    text = currentUser?.displayRole ?: "User",
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = badgeColor
                                )
                            }
                        }
                        Spacer(modifier = Modifier.height(2.dp))
                        val handleText = currentUser?.let { u ->
                            val mail = u.email.takeIf { it.isNotBlank() }?.let { " • $it" }.orEmpty()
                            "@${u.username}$mail"
                        } ?: "Signed in"
                        Text(
                            text = handleText,
                            fontSize = 12.sp,
                            color = TextSecondary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        if (currentUser?.hasRestrictedRoomScopes() == true) {
                            val roomList = currentUser!!.scopes
                                .filter { it.isRoomScope }
                                .joinToString(", ") { it.name.ifBlank { it.resolvedIdentifier } }
                            Text(
                                text = "Assigned rooms: $roomList",
                                fontSize = 11.sp,
                                color = BrandCyan,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
                Icon(Icons.Default.Edit, contentDescription = "Edit Profile", tint = TextMuted, modifier = Modifier.size(18.dp))
            }
        }

        Spacer(modifier = Modifier.height(14.dp))

        // 3. Role-Grouped Navigation & Account Menu
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(10.dp),
            contentPadding = PaddingValues(bottom = 28.dp)
        ) {
            if (!canManage) {
                item {
                    SectionLabel("EVERYDAY CONTROL")
                }
                item {
                    SettingsMenuRow(
                        title = "Rooms & Switches",
                        subtitle = if (currentUser?.hasRestrictedRoomScopes() == true) {
                            "View & control your assigned rooms"
                        } else {
                            "Switchboards, 2D Blueprint & 3D View"
                        },
                        icon = Icons.Default.MeetingRoom,
                        tint = BrandBlueLight,
                        onClick = onNavigateToRooms
                    )
                }
            }

            item {
                SectionLabel("MY ACCOUNT & DEVICES")
            }

            item {
                SettingsMenuRow(
                    title = "Edit Profile",
                    subtitle = "Update display name & email address",
                    icon = Icons.Default.Person,
                    tint = BrandCyan,
                    onClick = { showEditProfileDialog = true }
                )
            }

            item {
                SettingsMenuRow(
                    title = "Change Password",
                    subtitle = "Updates password and revokes active tokens",
                    icon = Icons.Default.Lock,
                    tint = BrandAmber,
                    onClick = { showChangePasswordDialog = true }
                )
            }

            item {
                SettingsMenuRow(
                    title = "Active Sessions & Devices",
                    subtitle = "Inspect signed-in devices & sign out others",
                    icon = Icons.Default.Devices,
                    tint = BrandPurple,
                    onClick = {
                        viewModel.refreshOwnSessions()
                        showSessionsDialog = true
                    }
                )
            }

            item {
                SettingsMenuRow(
                    title = "Sign Out",
                    subtitle = "End session on this device",
                    icon = Icons.AutoMirrored.Filled.Logout,
                    tint = BrandRed,
                    onClick = { showLogoutConfirm = true }
                )
            }

            if (canManage) {
                item {
                    Spacer(modifier = Modifier.height(4.dp))
                    SectionLabel("MONITORING & ENERGY")
                }

                item {
                    SettingsMenuRow(
                        title = "Smart Breaker & Protection",
                        subtitle = "Live voltage, current, contactor & DP controls",
                        icon = Icons.Default.Bolt,
                        tint = BrandAmber,
                        onClick = onNavigateToBreaker
                    )
                }

                item {
                    SettingsMenuRow(
                        title = "Solar System Monitor",
                        subtitle = "Sofar & GoodWe live PV/AC generation, 24h & fault registers",
                        icon = Icons.Default.WbSunny,
                        tint = BrandAmber,
                        onClick = onNavigateToSolar
                    )
                }

                item {
                    SettingsMenuRow(
                        title = "Energy & Bill Compare",
                        subtitle = "Solar vs Breaker net metering, utility bills & ROI tariff",
                        icon = Icons.Default.CompareArrows,
                        tint = BrandGreen,
                        onClick = onNavigateToSolarBill
                    )
                }

                item {
                    SettingsMenuRow(
                        title = "Energy Analytics & Cost",
                        subtitle = "24h / 7d / 30d consumption history & bill estimate",
                        icon = Icons.Default.ShowChart,
                        tint = BrandCyan,
                        onClick = onNavigateToAnalytics
                    )
                }

                item {
                    SettingsMenuRow(
                        title = "Sensors & Telemetry",
                        subtitle = "Node diagnostics, RSSI, heap & sensor inputs",
                        icon = Icons.Default.Sensors,
                        tint = BrandGreen,
                        onClick = onNavigateToSensors
                    )
                }

                item {
                    SettingsMenuRow(
                        title = "Power & Node Alerts",
                        subtitle = "Notification filters, alert history, thresholds & battery exemption",
                        icon = Icons.Default.NotificationsActive,
                        tint = BrandAmber,
                        onClick = onNavigateToAlerts
                    )
                }

                item {
                    Spacer(modifier = Modifier.height(4.dp))
                    SectionLabel("ADMINISTRATION")
                }

                item {
                    SettingsMenuRow(
                        title = "Relays & I/O Control",
                        subtitle = "All channels by device, room, or function",
                        icon = Icons.Default.ToggleOn,
                        tint = BrandBlueLight,
                        onClick = onNavigateToRelays
                    )
                }

                item {
                    SettingsMenuRow(
                        title = "Manage Rooms & Homes",
                        subtitle = "Create residences, rooms, pin assignments & layouts",
                        icon = Icons.Default.Home,
                        tint = BrandBlueLight,
                        onClick = onNavigateToRooms
                    )
                }

                if (isAdmin) {
                    item {
                        SettingsMenuRow(
                            title = "Users & RBAC",
                            subtitle = "${users.size.coerceAtLeast(1)} household/admin accounts, roles & room scopes",
                            icon = Icons.Default.Group,
                            tint = BrandPurple,
                            onClick = onNavigateToUsers
                        )
                    }
                }

                item {
                    SettingsMenuRow(
                        title = "System & Network",
                        subtitle = if (isConnected) "Connected: ${profile.activeBaseUrl}" else "Configure IP (192.168.1.2:9200) or Web URL",
                        icon = Icons.Default.Router,
                        tint = if (isConnected) BrandGreen else BrandAmber,
                        onClick = onNavigateToSystemNetwork
                    )
                }
            }
        }
    }

    if (showEditProfileDialog) {
        EditOwnProfileDialog(
            initialFullName = currentUser?.fullName.orEmpty(),
            initialEmail = currentUser?.email.orEmpty(),
            onDismiss = { showEditProfileDialog = false },
            onSave = { name, email, onResult ->
                scope.launch {
                    val res = viewModel.updateOwnProfile(name, email)
                    onResult(res)
                    if (res.first) showEditProfileDialog = false
                }
            }
        )
    }

    if (showChangePasswordDialog) {
        ChangeOwnPasswordDialog(
            onDismiss = { showChangePasswordDialog = false },
            onSave = { oldPwd, newPwd, onResult ->
                scope.launch {
                    val res = viewModel.changeOwnPassword(oldPwd, newPwd)
                    onResult(res)
                    if (res.first) showChangePasswordDialog = false
                }
            }
        )
    }

    if (showSessionsDialog) {
        OwnSessionsDialog(
            sessions = ownSessions,
            onRevokeOthers = { viewModel.revokeOtherOwnSessions() },
            onRefresh = { viewModel.refreshOwnSessions() },
            onDismiss = { showSessionsDialog = false }
        )
    }

    if (showLogoutConfirm) {
        AlertDialog(
            onDismissRequest = { showLogoutConfirm = false },
            containerColor = CardDark,
            title = { Text("Sign Out?", color = TextPrimary, fontWeight = FontWeight.Bold) },
            text = { Text("You will be signed out on this device and returned to the login screen.", color = TextSecondary) },
            confirmButton = {
                Button(
                    onClick = {
                        showLogoutConfirm = false
                        viewModel.logout()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = BrandRed)
                ) {
                    Text("Sign Out", color = Color.White, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showLogoutConfirm = false }) {
                    Text("Cancel", color = TextSecondary)
                }
            }
        )
    }
}

@Composable
private fun SectionLabel(text: String) {
    Text(
        text = text,
        fontSize = 11.sp,
        fontWeight = FontWeight.Bold,
        color = TextMuted,
        letterSpacing = 0.8.sp,
        modifier = Modifier.padding(top = 6.dp, bottom = 2.dp, start = 4.dp)
    )
}

@Composable
private fun EditOwnProfileDialog(
    initialFullName: String,
    initialEmail: String,
    onDismiss: () -> Unit,
    onSave: (String, String, (Pair<Boolean, String>) -> Unit) -> Unit
) {
    var fullName by remember { mutableStateOf(initialFullName) }
    var email by remember { mutableStateOf(initialEmail) }
    var feedback by remember { mutableStateOf<String?>(null) }
    var saving by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = CardDark,
        title = { Text("Edit My Profile", color = TextPrimary, fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = fullName,
                    onValueChange = { fullName = it },
                    label = { Text("Display Name") },
                    singleLine = true,
                    colors = accountFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    label = { Text("Email Address") },
                    singleLine = true,
                    colors = accountFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )
                feedback?.let {
                    Text(it, color = BrandRed, fontSize = 12.sp)
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    saving = true
                    onSave(fullName, email) { (ok, msg) ->
                        saving = false
                        if (!ok) feedback = msg
                    }
                },
                enabled = !saving,
                colors = ButtonDefaults.buttonColors(containerColor = BrandBlue)
            ) {
                Text(if (saving) "Saving..." else "Save", color = Color.White)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel", color = TextSecondary) }
        }
    )
}

@Composable
private fun ChangeOwnPasswordDialog(
    onDismiss: () -> Unit,
    onSave: (String, String, (Pair<Boolean, String>) -> Unit) -> Unit
) {
    var currentPwd by remember { mutableStateOf("") }
    var newPwd by remember { mutableStateOf("") }
    var confirmPwd by remember { mutableStateOf("") }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var saving by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = CardDark,
        title = { Text("Change Password", color = TextPrimary, fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "Changing your password revokes all existing sessions so you can sign in cleanly.",
                    fontSize = 12.sp,
                    color = TextSecondary
                )
                OutlinedTextField(
                    value = currentPwd,
                    onValueChange = { currentPwd = it; errorMsg = null },
                    label = { Text("Current Password") },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true,
                    colors = accountFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = newPwd,
                    onValueChange = { newPwd = it; errorMsg = null },
                    label = { Text("New Password (min 6 chars)") },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true,
                    colors = accountFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = confirmPwd,
                    onValueChange = { confirmPwd = it; errorMsg = null },
                    label = { Text("Confirm New Password") },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true,
                    colors = accountFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )
                errorMsg?.let {
                    Text(it, color = BrandRed, fontSize = 12.sp)
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    when {
                        currentPwd.isBlank() -> errorMsg = "Current password is required"
                        newPwd.length < 6 -> errorMsg = "New password must be at least 6 characters"
                        newPwd != confirmPwd -> errorMsg = "Passwords do not match"
                        else -> {
                            saving = true
                            onSave(currentPwd, newPwd) { (ok, msg) ->
                                saving = false
                                if (!ok) errorMsg = msg
                            }
                        }
                    }
                },
                enabled = !saving,
                colors = ButtonDefaults.buttonColors(containerColor = BrandAmber)
            ) {
                Text(if (saving) "Updating..." else "Update Password", color = BgDark, fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel", color = TextSecondary) }
        }
    )
}

@Composable
private fun OwnSessionsDialog(
    sessions: List<AuthSessionModel>,
    onRevokeOthers: () -> Unit,
    onRefresh: () -> Unit,
    onDismiss: () -> Unit
) {
    val activeSessions = remember(sessions) { sessions.filter { !it.isRevoked } }

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = CardDark,
            border = androidx.compose.foundation.BorderStroke(1.dp, CardBorder)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 520.dp)
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Active Devices (${activeSessions.size})", fontSize = 17.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                    Row {
                        IconButton(onClick = onRefresh, modifier = Modifier.size(30.dp)) {
                            Icon(Icons.Default.Refresh, contentDescription = "Refresh", tint = TextSecondary)
                        }
                        IconButton(onClick = onDismiss, modifier = Modifier.size(30.dp)) {
                            Icon(Icons.Default.Close, contentDescription = "Close", tint = TextSecondary)
                        }
                    }
                }

                if (activeSessions.isEmpty()) {
                    Text("No active sessions found.", fontSize = 13.sp, color = TextSecondary)
                } else {
                    LazyColumn(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f, fill = false)
                            .heightIn(max = 320.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(activeSessions, key = { it.resolvedId }) { sess ->
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(SurfaceDark)
                                    .border(
                                        1.dp,
                                        if (sess.isCurrent) BrandGreen.copy(alpha = 0.5f) else CardBorder,
                                        RoundedCornerShape(12.dp)
                                    )
                                    .padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = sess.ipAddress.ifBlank { "LAN Device" },
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = TextPrimary
                                    )
                                    if (sess.isCurrent) {
                                        Box(
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(6.dp))
                                                .background(BrandGreenGlow)
                                                .padding(horizontal = 6.dp, vertical = 2.dp)
                                        ) {
                                            Text("This Device", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = BrandGreen)
                                        }
                                    }
                                }
                                Text(
                                    text = sess.userAgent.ifBlank { "SmartHome Client" },
                                    fontSize = 11.sp,
                                    color = TextSecondary,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "Last active: ${sess.lastActiveAt.take(16).replace('T', ' ')}",
                                    fontSize = 10.sp,
                                    color = TextMuted
                                )
                            }
                        }
                    }
                }

                if (activeSessions.count { !it.isCurrent } > 0) {
                    Button(
                        onClick = onRevokeOthers,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = BrandRed)
                    ) {
                        Text("Sign Out Other Devices", color = Color.White, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@Composable
private fun accountFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = BrandBlueLight,
    unfocusedBorderColor = CardBorder,
    focusedLabelColor = BrandBlueLight,
    unfocusedLabelColor = TextMuted,
    focusedTextColor = TextPrimary,
    unfocusedTextColor = TextPrimary,
    cursorColor = BrandBlueLight
)

@Composable
fun SettingsMenuRow(
    title: String,
    icon: ImageVector,
    tint: Color,
    subtitle: String? = null,
    onClick: () -> Unit
) {
    GlassCard(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick),
        backgroundColor = SurfaceDark.copy(alpha = 0.9f),
        borderColor = CardBorder.copy(alpha = 0.5f),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 14.dp)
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
                        .size(36.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(tint.copy(alpha = 0.16f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = null,
                        tint = tint,
                        modifier = Modifier.size(20.dp)
                    )
                }

                Column {
                    Text(
                        text = title,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = TextPrimary
                    )
                    subtitle?.let {
                        Text(
                            text = it,
                            fontSize = 11.sp,
                            color = TextMuted
                        )
                    }
                }
            }

            Icon(
                imageVector = Icons.Default.ChevronRight,
                contentDescription = null,
                tint = TextMuted,
                modifier = Modifier.size(20.dp)
            )
        }
    }
}
