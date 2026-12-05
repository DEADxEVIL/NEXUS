package com.nexus.browser.core.device

import android.content.Context
import android.os.Build
import com.nexus.browser.BuildConfig
import com.nexus.browser.core.network.ApiClient
import com.nexus.browser.core.security.SecureStorage
import com.nexus.browser.data.remote.DeviceRegistrationRequest
import com.nexus.browser.data.remote.RegisterFcmTokenRequest
import com.google.firebase.messaging.FirebaseMessaging
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlinx.coroutines.suspendCancellableCoroutine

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

    suspend fun registerFcmToken(token: String) {
        if (token.isBlank()) return

        // Keep the token encrypted until both account and device are ready.
        storage.save("pending_fcm_token", token)

        if (storage.accessToken().isNullOrBlank() || !isRegistered()) return

        val response = api.registerFcmToken(
            RegisterFcmTokenRequest(token),
            storage.deviceId() ?: error("Device not registered"),
            storage.deviceCredential() ?: error("Device credential unavailable")
        )

        if (response.isSuccessful) {
            storage.remove("pending_fcm_token")
        } else {
            throw IllegalStateException("FCM token registration failed (${response.code()})")
        }
    }

    suspend fun syncFcmToken() {
        val token = suspendCancellableCoroutine<String> { continuation ->
            FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
                if (!continuation.isActive) return@addOnCompleteListener

                if (task.isSuccessful) {
                    continuation.resume(task.result)
                } else {
                    continuation.resumeWithException(
                        task.exception ?: IllegalStateException("Unable to obtain Firebase token")
                    )
                }
            }
        }

        registerFcmToken(token)
    }

    fun isRegistered(): Boolean {
        return storage.deviceId() != null &&
            storage.deviceCredential() != null
    }
}
