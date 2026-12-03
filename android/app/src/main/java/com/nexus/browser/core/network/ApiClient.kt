package com.nexus.browser.core.network

import android.content.Context
import com.google.gson.Gson
import com.nexus.browser.BuildConfig
import com.nexus.browser.core.security.SecureStorage
import com.nexus.browser.data.remote.AuthResponse
import com.nexus.browser.data.remote.NexusApi
import com.nexus.browser.data.remote.RefreshRequest
import okhttp3.Authenticator
import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.Route
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import java.util.concurrent.TimeUnit

private class TokenAuthenticator(
    private val storage: SecureStorage
) : Authenticator {

    private val lock = Any()
    private val gson = Gson()

    private val refreshClient = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .writeTimeout(30, TimeUnit.SECONDS)
        .build()

    override fun authenticate(route: Route?, response: Response): Request? {
        if (response.request.header("X-Nexus-Refresh-Retry") != null) {
            return null
        }

        val path = response.request.url.encodedPath
        if (path.endsWith("/auth/refresh") ||
            path.endsWith("/auth/login") ||
            path.endsWith("/auth/register") ||
            path.endsWith("/auth/logout")
        ) {
            return null
        }

        if (responseCount(response) >= 2) return null

        return synchronized(lock) {
            val failedAuthorization =
                response.request.header("Authorization")

            val currentAccessToken = storage.accessToken()

            // Another request may already have refreshed the token.
            if (
                !currentAccessToken.isNullOrBlank() &&
                failedAuthorization != "Bearer $currentAccessToken"
            ) {
                return@synchronized response.request.newBuilder()
                    .header("Authorization", "Bearer $currentAccessToken")
                    .header("X-Nexus-Refresh-Retry", "1")
                    .build()
            }

            val refreshToken = storage.refreshToken()
            if (refreshToken.isNullOrBlank()) {
                storage.clearTokens()
                return@synchronized null
            }

            try {
                val body = gson.toJson(
                    RefreshRequest(refreshToken)
                ).toRequestBody(
                    "application/json; charset=utf-8".toMediaType()
                )

                val refreshRequest = Request.Builder()
                    .url(ApiConfig.BASE_URL + "auth/refresh")
                    .post(body)
                    .build()

                refreshClient.newCall(refreshRequest).execute().use { result ->
                    if (!result.isSuccessful) {
                        if (result.code in 400..499) {
                            storage.clearTokens()
                        }
                        return@synchronized null
                    }

                    val responseBody = result.body?.string()
                        ?: return@synchronized null

                    val auth = gson.fromJson(
                        responseBody,
                        AuthResponse::class.java
                    ) ?: return@synchronized null

                    if (
                        auth.accessToken.isBlank() ||
                        auth.refreshToken.isBlank()
                    ) {
                        return@synchronized null
                    }

                    // Persist both rotated tokens before retrying.
                    storage.saveTokens(
                        auth.accessToken,
                        auth.refreshToken
                    )

                    response.request.newBuilder()
                        .header(
                            "Authorization",
                            "Bearer ${auth.accessToken}"
                        )
                        .header("X-Nexus-Refresh-Retry", "1")
                        .build()
                }
            } catch (_: Exception) {
                // Keep tokens when the failure may be a network problem.
                null
            }
        }
    }

    private fun responseCount(response: Response): Int {
        var count = 1
        var prior = response.priorResponse
        while (prior != null) {
            count++
            prior = prior.priorResponse
        }
        return count
    }
}

object ApiClient {

    @Volatile
    private var instance: NexusApi? = null

    fun get(context: Context): NexusApi {
        return instance ?: synchronized(this) {
            instance ?: create(context.applicationContext).also {
                instance = it
            }
        }
    }

    private fun create(context: Context): NexusApi {
        val storage = SecureStorage(context)

        val authInterceptor = Interceptor { chain ->
            val request = chain.request().newBuilder()
                .apply {
                    storage.accessToken()?.let {
                        header("Authorization", "Bearer $it")
                    }
                }
                .build()

            chain.proceed(request)
        }

        val logging = HttpLoggingInterceptor().apply {
            level = if (BuildConfig.DEBUG) {
                HttpLoggingInterceptor.Level.BASIC
            } else {
                HttpLoggingInterceptor.Level.NONE
            }
        }

        val client = OkHttpClient.Builder()
            .addInterceptor(authInterceptor)
            .authenticator(TokenAuthenticator(storage))
            .addInterceptor(logging)
            .connectTimeout(20, TimeUnit.SECONDS)
            .readTimeout(30, TimeUnit.SECONDS)
            .writeTimeout(30, TimeUnit.SECONDS)
            .build()

        return Retrofit.Builder()
            .baseUrl(ApiConfig.BASE_URL)
            .client(client)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(NexusApi::class.java)
    }
}
