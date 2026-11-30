package com.smarthome.app.ui.navigation

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.ui.graphics.vector.ImageVector

sealed class Screen(val route: String, val title: String, val icon: ImageVector) {
    object Dashboard : Screen("dashboard", "Home", Icons.Default.Home)
    object Rooms : Screen("rooms", "Rooms", Icons.Default.MeetingRoom)
    object RoomControl : Screen("room_control/{roomName}", "Room Control", Icons.Default.Tune) {
        fun createRoute(roomName: String) = "room_control/$roomName"
    }
    object Devices : Screen("devices", "Devices", Icons.Default.Devices)
    object Relays : Screen("relays", "Relays & I/O", Icons.Default.ToggleOn)
    object Breaker : Screen("breaker", "Smart Breaker", Icons.Default.Bolt)
    object Automation : Screen("automation", "Automation", Icons.Default.AutoAwesome)
    object FloorPlan : Screen("floor_plan/{roomName}", "Floor Plan", Icons.Default.Layers) {
        fun createRoute(roomName: String) = "floor_plan/$roomName"
    }
    object EnergyAnalytics : Screen("energy_analytics", "Energy Analytics", Icons.Default.ShowChart)
    object Settings : Screen("settings", "Settings", Icons.Default.Settings)
    object SystemNetwork : Screen("system_network", "System & Network", Icons.Default.Router)
}
