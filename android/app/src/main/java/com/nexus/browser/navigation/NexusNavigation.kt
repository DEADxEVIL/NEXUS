package com.nexus.browser.navigation

import androidx.compose.runtime.Composable
import androidx.lifecycle.viewmodel.compose.viewModel
import com.nexus.browser.features.auth.AuthFlowScreen
import com.nexus.browser.features.auth.AuthFlowViewModel
import com.nexus.browser.features.auth.NexusStage
import com.nexus.browser.features.browser.NexusBrowserScreen

@Composable
fun NexusNavigation() {
    val authViewModel: AuthFlowViewModel = viewModel()

    when (authViewModel.state.stage) {
        NexusStage.READY -> {
            NexusBrowserScreen(
                onLogout = {
                    authViewModel.logout()
                }
            )
        }

        else -> {
            AuthFlowScreen(authViewModel)
        }
    }
}
