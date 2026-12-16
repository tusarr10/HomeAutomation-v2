package com.smarthome.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.smarthome.app.data.model.*
import com.smarthome.app.ui.components.GlassCard
import com.smarthome.app.ui.theme.*
import com.smarthome.app.viewmodel.HomeViewModel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun UsersScreen(
    viewModel: HomeViewModel,
    onNavigateBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val users by viewModel.usersState.collectAsState()
    val currentUser by viewModel.currentUser.collectAsState()
    val rolesCatalog by viewModel.adminRolesState.collectAsState()
    val scopesCatalog by viewModel.adminScopesState.collectAsState()
    val bootstrap by viewModel.bootstrapState.collectAsState()
    val actionFeedback by viewModel.nodeActionResult.collectAsState()

    val isAdmin = currentUser?.isAdmin == true
    val coroutineScope = rememberCoroutineScope()

    var showCreateUserDialog by remember { mutableStateOf(false) }
    var editingUser by remember { mutableStateOf<UserRecordModel?>(null) }
    var resetPasswordUser by remember { mutableStateOf<UserRecordModel?>(null) }
    var deletingUser by remember { mutableStateOf<UserRecordModel?>(null) }
    var inspectSessionsUser by remember { mutableStateOf<UserRecordModel?>(null) }
    var inspectedSessions by remember { mutableStateOf<List<AuthSessionModel>>(emptyList()) }
    var loadingSessions by remember { mutableStateOf(false) }
    var showScopesDialog by remember { mutableStateOf(false) }

    val availableRoles = remember(rolesCatalog) {
        if (rolesCatalog.isNotEmpty()) rolesCatalog.map { it.name }
        else listOf("SUPER_ADMIN", "ADMIN", "HOME_OWNER", "FAMILY_MEMBER", "OPERATOR", "GUEST", "VIEWER")
    }

    LaunchedEffect(isAdmin) {
        if (isAdmin) {
            viewModel.refreshAdminDirectory()
        }
    }

    LaunchedEffect(actionFeedback) {
        if (!actionFeedback.isNullOrBlank()) {
            delay(2500L)
            viewModel.clearNodeActionResult()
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
            // Top App Bar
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
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = "Users & RBAC",
                        style = MaterialTheme.typography.headlineMedium,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                }

                if (isAdmin) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        IconButton(
                            onClick = { viewModel.refreshAdminDirectory() },
                            modifier = Modifier.size(34.dp)
                        ) {
                            Icon(Icons.Default.Refresh, contentDescription = "Refresh", tint = TextSecondary)
                        }
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .background(SurfaceDark)
                                .border(1.dp, BrandCyan.copy(alpha = 0.5f), RoundedCornerShape(10.dp))
                                .clickable { showScopesDialog = true }
                                .padding(horizontal = 10.dp, vertical = 7.dp)
                        ) {
                            Text("Scopes", color = BrandCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        }
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .background(BrandBlue)
                                .clickable { showCreateUserDialog = true }
                                .padding(horizontal = 10.dp, vertical = 7.dp)
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                                Icon(Icons.Default.Add, contentDescription = null, tint = Color.White, modifier = Modifier.size(15.dp))
                                Text("Add User", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }

            if (!isAdmin) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    GlassCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(24.dp)) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(Icons.Default.Security, contentDescription = null, tint = BrandAmber, modifier = Modifier.size(42.dp))
                            Text("Administrator Access Required", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                            Text(
                                text = "User management, role assignment, and room scopes are restricted to administrators.",
                                fontSize = 12.sp,
                                color = TextSecondary
                            )
                            Button(
                                onClick = onNavigateBack,
                                colors = ButtonDefaults.buttonColors(containerColor = BrandBlue)
                            ) {
                                Text("Go Back", color = Color.White)
                            }
                        }
                    }
                }
            } else if (users.isEmpty()) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    GlassCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(24.dp)) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(Icons.Default.Group, contentDescription = null, tint = TextMuted, modifier = Modifier.size(40.dp))
                            Spacer(modifier = Modifier.height(10.dp))
                            Text("No Users Loaded", fontSize = 15.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                            Spacer(modifier = Modifier.height(4.dp))
                            Text("Tap Refresh to load RBAC accounts from Relay Server.", fontSize = 12.sp, color = TextSecondary)
                        }
                    }
                }
            } else {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    contentPadding = PaddingValues(bottom = 90.dp)
                ) {
                    items(users, key = { it.id.ifBlank { it.username } }) { user ->
                        val isSelf = currentUser?.id == user.id && !currentUser?.id.isNullOrBlank()
                        val roleLabel = user.displayRole
                        val (badgeColor, avatarColor) = when {
                            roleLabel.contains("Admin", true) -> Pair(BrandBlueLight, BrandBlue)
                            roleLabel.contains("Owner", true) -> Pair(BrandGreen, BrandGreen)
                            roleLabel.contains("Guest", true) || roleLabel.contains("Viewer", true) -> Pair(BrandAmber, Color(0xFF475569))
                            else -> Pair(BrandPurple, BrandPurple)
                        }
                        val initial = user.displayName.firstOrNull()?.uppercase() ?: "U"

                        GlassCard(
                            modifier = Modifier.fillMaxWidth(),
                            backgroundColor = SurfaceDark.copy(alpha = 0.95f),
                            borderColor = if (user.isActive) CardBorder.copy(alpha = 0.6f) else BrandRed.copy(alpha = 0.45f),
                            contentPadding = PaddingValues(14.dp)
                        ) {
                            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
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
                                                .size(42.dp)
                                                .clip(CircleShape)
                                                .background(if (user.isActive) avatarColor else TextMuted),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Text(
                                                text = initial,
                                                color = Color.White,
                                                fontSize = 17.sp,
                                                fontWeight = FontWeight.Bold
                                            )
                                        }

                                        Column(modifier = Modifier.weight(1f)) {
                                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                                Text(
                                                    text = user.displayName,
                                                    fontSize = 15.sp,
                                                    fontWeight = FontWeight.Bold,
                                                    color = TextPrimary,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                                if (!user.isActive) {
                                                    Box(
                                                        modifier = Modifier
                                                            .clip(RoundedCornerShape(5.dp))
                                                            .background(BrandRed.copy(alpha = 0.2f))
                                                            .padding(horizontal = 5.dp, vertical = 1.dp)
                                                    ) {
                                                        Text("DISABLED", fontSize = 9.sp, fontWeight = FontWeight.Bold, color = BrandRed)
                                                    }
                                                }
                                            }
                                            Text(
                                                text = "@${user.username}" + if (user.email.isNotBlank()) " • ${user.email}" else "",
                                                fontSize = 12.sp,
                                                color = TextSecondary,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        }
                                    }

                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(8.dp))
                                            .background(badgeColor.copy(alpha = 0.18f))
                                            .padding(horizontal = 9.dp, vertical = 4.dp)
                                    ) {
                                        Text(
                                            text = roleLabel,
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = badgeColor
                                        )
                                    }
                                }

                                // Scopes & Session metadata strip
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .horizontalScroll(rememberScrollState()),
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    SmallMetaBadge(
                                        text = "${user.activeSessions} active session(s)",
                                        tint = if (user.activeSessions > 0) BrandGreen else TextMuted
                                    )
                                    if (user.scopes.isEmpty()) {
                                        SmallMetaBadge("All Rooms (Default)", BrandCyan)
                                    } else {
                                        user.scopes.forEach { sc ->
                                            SmallMetaBadge(
                                                text = "${sc.scopeType}: ${sc.name.ifBlank { sc.resolvedIdentifier }}",
                                                tint = BrandBlueLight
                                            )
                                        }
                                    }
                                }

                                HorizontalDivider(color = CardBorder.copy(alpha = 0.4f))

                                // Action Row: Edit | Password | Sessions | Delete
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    UserActionButton(Icons.Default.Edit, "Edit", BrandBlueLight) {
                                        editingUser = user
                                    }
                                    UserActionButton(Icons.Default.Key, "Password", BrandAmber) {
                                        resetPasswordUser = user
                                    }
                                    UserActionButton(Icons.Default.Devices, "Sessions", BrandPurple) {
                                        inspectSessionsUser = user
                                        loadingSessions = true
                                        coroutineScope.launch {
                                            inspectedSessions = viewModel.fetchAdminUserSessions(user.id)
                                            loadingSessions = false
                                        }
                                    }
                                    if (!isSelf) {
                                        UserActionButton(Icons.Default.Delete, "Delete", BrandRed) {
                                            deletingUser = user
                                        }
                                    } else {
                                        Text("Current You", fontSize = 11.sp, color = BrandGreen, fontWeight = FontWeight.SemiBold)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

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
    }

    if (showCreateUserDialog) {
        UserEditorDialog(
            title = "Create RBAC Account",
            existingUser = null,
            availableRoles = availableRoles,
            availableScopes = scopesCatalog,
            onDismiss = { showCreateUserDialog = false },
            onSaveCreate = { req, onDone ->
                coroutineScope.launch {
                    val res = viewModel.createAdminUser(req)
                    onDone(res)
                    if (res.first) showCreateUserDialog = false
                }
            },
            onSaveUpdate = { _, onDone -> onDone(Pair(false, "")) }
        )
    }

    editingUser?.let { target ->
        UserEditorDialog(
            title = "Edit ${target.username}",
            existingUser = target,
            availableRoles = availableRoles,
            availableScopes = scopesCatalog,
            onDismiss = { editingUser = null },
            onSaveCreate = { _, onDone -> onDone(Pair(false, "")) },
            onSaveUpdate = { req, onDone ->
                coroutineScope.launch {
                    val res = viewModel.updateAdminUser(target.id, req)
                    onDone(res)
                    if (res.first) editingUser = null
                }
            }
        )
    }

    resetPasswordUser?.let { target ->
        ResetPasswordDialog(
            username = target.username,
            onDismiss = { resetPasswordUser = null },
            onSubmit = { pwd, onDone ->
                coroutineScope.launch {
                    val res = viewModel.resetAdminUserPassword(target.id, pwd)
                    onDone(res)
                    if (res.first) resetPasswordUser = null
                }
            }
        )
    }

    inspectSessionsUser?.let { target ->
        AdminUserSessionsDialog(
            user = target,
            sessions = inspectedSessions,
            isLoading = loadingSessions,
            onRevokeAll = {
                viewModel.revokeAdminUserSessions(target.id)
                inspectSessionsUser = null
            },
            onDismiss = { inspectSessionsUser = null }
        )
    }

    deletingUser?.let { target ->
        AlertDialog(
            onDismissRequest = { deletingUser = null },
            containerColor = CardDark,
            title = { Text("Delete Account?", color = TextPrimary, fontWeight = FontWeight.Bold) },
            text = {
                Text(
                    "Remove user '${target.username}' and revoke all active sessions immediately?",
                    color = TextSecondary
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        viewModel.deleteAdminUser(target.id)
                        deletingUser = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = BrandRed)
                ) {
                    Text("Delete", color = Color.White, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { deletingUser = null }) {
                    Text("Cancel", color = TextSecondary)
                }
            }
        )
    }

    if (showScopesDialog) {
        ManageScopesDialog(
            scopes = scopesCatalog,
            rooms = bootstrap.rooms,
            onCreateScope = { type, ident, name, onDone ->
                coroutineScope.launch {
                    val res = viewModel.createAdminScope(type, ident, name)
                    onDone(res)
                }
            },
            onDeleteScope = { viewModel.deleteAdminScope(it) },
            onDismiss = { showScopesDialog = false }
        )
    }
}

