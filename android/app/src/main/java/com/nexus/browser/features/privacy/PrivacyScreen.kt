package com.nexus.browser.features.privacy

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun PrivacySettingsDialog(
    screenshotProtectionEnabled: Boolean,
    onScreenshotProtectionChange: (Boolean) -> Unit,
    onClearBrowsingData: () -> Unit,
    onDismiss: () -> Unit
) {
    var confirmClear by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Privacy & Security") },
        text = {
            Column(
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Text(
                    "Browsing data",
                    style = MaterialTheme.typography.titleSmall
                )

                Text(
                    "Clear browsing history, cookies, cached files, form data and website storage."
                )

                OutlinedButton(
                    onClick = { confirmClear = true },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Clear browsing data")
                }

                Text(
                    "Website permissions",
                    style = MaterialTheme.typography.titleSmall
                )

                Text(
                    "Camera, microphone and other website permission requests are currently denied by default."
                )

                Text(
                    "Pop-up protection",
                    style = MaterialTheme.typography.titleSmall
                )

                Text(
                    "Uncontrolled pop-up windows are blocked."
                )

                Text(
                    "Screen protection",
                    style = MaterialTheme.typography.titleSmall
                )

                Row(
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Checkbox(
                        checked = screenshotProtectionEnabled,
                        onCheckedChange = onScreenshotProtectionChange
                    )
                    Text("Block screenshots and screen recording")
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text("Done")
            }
        }
    )

    if (confirmClear) {
        AlertDialog(
            onDismissRequest = { confirmClear = false },
            title = { Text("Clear browsing data?") },
            text = {
                Text(
                    "This clears saved browsing history, cookies, cache, form data and website storage. You may be signed out of websites."
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        confirmClear = false
                        onClearBrowsingData()
                    }
                ) {
                    Text("Clear data")
                }
            },
            dismissButton = {
                TextButton(onClick = { confirmClear = false }) {
                    Text("Cancel")
                }
            }
        )
    }
}
