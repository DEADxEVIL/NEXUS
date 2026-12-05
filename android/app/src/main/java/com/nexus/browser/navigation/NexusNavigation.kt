package com.nexus.browser.navigation

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.nexus.browser.features.auth.AuthFlowScreen
import com.nexus.browser.features.auth.AuthFlowViewModel
import com.nexus.browser.features.auth.NexusStage
import com.nexus.browser.features.browser.NexusBrowserScreen
import com.nexus.browser.features.vpn.VpnScreen

@Composable
fun NexusNavigation() {
    val authViewModel: AuthFlowViewModel = viewModel()
    var showVpn by remember { mutableStateOf(false) }

    when (authViewModel.state.stage) {
        NexusStage.READY -> {
            if (showVpn) {
                VpnScreen(onBack = { showVpn = false })
            } else {
                Box(modifier = Modifier.fillMaxSize()) {
                    NexusBrowserScreen(
                        modifier = Modifier.fillMaxSize(),
                        onLogout = {
                            showVpn = false
                            authViewModel.logout()
                        }
                    )

                    TextButton(
                        onClick = { showVpn = true },
                        modifier = Modifier
                            .align(Alignment.TopEnd)
                            .padding(top = 4.dp, end = 8.dp)
                    ) {
                        Text("VPN")
                    }
                }
            }
        }

        else -> {
            AuthFlowScreen(authViewModel)
        }
    }
}