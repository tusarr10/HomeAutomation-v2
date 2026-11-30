package com.smarthome.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.ui.Modifier
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.smarthome.app.ui.navigation.BottomNavBar
import com.smarthome.app.ui.navigation.Screen
import com.smarthome.app.ui.screens.*
import com.smarthome.app.ui.theme.BgDark
import com.smarthome.app.ui.theme.SmartHomeTheme
import com.smarthome.app.viewmodel.HomeViewModel
import com.smarthome.app.viewmodel.SettingsViewModel

class MainActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        setContent {
            SmartHomeTheme {
                val navController = rememberNavController()
                val homeViewModel: HomeViewModel = viewModel()
                val settingsViewModel: SettingsViewModel = viewModel()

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
                                onNavigateToRooms = {
                                    navController.navigate(Screen.Rooms.route)
                                },
                                onNavigateToBreaker = {
                                    navController.navigate(Screen.Breaker.route)
                                },
                                onNavigateToSettings = {
                                    navController.navigate(Screen.Settings.route)
                                },
                                onNavigateToFloorPlan = { roomName ->
                                    navController.navigate(Screen.FloorPlan.createRoute(roomName))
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

                        // 3. Room Control (Detail Appliance list with interior photo)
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
                                onNavigateToFloorPlan = { r ->
                                    navController.navigate(Screen.FloorPlan.createRoute(r))
                                }
                            )
                        }

                        // 4. Devices (ESP Nodes & Hardware Fleet)
                        composable(Screen.Devices.route) {
                            DevicesScreen(
                                viewModel = homeViewModel,
                                onNavigateToRelays = {
                                    navController.navigate(Screen.Relays.route)
                                },
                                onNavigateToBreaker = {
                                    navController.navigate(Screen.Breaker.route)
                                },
                                onNavigateBack = {
                                    navController.popBackStack()
                                }
                            )
                        }

                        // 5. Relays & Actuators (Relays & I/O Control)
                        composable(Screen.Relays.route) {
                            RelaysActuatorsScreen(
                                viewModel = homeViewModel,
                                onNavigateBack = {
                                    navController.popBackStack()
                                }
                            )
                        }

                        // 6. Smart Breaker / Energy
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

                        // 8. Floor Plan (2D Architectural Blueprint)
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
                                }
                            )
                        }

                        // 9. Telemetry & Analytics (Energy Analytics)
                        composable(Screen.EnergyAnalytics.route) {
                            EnergyAnalyticsScreen(
                                viewModel = homeViewModel,
                                onNavigateBack = {
                                    navController.popBackStack()
                                }
                            )
                        }

                        // 10. Settings & Management
                        composable(Screen.Settings.route) {
                            SettingsManagementScreen(
                                onNavigateToSystemNetwork = {
                                    navController.navigate(Screen.SystemNetwork.route)
                                },
                                onNavigateBack = {
                                    navController.popBackStack()
                                }
                            )
                        }

                        // 11. System & Network (LAN IP / WAN URL / TLS configuration)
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
}
