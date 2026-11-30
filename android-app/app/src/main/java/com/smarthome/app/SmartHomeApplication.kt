package com.smarthome.app

import android.app.Application
import com.smarthome.app.data.api.NetworkClient
import com.smarthome.app.data.repository.SettingsRepository
import com.smarthome.app.data.repository.SmartHomeRepository

class SmartHomeApplication : Application() {

    lateinit var networkClient: NetworkClient
        private set

    lateinit var settingsRepository: SettingsRepository
        private set

    lateinit var smartHomeRepository: SmartHomeRepository
        private set

    override fun onCreate() {
        super.onCreate()
        instance = this

        networkClient = NetworkClient()
        settingsRepository = SettingsRepository(this)
        smartHomeRepository = SmartHomeRepository(networkClient, settingsRepository)
    }

    companion object {
        lateinit var instance: SmartHomeApplication
            private set
    }
}
