package com.calendarito.app

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.Color

/** Muestra la notificación cuando llega la hora de un aviso. */
class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        when (intent.action) {
            Alarms.ACTION_RING -> { Alarms.ring(ctx, Alarms.parse(intent)); return }
            Alarms.ACTION_SNOOZE -> { Alarms.snooze(ctx, Alarms.parse(intent)); return }
            Alarms.ACTION_STOP -> { Alarms.stop(ctx, Alarms.parse(intent).optInt("id")); return }
        }
        val title = intent.getStringExtra("title") ?: return
        // Plan con alarma animada: suena y abre la pantalla completa.
        val alarm = intent.getStringExtra("alarm")
        if (!alarm.isNullOrEmpty()) {
            if (intent.getBooleanExtra("weekly", false)) Reminders.advanceWeekly(ctx, intent.getStringExtra("key") ?: "")
            Alarms.ring(ctx, Alarms.data(
                id = intent.getIntExtra("id", title.hashCode()), cat = alarm,
                name = intent.getStringExtra("name") ?: title, time = intent.getStringExtra("time") ?: "",
                date = intent.getStringExtra("date") ?: ""
            ))
            return
        }
        val text = intent.getStringExtra("text") ?: ""
        val id = intent.getIntExtra("id", title.hashCode())
        Reminders.ensureChannel(ctx)

        // Al tocarla se abre el día del plan.
        val open = PendingIntent.getActivity(
            ctx, id,
            Intent(ctx, MainActivity::class.java)
                .putExtra(MainActivity.EXTRA_DATE, intent.getStringExtra("date"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val n = Notification.Builder(ctx, Reminders.CHANNEL)
            .setSmallIcon(R.drawable.ic_notif)
            .setColor(Color.parseColor("#FF6FA5"))
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(Notification.BigTextStyle().bigText(text))
            .setCategory(Notification.CATEGORY_REMINDER)
            .setContentIntent(open)
            .setAutoCancel(true)
            .build()
        ctx.getSystemService(NotificationManager::class.java)?.notify(id, n)
    }
}
