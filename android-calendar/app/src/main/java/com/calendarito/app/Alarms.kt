package com.calendarito.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.Icon
import android.media.AudioAttributes
import android.media.RingtoneManager
import org.json.JSONObject

/**
 * Alarmas animadas: suenan sin parar (hasta 10 min) y abren AlarmActivity en pantalla completa,
 * donde la mascota hace la animación del tipo de alarma (trabajo, ejercicio, comer, fiesta, pastilla).
 */
object Alarms {
    const val CHANNEL = "alarmas_animadas"
    const val ACTION_RING = "com.calendarito.app.ALARM_RING"
    const val ACTION_SNOOZE = "com.calendarito.app.ALARM_SNOOZE"
    const val ACTION_STOP = "com.calendarito.app.ALARM_STOP"
    private const val SNOOZE_MS = 5 * 60 * 1000L
    private const val TIMEOUT_MS = 10 * 60 * 1000L

    private val INFO = mapOf(
        "trabajo" to ("💼" to "¡Hora de trabajar!"),
        "ejercicio" to ("🏋️" to "¡Hora de moverse!"),
        "comer" to ("🍽️" to "¡Hora de comer!"),
        "fiesta" to ("🎉" to "¡Que empiece la fiesta!"),
        "pastilla" to ("💊" to "¡Hora de tu pastilla!"),
        "despertar" to ("☀️" to "¡Hora de despertar!"),
    )

    fun data(id: Int, cat: String, name: String, time: String, date: String = ""): JSONObject =
        JSONObject().put("id", id).put("cat", cat).put("name", name).put("time", time).put("date", date)

    fun parse(intent: Intent): JSONObject =
        try { JSONObject(intent.getStringExtra("json") ?: "{}") } catch (e: Exception) { JSONObject() }

    fun ensureChannel(ctx: Context) {
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
        if (nm.getNotificationChannel(CHANNEL) != null) return
        val sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
            ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
        val ch = NotificationChannel(CHANNEL, "Alarmas animadas", NotificationManager.IMPORTANCE_HIGH).apply {
            description = "Alarmas de tus planes, con sonido y pantalla completa"
            setSound(sound, AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build())
            enableVibration(true)
            vibrationPattern = longArrayOf(0, 500, 300, 500, 300, 800)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        }
        nm.createNotificationChannel(ch)
    }

    private fun broadcast(ctx: Context, action: String, d: JSONObject): PendingIntent =
        PendingIntent.getBroadcast(
            ctx, d.optInt("id"),
            Intent(ctx, ReminderReceiver::class.java).setAction(action).putExtra("json", d.toString()),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

    /** Hace sonar la alarma ahora mismo. */
    fun ring(ctx: Context, d: JSONObject) {
        ensureChannel(ctx)
        val id = d.optInt("id")
        val cat = d.optString("cat", "trabajo")
        var (emoji, phrase) = INFO[cat] ?: ("⏰" to "¡Es la hora!")
        val snoozes = d.optInt("snoozes")
        if (cat == "despertar" && snoozes == 1) { emoji = "😒"; phrase = "¿Otra vez? ¡Ya es hora!" }
        if (cat == "despertar" && snoozes >= 2) { emoji = "😤"; phrase = "¡¡YA LEVÁNTATE!!" }
        val name = d.optString("name").ifBlank { phrase }
        val time = d.optString("time")

        val screen = Intent(ctx, AlarmActivity::class.java)
            .putExtra("json", d.toString())
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION)
        val screenPi = PendingIntent.getActivity(ctx, id, screen, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val icon = Icon.createWithResource(ctx, R.drawable.ic_notif)

        val n = Notification.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_notif)
            .setColor(Color.parseColor("#FF6FA5"))
            .setContentTitle("$emoji $name")
            .setContentText(if (time.isNotEmpty()) "$phrase · $time" else phrase)
            .setCategory(Notification.CATEGORY_ALARM)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setFullScreenIntent(screenPi, true)
            .setContentIntent(screenPi)
            .setOngoing(true)
            .setAutoCancel(false)
            .setTimeoutAfter(TIMEOUT_MS)
            .addAction(Notification.Action.Builder(icon, "😴 5 min más", broadcast(ctx, ACTION_SNOOZE, d)).build())
            .addAction(Notification.Action.Builder(icon, "✅ Apagar", broadcast(ctx, ACTION_STOP, d)).build())
            .build()
        n.flags = n.flags or Notification.FLAG_INSISTENT // repite sonido y vibración hasta apagarla
        try {
            ctx.getSystemService(NotificationManager::class.java)?.notify(id, n)
        } catch (e: SecurityException) {
            // Sin permiso de notificaciones no se puede mostrar.
        }
    }

    fun stop(ctx: Context, id: Int) {
        ctx.getSystemService(NotificationManager::class.java)?.cancel(id)
    }

    fun snooze(ctx: Context, d: JSONObject) {
        stop(ctx, d.optInt("id"))
        d.put("snoozes", d.optInt("snoozes") + 1) // el despertador se enoja más cada vez
        schedule(ctx, d, System.currentTimeMillis() + SNOOZE_MS)
    }

    /** Alarma de prueba: suena en 10 segundos. */
    fun test(ctx: Context, json: String) {
        val o = try { JSONObject(json) } catch (e: Exception) { JSONObject() }
        val d = data(
            id = ("test|" + System.currentTimeMillis()).hashCode(),
            cat = o.optString("cat", "trabajo"), name = o.optString("name"), time = o.optString("time")
        )
        schedule(ctx, d, System.currentTimeMillis() + 10_000L)
    }

    private fun schedule(ctx: Context, d: JSONObject, at: Long) {
        Reminders.setExact(ctx, at, broadcast(ctx, ACTION_RING, d), alarmClock = true)
    }
}
