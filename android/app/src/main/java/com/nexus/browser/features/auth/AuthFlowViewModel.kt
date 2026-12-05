package com.nexus.browser.features.auth

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.nexus.browser.core.device.DeviceManager
import com.nexus.browser.core.network.ApiClient
import com.nexus.browser.core.security.SecureStorage
import com.nexus.browser.data.remote.AuthRequest
import com.nexus.browser.data.remote.RefreshRequest
import kotlinx.coroutines.launch
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

enum class NexusStage {
    LOGIN,
    REGISTER,
    ACTIVATION,
    CHECKING,
    WAITING_APPROVAL,
    BLOCKED,
    READY
}

data class AuthFlowState(
    val stage: NexusStage = NexusStage.CHECKING,
    val loading: Boolean = false,
    val message: String? = null,
    val error: String? = null,
    val email: String = "",
    val deviceStatus: String? = null
)

class AuthFlowViewModel(application: Application) :
    AndroidViewModel(application) {

    private val context = application.applicationContext
    private val api = ApiClient.get(context)
    private val storage = SecureStorage(context)
    private val deviceManager = DeviceManager(context)

    var state by mutableStateOf(AuthFlowState())
        private set

    init {
        restoreSession()
    }

    private fun apiErrorMessage(
        response: retrofit2.Response<*>,
        fallback: String
    ): String {
        val raw = response.errorBody()?.string()
        val serverMessage = try {
            val value = org.json.JSONObject(raw ?: "").opt("message")
            when (value) {
                is org.json.JSONArray -> (0 until value.length())
                    .mapNotNull { index -> value.optString(index).takeIf { it.isNotBlank() } }
                    .joinToString("; ")
                is String -> value
                else -> ""
            }
        } catch (_: Exception) {
            ""
        }
        return serverMessage.ifBlank { "$fallback (${response.code()})" }
    }
    private fun update(
        transform: AuthFlowState.() -> AuthFlowState
    ) {
        state = state.transform()
    }

    private fun restoreSession() {
        if (storage.accessToken() == null) {
            update { copy(stage = NexusStage.LOGIN) }
            return
        }

        if (!deviceManager.isRegistered()) {
            update { copy(stage = NexusStage.ACTIVATION) }
            return
        }

        update { copy(stage = NexusStage.CHECKING) }

        viewModelScope.launch {
            try {
                val response = deviceManager.checkAuthorization()

                if (response.isSuccessful) {
                    val result = response.body()
                    update {
                        copy(
                            stage = if (result?.authorized == true) {
                                NexusStage.READY
                            } else {
                                stageFromStatus(result?.status)
                            },
                            deviceStatus = result?.status,
                            message = result?.message
                        )
                    }

                    if (result?.authorized == true) {
                        try {
                            deviceManager.syncFcmToken()
                        } catch (_: Exception) {
                            // Push registration is best-effort; auth must remain usable.
                        }
                    }
                } else if (response.code() == 401) {
                    val sessionExpired = storage.accessToken() == null
                    update {
                        copy(
                            stage = if (sessionExpired) {
                                NexusStage.LOGIN
                            } else {
                                NexusStage.ACTIVATION
                            },
                            error = if (sessionExpired) {
                                "Your session has expired. Please log in again."
                            } else {
                                "Device credentials are no longer valid. Contact support."
                            }
                        )
                    }
                } else {
                    update {
                        copy(
                            stage = NexusStage.CHECKING,
                            error = "Unable to verify device authorization. Check your connection."
                        )
                    }
                }
            } catch (exception: Exception) {
                update {
                    copy(
                        stage = NexusStage.CHECKING,
                        error = exception.message ?: "Unable to connect to NEXUS."
                    )
                }
            }
        }
    }

    private fun stageFromStatus(status: String?): NexusStage {
        return when (status?.uppercase()) {
            "PENDING" -> NexusStage.WAITING_APPROVAL
            "BLOCKED", "TEMP_BANNED", "PERMANENTLY_BANNED", "REVOKED" ->
                NexusStage.BLOCKED
            else -> NexusStage.WAITING_APPROVAL
        }
    }

    fun showLogin() {
        update {
            copy(
                stage = NexusStage.LOGIN,
                error = null,
                message = null
            )
        }
    }

    fun showRegister() {
        update {
            copy(
                stage = NexusStage.REGISTER,
                error = null,
                message = null
            )
        }
    }

    fun login(email: String, password: String) {
        if (email.isBlank() || password.isBlank()) {
            update { copy(error = "Enter your email and password.") }
            return
        }

        viewModelScope.launch {
            update { copy(loading = true, error = null, message = null) }

            try {
                val response = api.login(
                    AuthRequest(
                        email = email.trim(),
                        password = password
                    )
                )

                if (response.isSuccessful) {
                    val result = response.body()
                        ?: throw IllegalStateException("Empty server response")

                    storage.saveTokens(
                        result.accessToken,
                        result.refreshToken
                    )

                    update {
                        copy(
                            loading = false,
                            email = result.user.email,
                            stage = if (deviceManager.isRegistered()) {
                                NexusStage.CHECKING
                            } else {
                                NexusStage.ACTIVATION
                            },
                            error = null
                        )
                    }

                    if (deviceManager.isRegistered()) {
                        restoreSession()
                    }
                } else {
                    update {
                        copy(
                            loading = false,
                            error = apiErrorMessage(response, "Login failed")
                        )
                    }
                }
            } catch (exception: Exception) {
                update {
                    copy(
                        loading = false,
                        error = exception.message ?: "Login request failed."
                    )
                }
            }
        }
    }

    fun register(
        displayName: String,
        email: String,
        password: String
    ) {
        if (displayName.isBlank() || email.isBlank() || password.isBlank()) {
            update { copy(error = "Complete all required fields.") }
            return
        }

        if (password.length < 12) {
            update { copy(error = "Password must contain at least 12 characters.") }
            return
        }

        viewModelScope.launch {
            update { copy(loading = true, error = null, message = null) }

            try {
                val response = api.register(
                    AuthRequest(
                        email = email.trim(),
                        password = password,
                        displayName = displayName.trim()
                    )
                )

                if (response.isSuccessful) {
                    val result = response.body()
                        ?: throw IllegalStateException("Empty server response")

                    storage.saveTokens(
                        result.accessToken,
                        result.refreshToken
                    )

                    update {
                        copy(
                            loading = false,
                            email = result.user.email,
                            stage = NexusStage.ACTIVATION,
                            message = "Account created successfully. Enter your activation key."
                        )
                    }
                } else {
                    update {
                        copy(
                            loading = false,
                            error = apiErrorMessage(response, "Registration failed")
                        )
                    }
                }
            } catch (exception: Exception) {
                update {
                    copy(
                        loading = false,
                        error = exception.message ?: "Registration request failed."
                    )
                }
            }
        }
    }

    fun activate(activationKey: String) {
        if (activationKey.isBlank()) {
            update { copy(error = "Enter your activation key.") }
            return
        }

        viewModelScope.launch {
            update { copy(loading = true, error = null, message = null) }

            try {
                val response = deviceManager.register(activationKey.trim())

                if (response.isSuccessful) {
                    val result = response.body()
                        ?: throw IllegalStateException("Empty server response")

                    update {
                        copy(
                            loading = false,
                            stage = if (result.authorized) {
                                NexusStage.READY
                            } else {
                                NexusStage.WAITING_APPROVAL
                            },
                            deviceStatus = result.device.status,
                            message = if (result.authorized) {
                                "Device authorized."
                            } else {
                                "Device registered. Waiting for administrator approval."
                            }
                        )
                    }

                    if (result.authorized) {
                        try {
                            deviceManager.syncFcmToken()
                        } catch (_: Exception) {
                            // Retry on the next authorized session restore.
                        }
                    }
                } else {
                    update {
                        copy(
                            loading = false,
                            error = "Activation failed (${response.code()}). Check the key or contact support."
                        )
                    }
                }
            } catch (exception: Exception) {
                update {
                    copy(
                        loading = false,
                        error = exception.message ?: "Device registration failed."
                    )
                }
            }
        }
    }

    fun retryAuthorization() {
        restoreSession()
    }

    fun logout() {
        viewModelScope.launch {
            try {
                storage.refreshToken()
                    ?.takeIf { it.isNotBlank() }
                    ?.let { token -> api.logout(RefreshRequest(token)) }
            } catch (_: Exception) {
                // Local session is cleared even when the server is unreachable.
            }

            storage.clearSession()

            update {
                AuthFlowState(stage = NexusStage.LOGIN)
            }
        }
    }
}