@Composable
private fun SmallMetaBadge(text: String, tint: Color) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(6.dp))
            .background(tint.copy(alpha = 0.14f))
            .padding(horizontal = 7.dp, vertical = 3.dp)
    ) {
        Text(text = text, fontSize = 10.sp, color = tint, fontWeight = FontWeight.Medium)
    }
}

@Composable
private fun UserActionButton(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    tint: Color,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(8.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 6.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Icon(icon, contentDescription = label, tint = tint, modifier = Modifier.size(14.dp))
        Text(label, fontSize = 11.sp, color = tint, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun UserEditorDialog(
    title: String,
    existingUser: UserRecordModel?,
    availableRoles: List<String>,
    availableScopes: List<UserScopeModel>,
    onDismiss: () -> Unit,
    onSaveCreate: (AdminCreateUserRequest, (Pair<Boolean, String>) -> Unit) -> Unit,
    onSaveUpdate: (AdminUpdateUserRequest, (Pair<Boolean, String>) -> Unit) -> Unit
) {
    val isEdit = existingUser != null
    var username by remember { mutableStateOf(existingUser?.username.orEmpty()) }
    var password by remember { mutableStateOf("") }
    var fullName by remember { mutableStateOf(existingUser?.fullName.orEmpty()) }
    var email by remember { mutableStateOf(existingUser?.email.orEmpty()) }
    var isActive by remember { mutableStateOf(existingUser?.isActive ?: true) }
    var isSuperuser by remember { mutableStateOf(existingUser?.isSuperuser ?: false) }
    var selectedRoles by remember {
        mutableStateOf(
            existingUser?.roles?.ifEmpty { listOfNotNull(existingUser.role.takeIf { it.isNotBlank() }) }
                ?: listOf("FAMILY_MEMBER")
        )
    }
    var selectedScopeIds by remember {
        mutableStateOf(existingUser?.scopes?.map { it.id }?.toSet() ?: emptySet())
    }
    var errorText by remember { mutableStateOf<String?>(null) }
    var saving by remember { mutableStateOf(false) }

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = CardDark,
            border = androidx.compose.foundation.BorderStroke(1.dp, CardBorder)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 580.dp)
                    .verticalScroll(rememberScrollState())
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(title, fontSize = 17.sp, fontWeight = FontWeight.Bold, color = TextPrimary)

                if (!isEdit) {
                    OutlinedTextField(
                        value = username,
                        onValueChange = { username = it; errorText = null },
                        label = { Text("Username") },
                        singleLine = true,
                        colors = rbacFieldColors(),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = password,
                        onValueChange = { password = it; errorText = null },
                        label = { Text("Initial Password (min 6)") },
                        visualTransformation = PasswordVisualTransformation(),
                        singleLine = true,
                        colors = rbacFieldColors(),
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                OutlinedTextField(
                    value = fullName,
                    onValueChange = { fullName = it },
                    label = { Text("Full Name") },
                    singleLine = true,
                    colors = rbacFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    label = { Text("Email") },
                    singleLine = true,
                    colors = rbacFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )

                Text("Assigned Role:", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = TextSecondary)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    availableRoles.forEach { roleName ->
                        val selected = selectedRoles.any { it.equals(roleName, true) }
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(if (selected) BrandBlue else SurfaceDark)
                                .border(1.dp, if (selected) BrandBlueLight else CardBorder, RoundedCornerShape(8.dp))
                                .clickable { selectedRoles = listOf(roleName) }
                                .padding(horizontal = 10.dp, vertical = 6.dp)
                        ) {
                            Text(
                                text = roleName,
                                fontSize = 11.sp,
                                color = if (selected) Color.White else TextSecondary,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                }

                if (availableScopes.isNotEmpty()) {
                    Text("Room / Scope Access:", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = TextSecondary)
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        availableScopes.forEach { sc ->
                            val checked = sc.id in selectedScopeIds
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(SurfaceDark)
                                    .clickable {
                                        selectedScopeIds = if (checked) selectedScopeIds - sc.id else selectedScopeIds + sc.id
                                    }
                                    .padding(horizontal = 10.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(sc.name.ifBlank { sc.resolvedIdentifier }, fontSize = 12.sp, color = TextPrimary, fontWeight = FontWeight.Medium)
                                    Text("${sc.scopeType} • ${sc.resolvedIdentifier}", fontSize = 10.sp, color = TextMuted)
                                }
                                Checkbox(
                                    checked = checked,
                                    onCheckedChange = {
                                        selectedScopeIds = if (checked) selectedScopeIds - sc.id else selectedScopeIds + sc.id
                                    },
                                    colors = CheckboxDefaults.colors(checkedColor = BrandCyan, checkmarkColor = BgDark)
                                )
                            }
                        }
                    }
                }

                if (isEdit) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Account Active", fontSize = 13.sp, color = TextPrimary)
                        Switch(
                            checked = isActive,
                            onCheckedChange = { isActive = it },
                            colors = SwitchDefaults.colors(checkedTrackColor = BrandGreen, checkedThumbColor = BgDark)
                        )
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Superuser Override", fontSize = 13.sp, color = TextPrimary)
                    Switch(
                        checked = isSuperuser,
                        onCheckedChange = { isSuperuser = it },
                        colors = SwitchDefaults.colors(checkedTrackColor = BrandPurple, checkedThumbColor = Color.White)
                    )
                }

                errorText?.let {
                    Text(it, color = BrandRed, fontSize = 12.sp)
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.End,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    TextButton(onClick = onDismiss) { Text("Cancel", color = TextSecondary) }
                    Spacer(modifier = Modifier.width(8.dp))
                    Button(
                        onClick = {
                            if (!isEdit && (username.isBlank() || password.length < 6)) {
                                errorText = "Enter username and password (min 6 chars)"
                                return@Button
                            }
                            saving = true
                            if (!isEdit) {
                                onSaveCreate(
                                    AdminCreateUserRequest(
                                        username = username.trim(),
                                        password = password,
                                        fullName = fullName.trim(),
                                        email = email.trim(),
                                        isSuperuser = isSuperuser,
                                        roleNames = selectedRoles,
                                        scopeIds = selectedScopeIds.toList()
                                    )
                                ) { (ok, msg) ->
                                    saving = false
                                    if (!ok) errorText = msg
                                }
                            } else {
                                onSaveUpdate(
                                    AdminUpdateUserRequest(
                                        fullName = fullName.trim(),
                                        email = email.trim(),
                                        isActive = isActive,
                                        isSuperuser = isSuperuser,
                                        roleNames = selectedRoles,
                                        scopeIds = selectedScopeIds.toList()
                                    )
                                ) { (ok, msg) ->
                                    saving = false
                                    if (!ok) errorText = msg
                                }
                            }
                        },
                        enabled = !saving,
                        colors = ButtonDefaults.buttonColors(containerColor = BrandBlue)
                    ) {
                        Text(if (saving) "Saving..." else if (isEdit) "Save Changes" else "Create", color = Color.White)
                    }
                }
            }
        }
    }
}

