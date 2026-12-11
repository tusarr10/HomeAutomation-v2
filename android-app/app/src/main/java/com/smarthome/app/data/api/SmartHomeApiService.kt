package com.smarthome.app.data.api

import com.smarthome.app.data.model.*
import retrofit2.Response
import retrofit2.http.*

interface SmartHomeApiService {

    @POST("/api/v1/mobile/login")
    suspend fun login(
        @Body request: MobileLoginRequest
    ): Response<MobileLoginResponse>

    @GET("/api/v1/mobile/status")
    suspend fun getStatus(): Response<MobileStatusResponse>

    @GET("/api/v1/mobile/bootstrap")
    suspend fun getBootstrap(): Response<BootstrapResponse>

    // Full Fleet, Relays, Homes & Rooms (contains real SQLite room assignments, home_name, firmware, MAC)
    @GET("/api/v1/nodes")
    suspend fun getNodesFull(): Response<List<NodeModel>>

    @GET("/api/v1/relays")
    suspend fun getRelaysFull(): Response<List<RelayModel>>

    @GET("/api/v1/homes")
    suspend fun getHomes(): Response<HomesListResponse>

    @POST("/api/v1/homes")
    suspend fun createHome(@Body request: CreateHomeRequest): Response<HomeModel>

    @PUT("/api/v1/homes/{homeId}")
    suspend fun updateHome(
        @Path("homeId") homeId: Int,
        @Body request: CreateHomeRequest
    ): Response<GenericSuccessResponse>

    @DELETE("/api/v1/homes/{homeId}")
    suspend fun deleteHome(@Path("homeId") homeId: Int): Response<GenericSuccessResponse>

    @GET("/api/v1/rooms")
    suspend fun getRooms(): Response<RoomsListResponse>

    @POST("/api/v1/homes/{homeId}/rooms")
    suspend fun createRoom(
        @Path("homeId") homeId: Int,
        @Body request: CreateRoomRequest
    ): Response<GenericSuccessResponse>

    @PUT("/api/v1/rooms/{roomId}")
    suspend fun updateRoom(
        @Path("roomId") roomId: Int,
        @Body request: CreateRoomRequest
    ): Response<GenericSuccessResponse>

    @DELETE("/api/v1/rooms/{roomId}")
    suspend fun deleteRoom(@Path("roomId") roomId: Int): Response<GenericSuccessResponse>

    @POST("/api/v1/rooms/{roomId}/assign-devices")
    suspend fun assignRoomDevices(
        @Path("roomId") roomId: Int,
        @Body request: AssignRoomDevicesRequest
    ): Response<GenericSuccessResponse>

    @POST("/api/v1/rooms/{roomId}/layout")
    suspend fun saveRoomLayout(
        @Path("roomId") roomId: Int,
        @Body request: kotlinx.serialization.json.JsonObject
    ): Response<SaveRoomLayoutResponse>

    @POST("/api/v1/relays/{nodeId}/{channelId}/advanced-config")
    suspend fun updateRelayAdvancedConfig(
        @Path("nodeId") nodeId: String,
        @Path("channelId") channelId: Int,
        @Body request: RelayAdvancedConfigRequest
    ): Response<GenericSuccessResponse>

    // Node Configuration & Hardware Controls
    @PUT("/api/v1/nodes/{nodeId}/settings")
    suspend fun updateNodeSettings(
        @Path("nodeId") nodeId: String,
        @Body request: UpdateNodeSettingsRequest
    ): Response<NodeActionResponse>

    @POST("/api/v1/nodes/{nodeId}/assign")
    suspend fun assignNodeToRoom(
        @Path("nodeId") nodeId: String,
        @Body request: AssignNodeRequest
    ): Response<NodeActionResponse>

    @POST("/api/v1/nodes/{nodeId}/ping")
    suspend fun pingNode(
        @Path("nodeId") nodeId: String
    ): Response<NodeActionResponse>

    @POST("/api/v1/nodes/{nodeId}/sync-pins")
    suspend fun syncNodePins(
        @Path("nodeId") nodeId: String
    ): Response<NodeActionResponse>

    @POST("/api/v1/nodes/{nodeId}/pair")
    suspend fun pairNode(
        @Path("nodeId") nodeId: String
    ): Response<NodeActionResponse>

    @POST("/api/v1/nodes/{nodeId}/unpair")
    suspend fun unpairNode(
        @Path("nodeId") nodeId: String
    ): Response<NodeActionResponse>

    @POST("/api/v1/nodes/{nodeId}/reboot")
    suspend fun rebootNode(
        @Path("nodeId") nodeId: String
    ): Response<NodeActionResponse>

    @GET("/api/v1/nodes/{nodeId}/logs")
    suspend fun getNodeLogs(
        @Path("nodeId") nodeId: String
    ): Response<List<NodeLogEntry>>

