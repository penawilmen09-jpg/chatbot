package com.calendarito.app

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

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
        for (i in 0 until prefs.getInt("count", 0)) am.cancel(pending(ctx, i, null, 0))

        val arr = try { JSONArray(prefs.getString("list", "[]")) } catch (e: Exception) { JSONArray() }
        val now = System.currentTimeMillis()
        var n = 0
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            val at = o.optLong("at")
            if (at <= now) continue
            val pi = pending(ctx, n, o, at)
            setExact(ctx, at, pi, alarmClock = o.optString("alarm").isNotEmpty())
            n++
        }
        prefs.edit().putInt("count", n).apply()
    }

    /**
     * Programa una alarma exacta. Las alarmas animadas usan setAlarmClock, que Android trata
     * como un despertador: suena aunque el teléfono esté en reposo.
     */
    fun setExact(ctx: Context, at: Long, pi: PendingIntent, alarmClock: Boolean) {
        val am = ctx.getSystemService(AlarmManager::class.java) ?: return
        try {
            val exactOk = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()
            when {
                alarmClock && exactOk -> {
                    val show = PendingIntent.getActivity(
                        ctx, 0, Intent(ctx, MainActivity::class.java),
                        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                    )
                    am.setAlarmClock(AlarmManager.AlarmClockInfo(at, show), pi)
                }
                exactOk -> am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
                else -> am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
            }
        } catch (e: SecurityException) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
        }
    }

    private fun pending(ctx: Context, index: Int, o: JSONObject?, at: Long): PendingIntent {
        val intent = Intent(ctx, ReminderReceiver::class.java).setAction(ACTION)
        if (o != null) {
            val title = o.optString("title")
            intent.putExtra("title", title)
            intent.putExtra("text", o.optString("text"))
            intent.putExtra("date", o.optString("date"))
            intent.putExtra("alarm", o.optString("alarm"))
            intent.putExtra("name", o.optString("name"))
            intent.putExtra("time", o.optString("time"))
            intent.putExtra("weekly", o.optBoolean("weekly"))
            intent.putExtra("key", o.optString("key"))
            // Único por plan y hora: así dos avisos a la misma hora no se tapan entre sí.
            intent.putExtra("id", (title + "|" + at).hashCode())
        }
        return PendingIntent.getBroadcast(
            ctx, 1000 + index, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    /**
     * Despertador que se repite: cuando suena, se mueve a la misma hora de la semana siguiente.
     * Así sigue sonando aunque no abras la app.
     */
    fun advanceWeekly(ctx: Context, key: String) {
        if (key.isEmpty()) return
        val prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val arr = try { JSONArray(prefs.getString("list", "[]")) } catch (e: Exception) { return }
        val now = System.currentTimeMillis()
        var changed = false
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            if (o.optString("key") != key || !o.optBoolean("weekly")) continue
            val c = Calendar.getInstance().apply { timeInMillis = o.optLong("at") }
            while (c.timeInMillis <= now) c.add(Calendar.DAY_OF_YEAR, 7) // conserva la hora aunque cambie el horario de verano
            o.put("at", c.timeInMillis)
            changed = true
        }
        if (changed) {
            save(ctx, arr.toString())
            scheduleAll(ctx)
        }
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
