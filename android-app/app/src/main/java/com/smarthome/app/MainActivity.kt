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
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Snackbar
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.smarthome.app.data.model.AuthSessionState
import com.smarthome.app.notifications.SmartHomeNotificationManager
import com.smarthome.app.service.SmartHomeMonitorService
import com.smarthome.app.ui.navigation.BottomNavBar
import com.smarthome.app.ui.navigation.Screen
import com.smarthome.app.ui.screens.*
import com.smarthome.app.ui.theme.BgDark
import com.smarthome.app.ui.theme.BrandBlue
import com.smarthome.app.ui.theme.BrandRed
import com.smarthome.app.ui.theme.CardDark
import com.smarthome.app.ui.theme.SmartHomeTheme
import com.smarthome.app.ui.theme.TextPrimary
import com.smarthome.app.ui.theme.TextSecondary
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
                val homeViewModel: HomeViewModel = viewModel()
                val settingsViewModel: SettingsViewModel = viewModel()
                val authSessionState by homeViewModel.authSessionState.collectAsState()
                val currentUser by homeViewModel.currentUser.collectAsState()
                val targetRoute by pendingNotificationRoute
                val snackbarHostState = remember { SnackbarHostState() }
                var sessionBanner by remember { mutableStateOf<String?>(null) }

                LaunchedEffect(homeViewModel) {
                    launch {
                        homeViewModel.forbiddenEvents.collect { msg ->
                            snackbarHostState.showSnackbar(
                                message = msg,
                                duration = SnackbarDuration.Short
                            )
                        }
                    }
                    launch {
                        homeViewModel.sessionExpiredEvents.collect { reason ->
                            sessionBanner = reason
                        }
                    }
                }

                when (authSessionState) {
                    AuthSessionState.CHECKING -> {
                        Box(
                            modifier = Modifier
                                .fillMaxSize()
                                .background(BgDark),
                            contentAlignment = Alignment.Center
                        ) {
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                CircularProgressIndicator(color = BrandBlue)
                                Text(
                                    text = "Verifying Gateway Session...",
                                    color = TextSecondary,
                                    fontSize = 13.sp
                                )
                            }
                        }
                    }

                    AuthSessionState.UNAUTHENTICATED -> {
                        LoginScreen(
                            homeViewModel = homeViewModel,
                            settingsViewModel = settingsViewModel,
                            sessionMessage = sessionBanner,
                            onClearSessionMessage = { sessionBanner = null }
                        )
                    }

                    AuthSessionState.AUTHENTICATED -> {
                        val navController = rememberNavController()
                        val canManage = currentUser?.canManage == true
                        val isAdmin = currentUser?.isAdmin == true
                        val navBackStackEntry by navController.currentBackStackEntryAsState()
                        val currentRoute = navBackStackEntry?.destination?.route

                        // Enforce strict NavHost route guards for non-manager and non-admin sessions
                        LaunchedEffect(currentRoute, canManage, isAdmin) {
                            val route = currentRoute ?: return@LaunchedEffect
                            val isManagerOnlyRoute = route == Screen.Devices.route ||
                                route.startsWith("node_detail") ||
                                route == Screen.Relays.route ||
                                route == Screen.Sensors.route ||
                                route == Screen.Breaker.route ||
                                route == Screen.EnergyAnalytics.route ||
                                route == Screen.Solar.route ||
                                route == Screen.SolarBill.route ||
                                route == Screen.Alerts.route ||
                                route == Screen.SystemNetwork.route
                            val isAdminOnlyRoute = route == Screen.Users.route
                            if ((!canManage && isManagerOnlyRoute) || (!isAdmin && isAdminOnlyRoute)) {
                                navController.navigate(Screen.Dashboard.route) {
                                    popUpTo(0) { inclusive = true }
                                    launchSingleTop = true
                                }
                            }
                        }

                        LaunchedEffect(targetRoute, canManage) {
                            if (targetRoute != null && !canManage) {
                                pendingNotificationRoute.value = null
                                return@LaunchedEffect
                            }
                            val dest = when (targetRoute) {
                                "breaker" -> Screen.Breaker.route
                                "solar" -> Screen.Solar.route
                                "solar_bill" -> Screen.SolarBill.route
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
                            snackbarHost = {
                                SnackbarHost(hostState = snackbarHostState) { data ->
                                    Snackbar(
                                        snackbarData = data,
                                        containerColor = CardDark,
                                        contentColor = TextPrimary,
                                        actionColor = BrandRed
                                    )
                                }
                            },
                            bottomBar = {
                                BottomNavBar(
                                    navController = navController,
                                    canManage = canManage
                                )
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
                                onNavigateToSolar = {
                                    navController.navigate(Screen.Solar.route)
                                },
                                onNavigateToSolarBill = {
                                    navController.navigate(Screen.SolarBill.route)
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

                        // 9b. Solar System Monitor
                        composable(Screen.Solar.route) {
                            SolarScreen(
                                viewModel = homeViewModel,
                                onNavigateToBillCompare = {
                                    navController.navigate(Screen.SolarBill.route)
                                },
                                onNavigateBack = {
                                    navController.popBackStack()
                                }
                            )
                        }

                        // 9c. Energy Consumption & Bill Compare
                        composable(Screen.SolarBill.route) {
                            SolarBillCompareScreen(
                                viewModel = homeViewModel,
                                onNavigateToSolar = {
                                    navController.navigate(Screen.Solar.route) { launchSingleTop = true }
                                },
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
                                onNavigateToSolar = {
                                    navController.navigate(Screen.Solar.route)
                                },
                                onNavigateToSolarBill = {
                                    navController.navigate(Screen.SolarBill.route)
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
