package com.nexus.browser.data.remote

import com.google.gson.annotations.SerializedName
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.POST
import retrofit2.http.Path

data class AuthRequest(
    val email: String,
    val password: String,
    val displayName: String? = null
)

data class RefreshRequest(
    val refreshToken: String
)

data class AuthUser(
    val id: String,
    val email: String,
    val displayName: String? = null
)

data class AuthResponse(
    val accessToken: String,
    val refreshToken: String,
    val tokenType: String,
    val expiresIn: Int,
    val user: AuthUser
)

data class DeviceRegistrationRequest(
    val installationId: String,
    val activationKey: String,
    val deviceName: String? = null,
    val manufacturer: String? = null,
    val model: String? = null,
    val androidVersion: String? = null,
    val appVersion: String? = null
)

data class RegisteredDevice(
    val id: String,
    val status: String
)

data class DeviceRegistrationResponse(
    val message: String,
    val device: RegisteredDevice,
    val deviceCredential: String,
    val authorized: Boolean
)

data class DeviceAuthorizationResponse(
    val authorized: Boolean,
    val deviceId: String,
    val status: String,
    val message: String
)

data class RegisterFcmTokenRequest(
    val token: String,
    val platform: String = "android"
)

data class HeartbeatResponse(
    val success: Boolean,
    val lastOnlineAt: String?
)

data class VpnServerSummary(
    val id: String,
    val name: String,
    val country: String,
    val city: String
)

data class RegisterVpnPeerRequest(
    val publicKey: String
)

data class VpnPeerInfo(
    val id: String,
    val status: String,
    val assignedAddress: String?
)

data class VpnPeerRegistrationResponse(
    val message: String,
    val peer: VpnPeerInfo
)

interface NexusApi {

    @POST("auth/register")
    suspend fun register(
        @Body request: AuthRequest
    ): Response<AuthResponse>

    @POST("auth/login")
    suspend fun login(
        @Body request: AuthRequest
    ): Response<AuthResponse>

    @POST("auth/refresh")
    suspend fun refresh(
        @Body request: RefreshRequest
    ): Response<AuthResponse>

    @POST("auth/logout")
    suspend fun logout(@Body request: RefreshRequest): Response<Map<String, String>>

    @GET("auth/me")
    suspend fun me(): Response<Map<String, Any>>

    @POST("devices/register")
    suspend fun registerDevice(
        @Body request: DeviceRegistrationRequest
    ): Response<DeviceRegistrationResponse>

    @GET("devices/me")
    suspend fun myDevice(
        @Header("X-Device-Id") deviceId: String,
        @Header("X-Device-Token") deviceToken: String
    ): Response<Map<String, Any>>

    @GET("devices/authorization")
    suspend fun authorization(
        @Header("X-Device-Id") deviceId: String,
        @Header("X-Device-Token") deviceToken: String
    ): Response<DeviceAuthorizationResponse>

    @POST("devices/heartbeat")
    suspend fun heartbeat(
        @Header("X-Device-Id") deviceId: String,
        @Header("X-Device-Token") deviceToken: String
    ): Response<HeartbeatResponse>

    @POST("devices/fcm-token")
    suspend fun registerFcmToken(
        @Body request: RegisterFcmTokenRequest,
        @Header("X-Device-Id") deviceId: String,
        @Header("X-Device-Token") deviceToken: String
    ): Response<Map<String, Any>>

    @POST("devices/credential/renew")
    suspend fun renewCredential(
        @Header("X-Device-Id") deviceId: String,
        @Header("X-Device-Token") deviceToken: String
    ): Response<Map<String, String>>

    @GET("vpn/servers")
    suspend fun vpnServers(
        @Header("X-Device-Id") deviceId: String,
        @Header("X-Device-Token") deviceToken: String
    ): Response<List<VpnServerSummary>>

    @POST("vpn/servers/{serverId}/peer")
    suspend fun registerVpnPeer(
        @Path("serverId") serverId: String,
        @Body request: RegisterVpnPeerRequest,
        @Header("X-Device-Id") deviceId: String,
        @Header("X-Device-Token") deviceToken: String
    ): Response<VpnPeerRegistrationResponse>
}