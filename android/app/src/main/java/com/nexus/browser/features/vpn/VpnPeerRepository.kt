package com.nexus.browser.features.vpn

import android.content.Context
import com.nexus.browser.core.network.ApiClient
import com.nexus.browser.core.security.SecureStorage
import com.nexus.browser.data.remote.RegisterVpnPeerRequest
import com.nexus.browser.data.remote.VpnPeerRegistrationResponse
import retrofit2.Response

class VpnPeerRepository(context: Context) {

    private val appContext = context.applicationContext
    private val storage = SecureStorage(appContext)
    private val keyManager = VpnKeyManager(appContext)
    private val api = ApiClient.get(appContext)

    suspend fun registerPublicKey(
        serverId: String
    ): Response<VpnPeerRegistrationResponse> {
        require(serverId.isNotBlank()) {
            "VPN server ID is required"
        }

        val deviceId = storage.deviceId()
            ?: error("Device ID is unavailable. Register this device first.")

        val deviceToken = storage.deviceCredential()
            ?: error("Device credential is unavailable. Authorize this device first.")

        val keyPair = keyManager.getOrCreateKeyPair()

        return api.registerVpnPeer(
            serverId = serverId,
            request = RegisterVpnPeerRequest(
                publicKey = keyPair.publicKey
            ),
            deviceId = deviceId,
            deviceToken = deviceToken
        )
    }
}