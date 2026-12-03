package com.nexus.browser.core.device

import android.content.Context
import java.util.UUID

class DeviceIdentity(context: Context) {

    private val preferences = context.getSharedPreferences(
        "nexus_device_identity",
        Context.MODE_PRIVATE
    )

    val installationId: String
        get() {
            val existing = preferences.getString("installation_id", null)
            if (existing != null) return existing

            val generated = UUID.randomUUID().toString()

            preferences.edit()
                .putString("installation_id", generated)
                .apply()

            return generated
        }
}
