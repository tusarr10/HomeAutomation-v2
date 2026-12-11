package com.smarthome.app

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.Modifier
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.smarthome.app.notifications.SmartHomeNotificationManager
import com.smarthome.app.service.SmartHomeMonitorService
import com.smarthome.app.ui.navigation.BottomNavBar
import com.smarthome.app.ui.navigation.Screen
import com.smarthome.app.ui.screens.*
import com.smarthome.app.ui.theme.BgDark
import com.smarthome.app.ui.theme.SmartHomeTheme
import com.smarthome.app.viewmodel.HomeViewModel
import com.smarthome.app.viewmodel.SettingsViewModel
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {

    private val pendingNotificationRoute = mutableStateOf<String?>(null)

    private val requestNotificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            lifecycleScope.launch {
                val bgEnabled = SmartHomeApplication.instance.settingsRepository.backgroundMonitorEnabledFlow.first()
                if (bgEnabled) {
                    SmartHomeMonitorService.start(this@MainActivity)
                }
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        pendingNotificationRoute.value = intent?.getStringExtra(SmartHomeNotificationManager.EXTRA_TARGET_ROUTE)
        ensureNotificationPermissionAndMonitor()

        setContent {
            SmartHomeTheme {
                val navController = rememberNavController()
                val homeViewModel: HomeViewModel = viewModel()
                val settingsViewModel: SettingsViewModel = viewModel()
                val targetRoute by pendingNotificationRoute

                LaunchedEffect(targetRoute) {
                    val dest = when (targetRoute) {
                        "breaker" -> Screen.Breaker.route
                        "devices" -> Screen.Devices.route
                        "alerts" -> Screen.Alerts.route
                        else -> null
                    }
                    if (dest != null) {
                        navController.navigate(dest) { launchSingleTop = true }
                        pendingNotificationRoute.value = null
                    }
                }

                Scaffold(
                    modifier = Modifier.fillMaxSize(),
                    containerColor = BgDark,
                    bottomBar = {
                        BottomNavBar(navController = navController)
                    }
                ) { innerPadding ->
                    NavHost(
                        navController = navController,
                        startDestination = Screen.Dashboard.route,
                        modifier = Modifier.padding(innerPadding)
                    ) {
                        // 1. Dashboard (Home)
                        composable(Screen.Dashboard.route) {
                            DashboardScreen(
                                viewModel = homeViewModel,
                                settingsViewModel = settingsViewModel,
                                onNavigateToRooms = {
                                    navController.navigate(Screen.Rooms.route)
                                },
                                onNavigateToBreaker = {
                                    navController.navigate(Screen.Breaker.route)
                                },
                                onNavigateToAnalytics = {
                                    navController.navigate(Screen.EnergyAnalytics.route)
                                },
                                onNavigateToSettings = {
                                    navController.navigate(Screen.Settings.route)
                                },
                                onNavigateToSystemNetwork = {
                                    navController.navigate(Screen.SystemNetwork.route)
                                },
                                onNavigateToAlerts = {
                                    navController.navigate(Screen.Alerts.route)
                                },
                                onNavigateToFloorPlan = { roomName ->
                                    navController.navigate(Screen.FloorPlan.createRoute(roomName))
                                },
                                onNavigateToRoomControl = { roomName ->
                                    navController.navigate(Screen.RoomControl.createRoute(roomName))
                                }
                            )
                        }

                        // 2. Rooms & Homes
                        composable(Screen.Rooms.route) {
                            RoomsScreen(
                                viewModel = homeViewModel,
                                onSelectRoom = { roomName ->
                                    navController.navigate(Screen.RoomControl.createRoute(roomName))
                                },
                                onNavigateBack = {
                                    navController.popBackStack()
                                }
                            )
                        }

                        // 3. Room Control
                        composable(
                            route = Screen.RoomControl.route,
                            arguments = listOf(navArgument("roomName") { type = NavType.StringType })
                        ) { backStackEntry ->
                            val roomName = backStackEntry.arguments?.getString("roomName") ?: "Living Room"
                            RoomControlScreen(
                                roomName = roomName,
                                viewModel = homeViewModel,
                                onNavigateBack = {
                                    navController.popBackStack()
                                },
                                onNavigateToNodeDetail = { nid ->
                                    navController.navigate(Screen.NodeDetail.createRoute(nid))
                                },
                                onNavigateToFloorPlan = { r ->
                                    navController.navigate(Screen.FloorPlan.createRoute(r))
                                }
                            )
                        }

                        // 4. Devices (ESP Nodes & Smart Breaker)
                        composable(Screen.Devices.route) {
                            DevicesScreen(
                                viewModel = homeViewModel,
                                onNavigateToNodeDetail = { nid ->
                                    navController.navigate(Screen.NodeDetail.createRoute(nid))
                                },
                                onNavigateToRelays = {
                                    navController.navigate(Screen.Relays.route)
                                },
                                onNavigateToSensors = {
                                    navController.navigate(Screen.Sensors.route)
                                },
                                onNavigateToBreaker = {
                                    navController.navigate(Screen.Breaker.route)
                                },
                                onNavigateBack = {
                                    navController.popBackStack()
                                }
                            )
                        }

                        // 4b. Node Configuration & Diagnostics Detail
                        composable(
                            route = Screen.NodeDetail.route,
                            arguments = listOf(navArgument("nodeId") { type = NavType.StringType })
                        ) { backStackEntry ->
                            val nodeId = backStackEntry.arguments?.getString("nodeId") ?: ""
                            NodeDetailScreen(
                                nodeId = nodeId,
                                viewModel = homeViewModel,
                                onNavigateBack = {
                                    navController.popBackStack()
                                }
                            )
                        }

                        // 5. Relays & Actuators
                        composable(Screen.Relays.route) {
                            RelaysActuatorsScreen(
                                viewModel = homeViewModel,
                                onNavigateBack = {
                                    navController.popBackStack()
                                }
                            )
                        }

                        // 5b. Sensors & Telemetry
                        composable(Screen.Sensors.route) {
                            SensorsScreen(
                                viewModel = homeViewModel,
                                onNavigateBack = {
                                    navController.popBackStack()
                                }
                            )
                        }

                        // 6. Smart Breaker / Protection
                        composable(Screen.Breaker.route) {
                            BreakerScreen(
                                viewModel = homeViewModel,
                                onNavigateToAnalytics = {
                                    navController.navigate(Screen.EnergyAnalytics.route)
                                },
                                onNavigateBack = {
                                    navController.popBackStack()
                                }
                            )
                        }

                        // 7. Automation & Scenes
                        composable(Screen.Automation.route) {
                            AutomationScreen(
                                viewModel = homeViewModel,
                                onNavigateBack = {
                                    navController.popBackStack()
                                }
                            )
                        }

                        // 8. Floor Plan (2D Blueprint & 3D View)
                        composable(
                            route = Screen.FloorPlan.route,
                            arguments = listOf(navArgument("roomName") { type = NavType.StringType })
                        ) { backStackEntry ->
                            val roomName = backStackEntry.arguments?.getString("roomName") ?: "Living Room"
                            FloorPlanScreen(
                                roomName = roomName,
                                viewModel = homeViewModel,
                                onNavigateBack = {
                                    navController.popBackStack()
                                },
                                onNavigateToDevices = {
                                    navController.navigate(Screen.Devices.route)
                                }
                            )
                        }

                        // 9. Energy Analytics
                        composable(Screen.EnergyAnalytics.route) {
                            EnergyAnalyticsScreen(
                                viewModel = homeViewModel,
                                onNavigateBack = {
                                    navController.popBackStack()
                                }
                            )
                        }

                        // 10. Settings & Management (More Hub)
                        composable(Screen.Settings.route) {
                            SettingsManagementScreen(
                                viewModel = homeViewModel,
                                onNavigateToRooms = {
                                    navController.navigate(Screen.Rooms.route)
                                },
                                onNavigateToBreaker = {
                                    navController.navigate(Screen.Breaker.route)
                                },
                                onNavigateToAnalytics = {
                                    navController.navigate(Screen.EnergyAnalytics.route)
                                },
                                onNavigateToSensors = {
                                    navController.navigate(Screen.Sensors.route)
                                },
                                onNavigateToRelays = {
                                    navController.navigate(Screen.Relays.route)
                                },
                                onNavigateToUsers = {
                                    navController.navigate(Screen.Users.route)
                                },
                                onNavigateToAlerts = {
                                    navController.navigate(Screen.Alerts.route)
                                },
                                onNavigateToSystemNetwork = {
                                    navController.navigate(Screen.SystemNetwork.route)
                                },
                                onNavigateBack = {
                                    navController.popBackStack()
                                }
                            )
                        }

                        // Alerts & Push Notification Center
                        composable(Screen.Alerts.route) {
                            AlertsScreen(
                                viewModel = homeViewModel,
                                onNavigateToBreaker = {
                                    navController.navigate(Screen.Breaker.route)
                                },
                                onNavigateToDevices = {
                                    navController.navigate(Screen.Devices.route)
                                },
                                onNavigateBack = {
                                    navController.popBackStack()
                                }
                            )
                        }

                        // 11. Users & RBAC
                        composable(Screen.Users.route) {
                            UsersScreen(
                                viewModel = homeViewModel,
                                onNavigateBack = {
                                    navController.popBackStack()
                                }
                            )
                        }

                        // 12. System & Network (IP / Port / Web URL / Token)
                        composable(Screen.SystemNetwork.route) {
                            SettingsScreen(
                                viewModel = settingsViewModel,
                                onNavigateBack = {
                                    navController.popBackStack()
                                }
                            )
                        }
                    }
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val route = intent.getStringExtra(SmartHomeNotificationManager.EXTRA_TARGET_ROUTE)
        if (!route.isNullOrBlank()) {
            pendingNotificationRoute.value = route
        }
    }

    private fun ensureNotificationPermissionAndMonitor() {
        val startMonitorIfEnabled: () -> Unit = {
            lifecycleScope.launch {
                val bgEnabled = SmartHomeApplication.instance.settingsRepository.backgroundMonitorEnabledFlow.first()
                if (bgEnabled) {
                    SmartHomeMonitorService.start(this@MainActivity)
                }
            }
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (granted) {
                startMonitorIfEnabled()
            } else {
                requestNotificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        } else {
            startMonitorIfEnabled()
        }
    }
}
