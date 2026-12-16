package com.smarthome.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.smarthome.app.data.model.ConnectionMode
import com.smarthome.app.data.model.ConnectionState
import com.smarthome.app.ui.components.GlassCard
import com.smarthome.app.ui.theme.*
import com.smarthome.app.viewmodel.HomeViewModel
import com.smarthome.app.viewmodel.SettingsViewModel
import kotlinx.coroutines.launch

@Composable
fun LoginScreen(
    homeViewModel: HomeViewModel,
    settingsViewModel: SettingsViewModel,
    sessionMessage: String? = null,
    onClearSessionMessage: () -> Unit = {},
    modifier: Modifier = Modifier
) {
    val profile by homeViewModel.connectionProfile.collectAsState()
    val localHost by settingsViewModel.localHost.collectAsState()
    val localPort by settingsViewModel.localPort.collectAsState()
    val remoteUrl by settingsViewModel.remoteUrl.collectAsState()
    val connectionMode by settingsViewModel.connectionMode.collectAsState()
    val isTesting by settingsViewModel.isTesting.collectAsState()
    val testResult by settingsViewModel.testResult.collectAsState()

    var username by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var rememberMe by remember { mutableStateOf(profile.rememberMe) }
    var showPassword by remember { mutableStateOf(false) }
    var isSubmitting by remember { mutableStateOf(false) }
    var errorMessage by remember(sessionMessage) { mutableStateOf(sessionMessage) }
    var showGatewayDialog by remember { mutableStateOf(false) }

    val coroutineScope = rememberCoroutineScope()
    val isConnected = profile.connectionState == ConnectionState.CONNECTED_LAN ||
        profile.connectionState == ConnectionState.CONNECTED_REMOTE

    val submitLogin: () -> Unit = {
        val cleanUser = username.trim()
        if (cleanUser.isBlank() || password.isBlank()) {
            errorMessage = "Please enter both username and password."
        } else if (!isSubmitting) {
            isSubmitting = true
            errorMessage = null
            onClearSessionMessage()
            coroutineScope.launch {
                val (ok, msg) = homeViewModel.login(cleanUser, password, rememberMe)
                if (!ok) {
                    errorMessage = msg
                }
                isSubmitting = false
            }
        }
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(BgDark)
            .imePadding()
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 22.dp, vertical = 28.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // App Logo Badge
            Box(
                modifier = Modifier
                    .size(72.dp)
                    .clip(CircleShape)
                    .background(
                        Brush.linearGradient(listOf(BrandBlue, BrandPurple))
                    ),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Default.Home,
                    contentDescription = "SmartHome",
                    tint = Color.White,
                    modifier = Modifier.size(36.dp)
                )
            }

            Spacer(modifier = Modifier.height(16.dp))

            Text(
                text = "SmartHome Gateway",
                fontSize = 24.sp,
                fontWeight = FontWeight.Bold,
                color = TextPrimary
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = "Sign in with your household or admin account",
                fontSize = 13.sp,
                color = TextSecondary
            )

            Spacer(modifier = Modifier.height(22.dp))

            // Server Connection Pill Card
            GlassCard(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { showGatewayDialog = true },
                borderColor = if (isConnected) BrandGreen.copy(alpha = 0.45f) else BrandAmber.copy(alpha = 0.55f),
                backgroundColor = SurfaceDark.copy(alpha = 0.92f),
                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(32.dp)
                                .clip(RoundedCornerShape(8.dp))
                                .background((if (isConnected) BrandGreen else BrandAmber).copy(alpha = 0.16f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.Router,
                                contentDescription = null,
                                tint = if (isConnected) BrandGreen else BrandAmber,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = profile.activeBaseUrl,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = TextPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = profile.displayStatus,
                                fontSize = 11.sp,
                                color = if (isConnected) BrandGreen else BrandAmber
                            )
                        }
                    }
                    Text(
                        text = "Configure",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = BrandBlueLight
                    )
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            // Sign-In Form Card
            GlassCard(
                modifier = Modifier.fillMaxWidth(),
                borderColor = CardBorder.copy(alpha = 0.7f),
                backgroundColor = CardDark.copy(alpha = 0.95f),
                contentPadding = PaddingValues(18.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                    OutlinedTextField(
                        value = username,
                        onValueChange = {
                            username = it
                            errorMessage = null
                        },
                        label = { Text("Username") },
                        placeholder = { Text("Enter your username") },
                        leadingIcon = {
                            Icon(Icons.Default.Person, contentDescription = null, tint = TextSecondary)
                        },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next),
                        colors = loginTextFieldColors(),
                        modifier = Modifier.fillMaxWidth()
                    )

                    OutlinedTextField(
                        value = password,
                        onValueChange = {
                            password = it
                            errorMessage = null
                        },
                        label = { Text("Password") },
                        placeholder = { Text("Enter password") },
                        leadingIcon = {
                            Icon(Icons.Default.Lock, contentDescription = null, tint = TextSecondary)
                        },
                        trailingIcon = {
                            IconButton(onClick = { showPassword = !showPassword }) {
                                Icon(
                                    imageVector = if (showPassword) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                    contentDescription = if (showPassword) "Hide password" else "Show password",
                                    tint = TextSecondary
                                )
                            }
                        },
                        singleLine = true,
                        visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Password,
                            imeAction = ImeAction.Done
                        ),
                        keyboardActions = KeyboardActions(onDone = { submitLogin() }),
                        colors = loginTextFieldColors(),
                        modifier = Modifier.fillMaxWidth()
                    )

                    // Remember Me Toggle (30 days vs 24h)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(SurfaceDark.copy(alpha = 0.75f))
                            .clickable { rememberMe = !rememberMe }
                            .padding(horizontal = 12.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Keep me signed in (30 days)",
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Medium,
                                color = TextPrimary
                            )
                            Text(
                                text = if (rememberMe) "Long-lived device session" else "Expires in 24 hours",
                                fontSize = 11.sp,
                                color = TextMuted
                            )
                        }
                        Checkbox(
                            checked = rememberMe,
                            onCheckedChange = { rememberMe = it },
                            colors = CheckboxDefaults.colors(
                                checkedColor = BrandBlue,
                                checkmarkColor = Color.White,
                                uncheckedColor = TextMuted
                            )
                        )
                    }

                    errorMessage?.takeIf { it.isNotBlank() }?.let { err ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(BrandRed.copy(alpha = 0.14f))
                                .border(1.dp, BrandRed.copy(alpha = 0.5f), RoundedCornerShape(10.dp))
                                .padding(horizontal = 12.dp, vertical = 9.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(Icons.Default.Warning, contentDescription = null, tint = BrandRed, modifier = Modifier.size(16.dp))
                            Text(err, color = BrandRed, fontSize = 12.sp, fontWeight = FontWeight.Medium)
                        }
                    }

                    Button(
                        onClick = submitLogin,
                        enabled = !isSubmitting,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(50.dp),
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = BrandBlue)
                    ) {
                        if (isSubmitting) {
                            CircularProgressIndicator(
                                color = Color.White,
                                strokeWidth = 2.dp,
                                modifier = Modifier.size(20.dp)
                            )
                            Spacer(modifier = Modifier.width(10.dp))
                            Text("Signing In...", color = Color.White, fontWeight = FontWeight.Bold)
                        } else {
                            Text("Sign In", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
    }

    if (showGatewayDialog) {
        Dialog(onDismissRequest = {
            settingsViewModel.clearTestResult()
            showGatewayDialog = false
        }) {
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = CardDark,
                border = androidx.compose.foundation.BorderStroke(1.dp, CardBorder)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Relay Server Address",
                            fontSize = 16.sp,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary
                        )
                        IconButton(onClick = { showGatewayDialog = false }, modifier = Modifier.size(28.dp)) {
                            Icon(Icons.Default.Close, contentDescription = "Close", tint = TextSecondary)
                        }
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = localHost,
                            onValueChange = { settingsViewModel.setLocalHost(it) },
                            label = { Text("LAN IP / Host") },
                            singleLine = true,
                            colors = loginTextFieldColors(),
                            modifier = Modifier.weight(2f)
                        )
                        OutlinedTextField(
                            value = localPort,
                            onValueChange = { settingsViewModel.setLocalPort(it) },
                            label = { Text("Port") },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            colors = loginTextFieldColors(),
                            modifier = Modifier.weight(1f)
                        )
                    }

                    OutlinedTextField(
                        value = remoteUrl,
                        onValueChange = { settingsViewModel.setRemoteUrl(it) },
                        label = { Text("Remote Web URL (Optional)") },
                        placeholder = { Text("https://home.example.com") },
                        singleLine = true,
                        colors = loginTextFieldColors(),
                        modifier = Modifier.fillMaxWidth()
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        ConnectionMode.entries.forEach { mode ->
                            val selected = connectionMode == mode
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(if (selected) BrandBlue else SurfaceDark)
                                    .clickable { settingsViewModel.setConnectionMode(mode) }
                                    .padding(vertical = 8.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = when (mode) {
                                        ConnectionMode.AUTO -> "Auto"
                                        ConnectionMode.LOCAL_ONLY -> "LAN"
                                        ConnectionMode.REMOTE_ONLY -> "Remote"
                                    },
                                    fontSize = 11.sp,
                                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                    color = if (selected) Color.White else TextSecondary
                                )
                            }
                        }
                    }

                    testResult?.let { res ->
                        val ok = res.startsWith("Success")
                        Text(
                            text = res,
                            fontSize = 12.sp,
                            color = if (ok) BrandGreen else BrandRed,
                            fontWeight = FontWeight.Medium
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        OutlinedButton(
                            onClick = { settingsViewModel.testConnection() },
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            if (isTesting) {
                                CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp)
                            } else {
                                Text("Test Ping", color = BrandBlueLight)
                            }
                        }
                        Button(
                            onClick = {
                                settingsViewModel.saveSettings()
                                showGatewayDialog = false
                            },
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = BrandGreen)
                        ) {
                            Text("Save", color = BgDark, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun loginTextFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = BrandBlueLight,
    unfocusedBorderColor = CardBorder,
    focusedLabelColor = BrandBlueLight,
    unfocusedLabelColor = TextMuted,
    focusedTextColor = TextPrimary,
    unfocusedTextColor = TextPrimary,
    cursorColor = BrandBlueLight
)
