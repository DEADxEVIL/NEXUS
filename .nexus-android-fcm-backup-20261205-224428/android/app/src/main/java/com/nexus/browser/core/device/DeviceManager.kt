package com.nexus.browser.core.device

import android.content.Context
import android.os.Build
import com.nexus.browser.BuildConfig
import com.nexus.browser.core.network.ApiClient
import com.nexus.browser.core.security.SecureStorage
import com.nexus.browser.data.remote.DeviceRegistrationRequest

class DeviceManager(context: Context) {

    private val appContext = context.applicationContext
    private val identity = DeviceIdentity(appContext)
    private val storage = SecureStorage(appContext)
    private val api = ApiClient.get(appContext)

    suspend fun register(activationKey: String) = api.registerDevice(
        DeviceRegistrationRequest(
            installationId = identity.installationId,
            activationKey = activationKey,
            deviceName = "${Build.MANUFACTURER} ${Build.MODEL}",
            manufacturer = Build.MANUFACTURER,
            model = Build.MODEL,
            androidVersion = Build.VERSION.RELEASE,
            appVersion = BuildConfig.VERSION_NAME
        )
    ).also { response ->
        if (response.isSuccessful) {
            response.body()?.let {
                storage.saveDeviceCredential(
                    it.device.id,
                    it.deviceCredential
                )
            }
        }
    }

    suspend fun checkAuthorization() = api.authorization(
        storage.deviceId() ?: error("Device not registered"),
        storage.deviceCredential() ?: error("Device credential unavailable")
    )

    suspend fun sendHeartbeat() = api.heartbeat(
        storage.deviceId() ?: error("Device not registered"),
        storage.deviceCredential() ?: error("Device credential unavailable")
    )

    fun isRegistered(): Boolean {
        return storage.deviceId() != null &&
            storage.deviceCredential() != null
    }
}
