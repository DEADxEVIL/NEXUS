
package com.nexus.browser.features.vpn

import android.content.Context
import com.wireguard.android.backend.GoBackend
import com.wireguard.android.backend.Tunnel
import com.wireguard.config.Config
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayInputStream

class NexusTunnel(
    private val tunnelName: String,
    private val stateListener: (Tunnel.State) -> Unit
) : Tunnel {

    override fun getName(): String = tunnelName

    override fun onStateChange(newState: Tunnel.State) {
        stateListener(newState)
    }
}

class VpnManager(context: Context) {

    private val backend = GoBackend(context.applicationContext)

    @Volatile
    private var currentState = Tunnel.State.DOWN

    private val tunnel = NexusTunnel("NEXUS") { state ->
        currentState = state
    }

    fun getState(): Tunnel.State = currentState

    suspend fun connect(configuration: String): Tunnel.State =
        withContext(Dispatchers.IO) {
            require(configuration.isNotBlank()) {
                "VPN configuration is empty"
            }

            val parsedConfig = Config.parse(
                ByteArrayInputStream(
                    configuration.toByteArray(Charsets.UTF_8)
                )
            )

            backend.setState(
                tunnel,
                Tunnel.State.UP,
                parsedConfig
            )
        }

    suspend fun disconnect(): Tunnel.State =
        withContext(Dispatchers.IO) {
            backend.setState(
                tunnel,
                Tunnel.State.DOWN,
                null
            )
        }
}