    @GET("/api/v1/nodes/{nodeId}/i2c/scan")
    suspend fun scanNodeI2c(
        @Path("nodeId") nodeId: String
    ): Response<I2cScanResponse>

    @POST("/api/v1/nodes/{nodeId}/i2c/auto-channels")
    suspend fun provisionNodeI2cChannels(
        @Path("nodeId") nodeId: String
    ): Response<NodeActionResponse>

    @POST("/api/v1/mobile/relays/{nodeId}/{channelId}/toggle")
    suspend fun toggleRelay(
        @Path("nodeId") nodeId: String,
        @Path("channelId") channelId: Int,
        @Body request: RelayToggleRequest = RelayToggleRequest()
    ): Response<RelayToggleResponse>

    @POST("/api/v1/mobile/relays/{nodeId}/{channelId}/state")
    suspend fun setRelayState(
        @Path("nodeId") nodeId: String,
        @Path("channelId") channelId: Int,
        @Body request: RelayToggleRequest
    ): Response<RelayToggleResponse>

    @POST("/api/v1/relays/batch-room")
    suspend fun batchRoomRelays(
        @Body body: BatchRoomRequest
    ): Response<GenericSuccessResponse>

    @POST("/api/v1/relays/batch-home")
    suspend fun batchHomeRelays(
        @Body body: BatchHomeRequest
    ): Response<GenericSuccessResponse>

    @GET("/api/v1/breaker")
    suspend fun getBreakerFull(): Response<BreakerFullResponse>

    @POST("/api/v1/mobile/breaker/switch")
    suspend fun switchBreaker(
        @Body request: BreakerSwitchRequest
    ): Response<BreakerSwitchResponse>

    @POST("/api/v1/breaker/control")
    suspend fun controlBreakerDp(
        @Body request: BreakerDpRequest
    ): Response<GenericSuccessResponse>

    @POST("/api/v1/breaker/refresh")
    suspend fun refreshBreaker(): Response<GenericSuccessResponse>

    @GET("/api/v1/automations")
    suspend fun getAutomations(): Response<List<AutomationModel>>

    @POST("/api/v1/automations")
    suspend fun createAutomation(
        @Body request: CreateAutomationRequest
    ): Response<AutomationModel>

    @POST("/api/v1/automations/{id}/toggle")
    suspend fun toggleAutomation(
        @Path("id") id: String
    ): Response<AutomationToggleResponse>

    @DELETE("/api/v1/automations/{id}")
    suspend fun deleteAutomation(
        @Path("id") id: String
    ): Response<GenericSuccessResponse>

    @POST("/api/v1/mobile/automations/{id}/trigger")
    suspend fun triggerAutomation(
        @Path("id") id: String
    ): Response<GenericSuccessResponse>

    // Scheduled / Pending Tasks Queue
    @GET("/api/v1/tasks")
    suspend fun getTasks(): Response<TasksListResponse>

    @POST("/api/v1/tasks")
    suspend fun createTask(
        @Body request: CreateScheduledTaskRequest
    ): Response<CreateTaskResponse>

    @POST("/api/v1/tasks/{id}/run")
    suspend fun runTaskNow(
        @Path("id") id: Long
    ): Response<GenericSuccessResponse>

    @DELETE("/api/v1/tasks/{id}")
    suspend fun deleteTask(
        @Path("id") id: Long
    ): Response<GenericSuccessResponse>

    @DELETE("/api/v1/tasks/clear")
    suspend fun clearTasks(): Response<GenericSuccessResponse>

    @GET("/api/v1/analytics/energy/history")
    suspend fun getEnergyHistory(
        @Query("range") range: String = "24h",
        @Query("node_id") nodeId: String? = null
    ): Response<EnergyHistoryResponse>

    @GET("/api/v1/analytics/energy/summary")
    suspend fun getEnergySummary(
        @Query("node_id") nodeId: String? = null
    ): Response<EnergySummaryResponse>

    @GET("/api/v1/admin/users")
    suspend fun getUsers(): Response<UsersListResponse>

    @POST("/api/v1/nodes/batch-ping")
    suspend fun batchPingNodes(): Response<GenericSuccessResponse>

    // System Notifications Two-Way Sync
    @GET("/api/v1/system/notifications")
    suspend fun getSystemNotifications(): Response<List<ServerNotificationEvent>>

    @GET("/api/v1/system/notifications/unread-count")
    suspend fun getSystemUnreadCount(): Response<UnreadCountResponse>

    @POST("/api/v1/system/notifications/mark-read")
    suspend fun markSystemNotificationsRead(): Response<GenericSuccessResponse>

    @DELETE("/api/v1/system/notifications")
    suspend fun clearSystemNotifications(): Response<GenericSuccessResponse>

    @DELETE("/api/v1/system/notifications/{id}")
    suspend fun deleteSystemNotification(@Path("id") id: String): Response<GenericSuccessResponse>
}
