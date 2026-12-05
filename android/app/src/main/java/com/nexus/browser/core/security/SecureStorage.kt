package com.nexus.browser.core.security

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.nio.ByteBuffer
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class SecureStorage(context: Context) {

    private val preferences = context.getSharedPreferences(
        "nexus_secure_storage",
        Context.MODE_PRIVATE
    )

    private val alias = "nexus_master_key"

    private fun getKey(): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply {
            load(null)
        }

        val existing = keyStore.getKey(alias, null) as? SecretKey
        if (existing != null) return existing

        val generator = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            "AndroidKeyStore"
        )

        generator.init(
            KeyGenParameterSpec.Builder(
                alias,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true)
                .build()
        )

        return generator.generateKey()
    }

    private fun encrypt(value: String): String {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, getKey())

        val encrypted = cipher.doFinal(value.toByteArray(Charsets.UTF_8))
        val iv = cipher.iv

        val buffer = ByteBuffer.allocate(4 + iv.size + encrypted.size)
        buffer.putInt(iv.size)
        buffer.put(iv)
        buffer.put(encrypted)

        return Base64.encodeToString(buffer.array(), Base64.NO_WRAP)
    }

    private fun decrypt(value: String): String? {
        return try {
            val bytes = Base64.decode(value, Base64.NO_WRAP)
            val buffer = ByteBuffer.wrap(bytes)

            val ivLength = buffer.int
            require(ivLength in 12..16)

            val iv = ByteArray(ivLength)
            buffer.get(iv)

            val encrypted = ByteArray(buffer.remaining())
            buffer.get(encrypted)

            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(
                Cipher.DECRYPT_MODE,
                getKey(),
                GCMParameterSpec(128, iv)
            )

            String(cipher.doFinal(encrypted), Charsets.UTF_8)
        } catch (_: Exception) {
            null
        }
    }

    fun save(key: String, value: String) {
        preferences.edit().putString(key, encrypt(value)).apply()
    }

    fun get(key: String): String? {
        return preferences.getString(key, null)?.let(::decrypt)
    }

    fun remove(key: String) {
        preferences.edit().remove(key).apply()
    }

    fun saveTokens(accessToken: String, refreshToken: String) {
        preferences.edit()
            .putString("access_token", encrypt(accessToken))
            .putString("refresh_token", encrypt(refreshToken))
            .apply()
    }

    fun accessToken(): String? = get("access_token")

    fun refreshToken(): String? = get("refresh_token")

    fun clearTokens() {
        preferences.edit()
            .remove("access_token")
            .remove("refresh_token")
            .apply()
    }

    fun saveDeviceCredential(deviceId: String, credential: String) {
        save("device_id", deviceId)
        save("device_credential", credential)
    }

    fun deviceId(): String? = get("device_id")

    fun deviceCredential(): String? = get("device_credential")

    fun clearDeviceCredentials() {
        remove("device_id")
        remove("device_credential")
    }

    fun clearSession() {
        // Logout clears authentication tokens but preserves device registration.
        clearTokens()
    }
}
