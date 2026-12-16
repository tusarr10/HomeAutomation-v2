package com.smarthome.app.data.api

import com.jakewharton.retrofit2.converter.kotlinx.serialization.asConverterFactory
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import java.io.IOException
import java.util.concurrent.TimeUnit

class NetworkClient {

    @Volatile
    private var currentBaseUrl: String = "http://192.168.1.2:9200"

    @Volatile
    private var currentToken: String = ""

    @Volatile
    var onUnauthorized: ((String) -> Unit)? = null

    @Volatile
    var onForbidden: ((String) -> Unit)? = null

    val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
        encodeDefaults = true
        coerceInputValues = true
    }

    private fun extractErrorMessage(bodyText: String): String? {
        if (bodyText.isBlank()) return null
        return runCatching {
            val obj = json.parseToJsonElement(bodyText) as? JsonObject ?: return@runCatching null
            obj["error"]?.jsonPrimitive?.contentOrNull?.takeIf { it.isNotBlank() }
                ?: obj["message"]?.jsonPrimitive?.contentOrNull?.takeIf { it.isNotBlank() }
        }.getOrNull()
    }

    private val dynamicUrlInterceptor = Interceptor { chain ->
        var request = chain.request()
        val originalHttpUrl = request.url

        val baseHttpUrl = currentBaseUrl.toHttpUrlOrNull()
        if (baseHttpUrl != null) {
            val newHttpUrl = originalHttpUrl.newBuilder()
                .scheme(baseHttpUrl.scheme)
                .host(baseHttpUrl.host)
                .port(baseHttpUrl.port)
                .build()

            val requestBuilder = request.newBuilder().url(newHttpUrl)

            val token = currentToken
            if (token.isNotBlank()) {
                requestBuilder.header("Authorization", "Bearer $token")
                requestBuilder.header("X-Server-Key", token)
            }
            request = requestBuilder.build()
        }
        val response = chain.proceed(request)
        val path = request.url.encodedPath
        val isLoginRequest = path.endsWith("/login")
        if (!isLoginRequest) {
            when (response.code) {
                401 -> onUnauthorized?.invoke(path)
                403 -> {
                    val peek = runCatching { response.peekBody(4096).string() }.getOrDefault("")
                    val msg = extractErrorMessage(peek)
                        ?: "Permission denied (HTTP 403): restricted by your role."
                    onForbidden?.invoke(msg)
                }
            }
        }
        response
    }

    // Separate client for pinging arbitrary URLs WITHOUT dynamicUrlInterceptor overriding the host
    private val pingClient: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(3, TimeUnit.SECONDS)
        .readTimeout(3, TimeUnit.SECONDS)
        .writeTimeout(3, TimeUnit.SECONDS)
        .retryOnConnectionFailure(false)
        .build()

    val okHttpClient: OkHttpClient = OkHttpClient.Builder()
        .addInterceptor(dynamicUrlInterceptor)
        .addInterceptor(HttpLoggingInterceptor().apply {
            level = HttpLoggingInterceptor.Level.BASIC
        })
        .connectTimeout(5, TimeUnit.SECONDS)
        .readTimeout(10, TimeUnit.SECONDS)
        .writeTimeout(5, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .build()

    // Dedicated SSE client without BASIC logging overhead & with infinite read timeout
    val sseOkHttpClient: OkHttpClient = OkHttpClient.Builder()
        .addInterceptor(dynamicUrlInterceptor)
        .connectTimeout(6, TimeUnit.SECONDS)
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .writeTimeout(5, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .build()

    private val contentType = "application/json".toMediaType()

    private var retrofit: Retrofit = Retrofit.Builder()
        .baseUrl(currentBaseUrl.ensureTrailingSlash())
        .client(okHttpClient)
        .addConverterFactory(json.asConverterFactory(contentType))
        .build()

    @Volatile
    var apiService: SmartHomeApiService = retrofit.create(SmartHomeApiService::class.java)
        private set

    fun updateConnection(baseUrl: String, token: String) {
        val cleanUrl = baseUrl.trim().removeSuffix("/")
        if (cleanUrl.isNotBlank() && cleanUrl != currentBaseUrl) {
            currentBaseUrl = cleanUrl
            retrofit = Retrofit.Builder()
                .baseUrl(currentBaseUrl.ensureTrailingSlash())
                .client(okHttpClient)
                .addConverterFactory(json.asConverterFactory(contentType))
                .build()
            apiService = retrofit.create(SmartHomeApiService::class.java)
        }
        currentToken = token.trim()
    }

    fun getBaseUrl(): String = currentBaseUrl
    fun getToken(): String = currentToken

    fun pingUrl(targetUrl: String): Pair<Boolean, Long> {
        val clean = targetUrl.trim().removeSuffix("/")
        if (clean.isBlank() || clean.toHttpUrlOrNull() == null) {
            return Pair(false, -1L)
        }
        val start = System.currentTimeMillis()
        val url = "$clean/api/v1/mobile/status"
        val requestBuilder = Request.Builder().url(url).get()
        val token = currentToken
        if (token.isNotBlank()) {
            requestBuilder.header("Authorization", "Bearer $token")
            requestBuilder.header("X-Server-Key", token)
        }
        return try {
            val response: Response = pingClient.newCall(requestBuilder.build()).execute()
            val latency = System.currentTimeMillis() - start
            val success = response.isSuccessful
            response.close()
            Pair(success, latency)
        } catch (e: IOException) {
            Pair(false, -1L)
        } catch (e: Exception) {
            Pair(false, -1L)
        }
    }

    private fun String.ensureTrailingSlash(): String = if (endsWith("/")) this else "$this/"
}
