package com.nexus.browser

import android.app.Application
import com.nexus.browser.core.network.ApiClient
import com.nexus.browser.core.security.SecureStorage

class NexusApplication : Application() {

    lateinit var secureStorage: SecureStorage
        private set

    override fun onCreate() {
        super.onCreate()

        secureStorage = SecureStorage(this)
        ApiClient.get(this)
    }
}
