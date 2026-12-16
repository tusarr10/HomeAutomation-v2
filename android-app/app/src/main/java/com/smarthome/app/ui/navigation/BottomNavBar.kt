package com.smarthome.app.ui.navigation

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Home
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavController
import androidx.navigation.compose.currentBackStackEntryAsState
import com.smarthome.app.ui.theme.*

@Composable
fun BottomNavBar(
    navController: NavController,
    canManage: Boolean = true,
    modifier: Modifier = Modifier
) {
    val items = if (canManage) {
        listOf(
            Screen.Dashboard,
            Screen.Rooms,
            Screen.Devices,
            Screen.Automation,
            Screen.Settings
        )
    } else {
        // Family Member / Guest / Viewer: clean Home, Scenes & Account tabs only
        listOf(
            Screen.Dashboard,
            Screen.Automation,
            Screen.Settings
        )
    }

    val navBackStackEntry = navController.currentBackStackEntryAsState()
    val currentRoute = navBackStackEntry.value?.destination?.route

    // Hide on full-screen blueprint
    if (currentRoute?.startsWith("floor_plan") == true) return

    Column(
        modifier = modifier
            .fillMaxWidth()
            .background(SurfaceDark)
            .navigationBarsPadding()
    ) {
        HorizontalDivider(color = CardBorder.copy(alpha = 0.5f), thickness = 1.dp)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(62.dp)
                .padding(horizontal = 6.dp),
            horizontalArrangement = Arrangement.SpaceAround,
            verticalAlignment = Alignment.CenterVertically
        ) {
            items.forEach { screen ->
                val isSelected = when (screen) {
                    Screen.Dashboard -> currentRoute == Screen.Dashboard.route ||
                        (!canManage && (currentRoute == Screen.Rooms.route || currentRoute?.startsWith("room_control") == true))
                    Screen.Rooms -> currentRoute == Screen.Rooms.route || currentRoute?.startsWith("room_control") == true
                    Screen.Devices -> currentRoute == Screen.Devices.route || currentRoute == Screen.Relays.route || currentRoute == Screen.Sensors.route || currentRoute?.startsWith("node_detail") == true
                    Screen.Automation -> currentRoute == Screen.Automation.route
                    Screen.Settings -> currentRoute == Screen.Settings.route || currentRoute == Screen.Users.route || currentRoute == Screen.SystemNetwork.route || currentRoute == Screen.Breaker.route || currentRoute == Screen.EnergyAnalytics.route
                    else -> currentRoute == screen.route
                }
                val itemTitle = if (!canManage && screen == Screen.Automation) {
                    "Scenes"
                } else if (!canManage && screen == Screen.Settings) {
                    "Account"
                } else {
                    screen.title
                }
                val itemIcon = if (!canManage && screen == Screen.Settings) {
                    Icons.Default.AccountCircle
                } else {
                    screen.icon
                }

                Column(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(14.dp))
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null
                        ) {
                            if (screen == Screen.Dashboard) {
                                val popped = navController.popBackStack(Screen.Dashboard.route, inclusive = false)
                                if (!popped) {
                                    navController.navigate(Screen.Dashboard.route) {
                                        launchSingleTop = true
                                    }
                                }
                            } else {
                                navController.navigate(screen.route) {
                                    popUpTo(Screen.Dashboard.route) {
                                        inclusive = false
                                    }
                                    launchSingleTop = true
                                }
                            }
                        }
                        .padding(vertical = 6.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center
                ) {
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(12.dp))
                            .background(if (isSelected) BrandBlue.copy(alpha = 0.18f) else Color.Transparent)
                            .padding(horizontal = 12.dp, vertical = 4.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = itemIcon,
                            contentDescription = itemTitle,
                            tint = if (isSelected) BrandBlueLight else TextMuted,
                            modifier = Modifier.size(21.dp)
                        )
                    }
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = itemTitle,
                        color = if (isSelected) BrandBlueLight else TextMuted,
                        fontSize = 10.sp,
                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium
                    )
                }
            }
        }
    }
}
