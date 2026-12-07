package com.smarthome.app.service

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.smarthome.app.SmartHomeApplication
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

class BootCompletedReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        if (action != Intent.ACTION_BOOT_COMPLETED &&
            action != "android.intent.action.QUICKBOOT_POWERON"
        ) {
            return
        }

        val pendingResult = goAsync()
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val app = context.applicationContext as? SmartHomeApplication ?: SmartHomeApplication.instance
                val enabled = app.settingsRepository.backgroundMonitorEnabledFlow.first()
                if (enabled) {
                    SmartHomeMonitorService.start(context)
                    SmartHomeSyncJobService.schedule(context)
                }
            } finally {
                pendingResult.finish()
            }
        }
    }
}
