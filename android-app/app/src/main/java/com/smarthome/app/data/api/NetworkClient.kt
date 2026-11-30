package com.smarthome.app.data.api

import com.jakewharton.retrofit2.converter.kotlinx.serialization.asConverterFactory
import kotlinx.serialization.json.Json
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

    private var currentBaseUrl: String = "http://192.168.1.2:9200"
    private var currentToken: String = ""

    private val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
        encodeDefaults = true
        coerceInputValues = true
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

            if (currentToken.isNotBlank()) {
                requestBuilder.header("Authorization", "Bearer $currentToken")
                requestBuilder.header("X-Server-Key", currentToken)
            }
            request = requestBuilder.build()
        }
        chain.proceed(request)
    }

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

    private val contentType = "application/json".toMediaType()

    private var retrofit: Retrofit = Retrofit.Builder()
        .baseUrl(currentBaseUrl.ensureTrailingSlash())
        .client(okHttpClient)
        .addConverterFactory(json.asConverterFactory(contentType))
        .build()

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

    suspend fun pingUrl(targetUrl: String): Pair<Boolean, Long> {
        val start = System.currentTimeMillis()
        val url = "${targetUrl.trim().removeSuffix("/")}/api/v1/mobile/status"
        val requestBuilder = Request.Builder().url(url).get()
        if (currentToken.isNotBlank()) {
            requestBuilder.header("Authorization", "Bearer $currentToken")
        }
        return try {
            val response: Response = okHttpClient.newCall(requestBuilder.build()).execute()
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
