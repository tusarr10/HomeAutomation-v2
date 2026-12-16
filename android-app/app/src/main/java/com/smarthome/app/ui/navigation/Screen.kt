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
    object Devices : Screen("devices", "Devices", Icons.Default.Memory)
    object NodeDetail : Screen("node_detail/{nodeId}", "Node Config", Icons.Default.Memory) {
        fun createRoute(nodeId: String) = "node_detail/$nodeId"
    }
    object Relays : Screen("relays", "Relays & I/O", Icons.Default.ToggleOn)
    object Breaker : Screen("breaker", "Smart Breaker", Icons.Default.Bolt)
    object Sensors : Screen("sensors", "Sensors", Icons.Default.Sensors)
    object Automation : Screen("automation", "Auto", Icons.Default.AutoAwesome)
    object FloorPlan : Screen("floor_plan/{roomName}", "Floor Plan", Icons.Default.Layers) {
        fun createRoute(roomName: String) = "floor_plan/$roomName"
    }
    object EnergyAnalytics : Screen("energy_analytics", "Energy Analytics", Icons.Default.ShowChart)
    object Solar : Screen("solar", "Solar System", Icons.Default.WbSunny)
    object SolarBill : Screen("solar_bill", "Energy & Bill Compare", Icons.Default.CompareArrows)
    object Alerts : Screen("alerts", "Power & Node Alerts", Icons.Default.NotificationsActive)
    object Settings : Screen("settings", "More", Icons.Default.MoreHoriz)
    object Users : Screen("users", "Users & RBAC", Icons.Default.Group)
    object SystemNetwork : Screen("system_network", "System & Network", Icons.Default.Router)
}
