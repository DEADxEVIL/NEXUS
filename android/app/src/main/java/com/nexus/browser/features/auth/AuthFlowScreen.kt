package com.nexus.browser.features.auth

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp

@Composable
fun AuthFlowScreen(
    viewModel: AuthFlowViewModel
) {
    val state = viewModel.state

    var displayName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var activationKey by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .verticalScroll(rememberScrollState())
            .padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(
            text = "NEXUS",
            style = MaterialTheme.typography.displayMedium,
            fontWeight = FontWeight.Bold
        )

        Text(
            text = "Your Browser. Your Privacy. Your Control.",
            style = MaterialTheme.typography.bodyMedium
        )

        Spacer(Modifier.height(36.dp))

        when (state.stage) {
            NexusStage.LOGIN -> {
                Text("Welcome back", style = MaterialTheme.typography.headlineSmall)

                Spacer(Modifier.height(20.dp))

                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    label = { Text("Email address") },
                    keyboardOptions = KeyboardOptions(
                        keyboardType = KeyboardType.Email
                    ),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                Spacer(Modifier.height(12.dp))

                OutlinedTextField(
                    value = password,
                    onValueChange = { password = it },
                    label = { Text("Password") },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                Spacer(Modifier.height(20.dp))

                Button(
                    onClick = { viewModel.login(email, password) },
                    enabled = !state.loading,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Sign in")
                }

                TextButton(onClick = viewModel::showRegister) {
                    Text("Create an account")
                }
            }

            NexusStage.REGISTER -> {
                Text("Create account", style = MaterialTheme.typography.headlineSmall)

                Spacer(Modifier.height(20.dp))

                OutlinedTextField(
                    value = displayName,
                    onValueChange = { displayName = it },
                    label = { Text("Display name") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                Spacer(Modifier.height(12.dp))

                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    label = { Text("Email address") },
                    keyboardOptions = KeyboardOptions(
                        keyboardType = KeyboardType.Email
                    ),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                Spacer(Modifier.height(12.dp))

                OutlinedTextField(
                    value = password,
                    onValueChange = { password = it },
                    label = { Text("Password (minimum 12 characters)") },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                Spacer(Modifier.height(20.dp))

                Button(
                    onClick = {
                        viewModel.register(displayName, email, password)
                    },
                    enabled = !state.loading,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Create account")
                }

                TextButton(onClick = viewModel::showLogin) {
                    Text("Already have an account? Sign in")
                }
            }

            NexusStage.ACTIVATION -> {
                Text("Activate this device", style = MaterialTheme.typography.headlineSmall)

                Spacer(Modifier.height(12.dp))

                Text(
                    "Enter the activation key provided to you.",
                    style = MaterialTheme.typography.bodyMedium
                )

                Spacer(Modifier.height(20.dp))

                OutlinedTextField(
                    value = activationKey,
                    onValueChange = { activationKey = it },
                    label = { Text("Activation key") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                Spacer(Modifier.height(20.dp))

                Button(
                    onClick = { viewModel.activate(activationKey) },
                    enabled = !state.loading,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Activate device")
                }

                TextButton(onClick = viewModel::logout) {
                    Text("Sign out")
                }
            }

            NexusStage.CHECKING -> {
                CircularProgressIndicator()
                Spacer(Modifier.height(16.dp))
                Text("Checking device authorization...")
                TextButton(onClick = viewModel::retryAuthorization) {
                    Text("Retry")
                }
            }

            NexusStage.WAITING_APPROVAL -> {
                Text(
                    "Device registration submitted",
                    style = MaterialTheme.typography.headlineSmall
                )
                Spacer(Modifier.height(12.dp))
                Text("Your device is waiting for administrator approval.")
                state.deviceStatus?.let {
                    Text("Device status: $it")
                }
                Spacer(Modifier.height(20.dp))
                Button(onClick = viewModel::retryAuthorization) {
                    Text("Check authorization")
                }
                TextButton(onClick = viewModel::logout) {
                    Text("Sign out")
                }
            }

            NexusStage.BLOCKED -> {
                Text(
                    "Device access unavailable",
                    style = MaterialTheme.typography.headlineSmall
                )
                Spacer(Modifier.height(12.dp))
                Text(state.message ?: "This device is not currently authorized.")
                state.deviceStatus?.let { Text("Status: $it") }
                Spacer(Modifier.height(20.dp))
                Button(onClick = viewModel::retryAuthorization) {
                    Text("Check again")
                }
                TextButton(onClick = viewModel::logout) {
                    Text("Sign out")
                }
            }

            NexusStage.READY -> {
                Text(
                    "Device authorized",
                    style = MaterialTheme.typography.headlineSmall
                )
                Spacer(Modifier.height(12.dp))
                Text("Your NEXUS account and device are connected.")
                Spacer(Modifier.height(20.dp))
                Text("The browser interface will be connected in the next implementation batch.")
                Spacer(Modifier.height(20.dp))
                Button(onClick = viewModel::logout) {
                    Text("Sign out")
                }
            }
        }

        if (state.loading) {
            Spacer(Modifier.height(20.dp))
            CircularProgressIndicator()
        }

        state.error?.let {
            Spacer(Modifier.height(16.dp))
            Text(
                text = it,
                color = MaterialTheme.colorScheme.error,
                style = MaterialTheme.typography.bodyMedium
            )
        }

        state.message?.let {
            Spacer(Modifier.height(16.dp))
            Text(
                text = it,
                color = MaterialTheme.colorScheme.primary,
                style = MaterialTheme.typography.bodyMedium
            )
        }
    }
}
