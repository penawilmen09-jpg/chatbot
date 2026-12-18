package com.calendarito.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Al reiniciar el teléfono o actualizar la app, Android borra las alarmas: las volvemos a programar. */
class BootReceiver : BroadcastReceiver() {
    private val actions = setOf(
        Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED,
        Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED
    )

    override fun onReceive(ctx: Context, intent: Intent) {
        if (intent.action in actions) Reminders.scheduleAll(ctx)
    }
}