@Composable
private fun ResetPasswordDialog(
    username: String,
    onDismiss: () -> Unit,
    onSubmit: (String, (Pair<Boolean, String>) -> Unit) -> Unit
) {
    var newPwd by remember { mutableStateOf("") }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var saving by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = CardDark,
        title = { Text("Reset Password: $username", color = TextPrimary, fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Sets a new password and revokes active tokens for this user.", fontSize = 12.sp, color = TextSecondary)
                OutlinedTextField(
                    value = newPwd,
                    onValueChange = { newPwd = it; errorMsg = null },
                    label = { Text("New Password (min 6 chars)") },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true,
                    colors = rbacFieldColors(),
                    modifier = Modifier.fillMaxWidth()
                )
                errorMsg?.let { Text(it, color = BrandRed, fontSize = 12.sp) }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    if (newPwd.length < 6) {
                        errorMsg = "Minimum 6 characters required"
                    } else {
                        saving = true
                        onSubmit(newPwd) { (ok, msg) ->
                            saving = false
                            if (!ok) errorMsg = msg
                        }
                    }
                },
                enabled = !saving,
                colors = ButtonDefaults.buttonColors(containerColor = BrandAmber)
            ) {
                Text("Reset Password", color = BgDark, fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel", color = TextSecondary) } }
    )
}

@Composable
private fun AdminUserSessionsDialog(
    user: UserRecordModel,
    sessions: List<AuthSessionModel>,
    isLoading: Boolean,
    onRevokeAll: () -> Unit,
    onDismiss: () -> Unit
) {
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
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("${user.username} Sessions", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                    IconButton(onClick = onDismiss, modifier = Modifier.size(28.dp)) {
                        Icon(Icons.Default.Close, contentDescription = "Close", tint = TextSecondary)
                    }
                }

                when {
                    isLoading -> Box(modifier = Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(color = BrandPurple)
                    }
                    sessions.isEmpty() -> Text("No recorded sessions.", fontSize = 13.sp, color = TextSecondary)
                    else -> LazyColumn(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f, fill = false)
                            .heightIn(max = 320.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(sessions, key = { it.resolvedId }) { sess ->
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(SurfaceDark)
                                    .border(1.dp, if (sess.isRevoked) BrandRed.copy(alpha = 0.35f) else CardBorder, RoundedCornerShape(10.dp))
                                    .padding(10.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(sess.ipAddress.ifBlank { "Unknown IP" }, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                                    Text(
                                        text = when {
                                            sess.isRevoked -> "REVOKED"
                                            sess.isCurrent -> "CURRENT"
                                            else -> "ACTIVE"
                                        },
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = when {
                                            sess.isRevoked -> BrandRed
                                            sess.isCurrent -> BrandGreen
                                            else -> BrandCyan
                                        }
                                    )
                                }
                                Text(sess.userAgent.ifBlank { "Client" }, fontSize = 11.sp, color = TextSecondary, maxLines = 2, overflow = TextOverflow.Ellipsis)
                                Text("Active: ${sess.lastActiveAt.take(16).replace('T', ' ')}", fontSize = 10.sp, color = TextMuted)
                            }
                        }
                    }
                }

                Button(
                    onClick = onRevokeAll,
                    modifier = Modifier.fillMaxWidth(),
                    colors = ButtonDefaults.buttonColors(containerColor = BrandRed)
                ) {
                    Text("Revoke All Sessions", color = Color.White, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@Composable
private fun ManageScopesDialog(
    scopes: List<UserScopeModel>,
    rooms: List<RoomModel>,
    onCreateScope: (String, String, String, (Pair<Boolean, String>) -> Unit) -> Unit,
    onDeleteScope: (Int) -> Unit,
    onDismiss: () -> Unit
) {
    var selectedRoomName by remember { mutableStateOf("") }
    var scopeIdentifier by remember { mutableStateOf("") }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = CardDark,
            border = androidx.compose.foundation.BorderStroke(1.dp, CardBorder)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 560.dp)
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Access Scopes", fontSize = 17.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                    IconButton(onClick = onDismiss, modifier = Modifier.size(28.dp)) {
                        Icon(Icons.Default.Close, contentDescription = "Close", tint = TextSecondary)
                    }
                }

                if (rooms.isNotEmpty()) {
                    Text("Quick-create Room Scope:", fontSize = 11.sp, color = TextSecondary)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        rooms.forEach { rm ->
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(SurfaceDark)
                                    .border(1.dp, BrandCyan.copy(alpha = 0.4f), RoundedCornerShape(8.dp))
                                    .clickable {
                                        selectedRoomName = rm.name
                                        scopeIdentifier = rm.id.ifBlank { rm.name }
                                    }
                                    .padding(horizontal = 8.dp, vertical = 5.dp)
                            ) {
                                Text(rm.name, fontSize = 11.sp, color = BrandCyan)
                            }
                        }
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(
                        value = selectedRoomName,
                        onValueChange = { selectedRoomName = it },
                        label = { Text("Room Label") },
                        singleLine = true,
                        colors = rbacFieldColors(),
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = scopeIdentifier,
                        onValueChange = { scopeIdentifier = it },
                        label = { Text("ID / Name") },
                        singleLine = true,
                        colors = rbacFieldColors(),
                        modifier = Modifier.weight(1f)
                    )
                }

                errorMsg?.let { Text(it, color = BrandRed, fontSize = 11.sp) }

                Button(
                    onClick = {
                        val ident = scopeIdentifier.trim().ifBlank { selectedRoomName.trim() }
                        val lbl = selectedRoomName.trim().ifBlank { ident }
                        if (ident.isBlank()) {
                            errorMsg = "Enter a room ID or name"
                        } else {
                            errorMsg = null
                            onCreateScope("ROOM", ident, lbl) { (ok, msg) ->
                                if (ok) {
                                    selectedRoomName = ""
                                    scopeIdentifier = ""
                                } else {
                                    errorMsg = msg
                                }
                            }
                        }
                    },
                    modifier = Modifier.fillMaxWidth(),
                    colors = ButtonDefaults.buttonColors(containerColor = BrandBlue)
                ) {
                    Text("+ Add Room Scope", color = Color.White, fontWeight = FontWeight.Bold)
                }

                LazyColumn(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f, fill = false)
                        .heightIn(max = 220.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    items(scopes, key = { it.id }) { sc ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(SurfaceDark)
                                .padding(horizontal = 10.dp, vertical = 8.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(sc.name.ifBlank { sc.resolvedIdentifier }, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                                Text("${sc.scopeType} • ${sc.resolvedIdentifier}", fontSize = 11.sp, color = TextMuted)
                            }
                            if (!sc.isGlobalScope) {
                                IconButton(onClick = { onDeleteScope(sc.id) }, modifier = Modifier.size(28.dp)) {
                                    Icon(Icons.Default.Delete, contentDescription = "Delete Scope", tint = BrandRed, modifier = Modifier.size(16.dp))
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
private fun rbacFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = BrandBlueLight,
    unfocusedBorderColor = CardBorder,
    focusedLabelColor = BrandBlueLight,
    unfocusedLabelColor = TextMuted,
    focusedTextColor = TextPrimary,
    unfocusedTextColor = TextPrimary,
    cursorColor = BrandBlueLight
)
