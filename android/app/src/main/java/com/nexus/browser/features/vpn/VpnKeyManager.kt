package com.nexus.browser.features.vpn

import android.content.Context
import com.nexus.browser.core.security.SecureStorage
import com.wireguard.crypto.KeyPair
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class VpnKeyManager(context: Context) {

    private val storage = SecureStorage(context.applicationContext)

    data class PublicKeyInfo(
        val publicKey: String,
        val generated: Boolean
    )

    suspend fun getOrCreateKeyPair(): PublicKeyInfo =
        withContext(Dispatchers.IO) {
            val existingPrivate = storage.get("wireguard_private_key")
            val existingPublic = storage.get("wireguard_public_key")

            if (!existingPrivate.isNullOrBlank() &&
                !existingPublic.isNullOrBlank()
            ) {
                return@withContext PublicKeyInfo(
                    publicKey = existingPublic,
                    generated = false
                )
            }

            val pair = KeyPair()
            val privateKey = pair.privateKey.toBase64()
            val publicKey = pair.publicKey.toBase64()

            // SecureStorage encrypts both values using Android Keystore.
            storage.save("wireguard_private_key", privateKey)
            storage.save("wireguard_public_key", publicKey)

            PublicKeyInfo(
                publicKey = publicKey,
                generated = true
            )
        }

    fun getPublicKey(): String? =
        storage.get("wireguard_public_key")

    fun hasPrivateKey(): Boolean =
        !storage.get("wireguard_private_key").isNullOrBlank()
}