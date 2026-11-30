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

    @POST("/api/v1/mobile/breaker/switch")
    suspend fun switchBreaker(
        @Body request: BreakerSwitchRequest
    ): Response<BreakerSwitchResponse>

    @GET("/api/v1/automations")
    suspend fun getAutomations(): Response<List<AutomationModel>>

    @POST("/api/v1/automations/{id}/toggle")
    suspend fun toggleAutomation(
        @Path("id") id: String
    ): Response<AutomationToggleResponse>

    @POST("/api/v1/mobile/automations/{id}/trigger")
    suspend fun triggerAutomation(
        @Path("id") id: String
    ): Response<GenericSuccessResponse>

    @POST("/api/v1/relays/batch-room")
    suspend fun batchRoomRelays(
        @Body body: Map<String, String>
    ): Response<GenericSuccessResponse>

    @GET("/api/v1/analytics/energy/history")
    suspend fun getEnergyHistory(
        @Query("range") range: String = "24h",
        @Query("node_id") nodeId: String? = null
    ): Response<EnergyHistoryResponse>

    @GET("/api/v1/analytics/energy/summary")
    suspend fun getEnergySummary(
        @Query("node_id") nodeId: String? = null
    ): Response<EnergySummaryResponse>
}
