package com.smarthome.app

import android.app.Application
import com.smarthome.app.data.api.NetworkClient
import com.smarthome.app.data.repository.SettingsRepository
import com.smarthome.app.data.repository.SmartHomeRepository
import com.smarthome.app.notifications.SmartHomeNotificationManager
import com.smarthome.app.service.SmartHomeSyncJobService

class SmartHomeApplication : Application() {

    lateinit var networkClient: NetworkClient
        private set

    lateinit var settingsRepository: SettingsRepository
        private set

    lateinit var notificationManager: SmartHomeNotificationManager
        private set

    lateinit var smartHomeRepository: SmartHomeRepository
        private set

    override fun onCreate() {
        super.onCreate()
        instance = this

        networkClient = NetworkClient()
        settingsRepository = SettingsRepository(this)
        notificationManager = SmartHomeNotificationManager(this, settingsRepository)
        smartHomeRepository = SmartHomeRepository(networkClient, settingsRepository, notificationManager)
        SmartHomeSyncJobService.schedule(this)
    }

    companion object {
        lateinit var instance: SmartHomeApplication
            private set
    }
}
