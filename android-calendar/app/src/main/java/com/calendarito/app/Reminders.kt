package com.calendarito.app

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray

/** Guarda la lista de avisos que envía la interfaz y programa una alarma por cada uno. */
object Reminders {
    private const val PREFS = "recordatorios"
    private const val ACTION = "com.calendarito.app.RECORDATORIO"
    const val CHANNEL = "recordatorios"

    fun save(ctx: Context, json: String) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("list", json).apply()
    }

    fun scheduleAll(ctx: Context) {
        val am = ctx.getSystemService(AlarmManager::class.java) ?: return
        val prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

        // Cancela las alarmas anteriores
        for (i in 0 until prefs.getInt("count", 0)) am.cancel(pending(ctx, i, null, null, 0))

        val arr = try { JSONArray(prefs.getString("list", "[]")) } catch (e: Exception) { JSONArray() }
        val now = System.currentTimeMillis()
        var n = 0
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            val at = o.optLong("at")
            if (at <= now) continue
            val pi = pending(ctx, n, o.optString("title"), o.optString("text"), at, o.optString("date"))
            try {
                if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
                } else {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
                }
            } catch (e: SecurityException) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
            }
            n++
        }
        prefs.edit().putInt("count", n).apply()
    }

    private fun pending(ctx: Context, index: Int, title: String?, text: String?, at: Long, date: String? = null): PendingIntent {
        val intent = Intent(ctx, ReminderReceiver::class.java).setAction(ACTION)
        if (title != null) {
            intent.putExtra("title", title)
            intent.putExtra("text", text)
            intent.putExtra("date", date)
            // Único por plan y hora: así dos avisos a la misma hora no se tapan entre sí.
            intent.putExtra("id", (title + "|" + at).hashCode())
        }
        return PendingIntent.getBroadcast(
            ctx, 1000 + index, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    fun ensureChannel(ctx: Context) {
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
        if (nm.getNotificationChannel(CHANNEL) == null) {
            val ch = NotificationChannel(CHANNEL, "Recordatorios", NotificationManager.IMPORTANCE_HIGH)
            ch.description = "Avisos de tus planes"
            ch.enableVibration(true)
            nm.createNotificationChannel(ch)
        }
    }
}
