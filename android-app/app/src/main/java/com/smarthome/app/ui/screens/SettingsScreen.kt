package com.smarthome.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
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
import com.smarthome.app.data.model.ConnectionMode
import com.smarthome.app.data.model.ConnectionState
import com.smarthome.app.ui.components.GlassCard
import com.smarthome.app.ui.theme.*
import com.smarthome.app.viewmodel.SettingsViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(
    viewModel: SettingsViewModel,
    onNavigateBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val localHost by viewModel.localHost.collectAsState()
    val localPort by viewModel.localPort.collectAsState()
    val useTlsLocal by viewModel.useTlsLocal.collectAsState()
    val remoteUrl by viewModel.remoteUrl.collectAsState()
    val authToken by viewModel.authToken.collectAsState()
    val connectionMode by viewModel.connectionMode.collectAsState()
    val testResult by viewModel.testResult.collectAsState()
    val isTesting by viewModel.isTesting.collectAsState()
    val currentProfile by viewModel.currentProfile.collectAsState()

    val haptic = LocalHapticFeedback.current
    val scrollState = rememberScrollState()

    val isConnected = currentProfile.connectionState == ConnectionState.CONNECTED_LAN || currentProfile.connectionState == ConnectionState.CONNECTED_REMOTE

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BgDark)
            .verticalScroll(scrollState)
            .padding(16.dp)
    ) {
        // Top Bar
        Row(
            modifier = Modifier.fillMaxWidth(),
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
                text = "Server Connection",
                style = MaterialTheme.typography.headlineMedium,
                color = TextPrimary
            )
        }

        Spacer(modifier = Modifier.height(16.dp))

        // Active Connection Status Banner
        GlassCard(
            modifier = Modifier.fillMaxWidth(),
            borderColor = if (isConnected) BrandGreen.copy(alpha = 0.5f) else BrandAmber.copy(alpha = 0.5f),
            backgroundColor = SurfaceDark
        ) {
            Column {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "ACTIVE CONNECTION ROUTE",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = if (isConnected) BrandGreen else BrandAmber,
                        letterSpacing = 0.5.sp
                    )
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(if (isConnected) BrandGreen.copy(alpha = 0.2f) else BrandAmber.copy(alpha = 0.2f))
                            .padding(horizontal = 8.dp, vertical = 2.dp)
                    ) {
                        Text(
                            text = if (isConnected) "ONLINE" else "DISCONNECTED",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (isConnected) BrandGreen else BrandAmber
                        )
                    }
                }
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = currentProfile.activeBaseUrl,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "Mode: ${currentProfile.connectionMode} • ${currentProfile.displayStatus}",
                    fontSize = 12.sp,
                    color = TextSecondary
                )
            }
        }

        Spacer(modifier = Modifier.height(20.dp))

        // 1. Local Network Settings
        Text(
            text = "Local Network (Edge Gateway)",
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Bold,
            color = TextPrimary
        )
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = "Enter router / server IP (e.g. 192.168.1.2 or 192.168.1.1)",
            fontSize = 12.sp,
            color = TextSecondary
        )
        Spacer(modifier = Modifier.height(8.dp))

        // Quick IP Presets row
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            listOf("192.168.1.2", "192.168.1.1", "127.0.0.1").forEach { ipPreset ->
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .background(if (localHost == ipPreset) BrandBlue else SurfaceDark)
                        .clickable { viewModel.setLocalHost(ipPreset) }
                        .padding(horizontal = 10.dp, vertical = 6.dp)
                ) {
                    Text(
                        text = ipPreset,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (localHost == ipPreset) Color.White else TextSecondary
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(10.dp))

        OutlinedTextField(
            value = localHost,
            onValueChange = { viewModel.setLocalHost(it) },
            label = { Text("Local IP Address") },
            placeholder = { Text("192.168.1.2") },
            modifier = Modifier.fillMaxWidth(),
            colors = customTextFieldColors()
        )

        Spacer(modifier = Modifier.height(10.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            OutlinedTextField(
                value = localPort,
                onValueChange = { viewModel.setLocalPort(it) },
                label = { Text("Port") },
                placeholder = { Text("9200") },
                modifier = Modifier.weight(1f),
                colors = customTextFieldColors()
            )

            Row(
                modifier = Modifier
                    .clip(RoundedCornerShape(12.dp))
                    .background(SurfaceDark)
                    .clickable { viewModel.setUseTlsLocal(!useTlsLocal) }
                    .padding(horizontal = 12.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Checkbox(
                    checked = useTlsLocal,
                    onCheckedChange = { viewModel.setUseTlsLocal(it) },
                    colors = CheckboxDefaults.colors(checkedColor = BrandGreen)
                )
                Text(text = "TLS (9443)", fontSize = 12.sp, color = TextPrimary)
            }
        }

        Spacer(modifier = Modifier.height(20.dp))

        // 2. Remote WAN Web URL
        Text(
            text = "Remote Access (Web URL / WireGuard / Tailscale)",
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Bold,
            color = TextPrimary
        )
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = "Used when away from home Wi-Fi (e.g. https://smarthome.example.com)",
            fontSize = 12.sp,
            color = TextSecondary
        )
        Spacer(modifier = Modifier.height(8.dp))

        OutlinedTextField(
            value = remoteUrl,
            onValueChange = { viewModel.setRemoteUrl(it) },
            label = { Text("Remote Web URL") },
            placeholder = { Text("https://home.yourdomain.com") },
            modifier = Modifier.fillMaxWidth(),
            colors = customTextFieldColors()
        )

        Spacer(modifier = Modifier.height(20.dp))

        // 3. Authentication
        Text(
            text = "Security Token",
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Bold,
            color = TextPrimary
        )
        Spacer(modifier = Modifier.height(8.dp))

        OutlinedTextField(
            value = authToken,
            onValueChange = { viewModel.setAuthToken(it) },
            label = { Text("API Token (Optional)") },
            placeholder = { Text("Bearer token / Server Key") },
            modifier = Modifier.fillMaxWidth(),
            colors = customTextFieldColors()
        )

        Spacer(modifier = Modifier.height(20.dp))

        // 4. Connection Mode Selection
        Text(
            text = "Connection Route Mode",
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Bold,
            color = TextPrimary
        )
        Spacer(modifier = Modifier.height(8.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            ConnectionModeChip(
                label = "Auto Failover",
                selected = connectionMode == ConnectionMode.AUTO,
                onClick = { viewModel.setConnectionMode(ConnectionMode.AUTO) },
                modifier = Modifier.weight(1f)
            )
            ConnectionModeChip(
                label = "LAN Only",
                selected = connectionMode == ConnectionMode.LOCAL_ONLY,
                onClick = { viewModel.setConnectionMode(ConnectionMode.LOCAL_ONLY) },
                modifier = Modifier.weight(1f)
            )
            ConnectionModeChip(
                label = "Remote Only",
                selected = connectionMode == ConnectionMode.REMOTE_ONLY,
                onClick = { viewModel.setConnectionMode(ConnectionMode.REMOTE_ONLY) },
                modifier = Modifier.weight(1f)
            )
        }

        Spacer(modifier = Modifier.height(24.dp))

        // Test Result Banner
        testResult?.let { result ->
            val isSuccess = result.startsWith("Success")
            GlassCard(
                modifier = Modifier.fillMaxWidth(),
                borderColor = if (isSuccess) BrandGreen else BrandRed,
                backgroundColor = if (isSuccess) BrandGreenGlow else BrandRed.copy(alpha = 0.15f),
                contentPadding = PaddingValues(12.dp)
            ) {
                Text(
                    text = result,
                    fontSize = 13.sp,
                    color = if (isSuccess) BrandGreen else BrandRed,
                    fontWeight = FontWeight.Medium
                )
            }
            Spacer(modifier = Modifier.height(16.dp))
        }

        // Action Buttons
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            OutlinedButton(
                onClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    viewModel.testConnection()
                },
                modifier = Modifier.weight(1f).height(50.dp),
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.outlinedButtonColors(contentColor = BrandBlue)
            ) {
                if (isTesting) {
                    CircularProgressIndicator(modifier = Modifier.size(20.dp), color = BrandBlue)
                } else {
                    Text("Test Ping")
                }
            }

            Button(
                onClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    viewModel.saveSettings()
                    onNavigateBack()
                },
                modifier = Modifier.weight(1f).height(50.dp),
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(containerColor = BrandGreen)
            ) {
                Text("Save & Connect", color = BgDark, fontWeight = FontWeight.Bold)
            }
        }

        Spacer(modifier = Modifier.height(80.dp))
    }
}

@Composable
private fun ConnectionModeChip(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .background(if (selected) BrandBlue else SurfaceDark)
            .clickable(onClick = onClick)
            .padding(vertical = 10.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = label,
            fontSize = 12.sp,
            color = if (selected) Color.White else TextSecondary,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium
        )
    }
}

@Composable
private fun customTextFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = BrandGreen,
    unfocusedBorderColor = CardBorder,
    focusedLabelColor = BrandGreen,
    unfocusedLabelColor = TextMuted,
    focusedTextColor = TextPrimary,
    unfocusedTextColor = TextPrimary,
    cursorColor = BrandGreen
)
