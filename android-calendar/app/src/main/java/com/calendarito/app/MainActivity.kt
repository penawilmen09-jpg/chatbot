package com.calendarito.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.NotificationManager
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.provider.Settings
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient

class MainActivity : Activity() {

    private lateinit var web: WebView
    private var pageReady = false
    private var pendingDate: String? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true // guarda los planes en el teléfono
            settings.allowFileAccess = true
            settings.mediaPlaybackRequiresUserGesture = false // la mascota saluda al abrir
            overScrollMode = View.OVER_SCROLL_NEVER
            isVerticalScrollBarEnabled = false
            setBackgroundColor(Color.parseColor("#FFE3F0"))
            webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView, url: String) {
                    pageReady = true
                    pendingDate?.let { openDay(it) }
                    pendingDate = null
                }
            }
            addJavascriptInterface(Bridge(), "Android")
        }
        Reminders.ensureChannel(this)
        Alarms.ensureChannel(this)
        setContentView(web)
        pendingDate = intent?.getStringExtra(EXTRA_DATE)
        if (savedInstanceState != null) web.restoreState(savedInstanceState)
        else web.loadUrl("file:///android_asset/index.html")
    }

    /** Al tocar una notificación con la app ya abierta. */
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        val date = intent.getStringExtra(EXTRA_DATE) ?: return
        if (pageReady) openDay(date) else pendingDate = date
    }

    /** Abre en la interfaz el día del plan (fecha en formato aaaa-mm-dd). */
    private fun openDay(date: String) {
        if (!DATE_RE.matches(date)) return
        web.evaluateJavascript("window.openDay && window.openDay('$date')", null)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    @Deprecated("Usado para cerrar la hoja inferior con el botón atrás")
    override fun onBackPressed() {
        web.evaluateJavascript("window.handleBack ? window.handleBack() : false") { result ->
            @Suppress("DEPRECATION")
            if (result != "true") super.onBackPressed()
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQ_NOTIF && grantResults.firstOrNull() != PackageManager.PERMISSION_GRANTED) {
            web.evaluateJavascript("window.onNotifDenied && window.onNotifDenied()", null)
        }
    }

    inner class Bridge {
        /** Recibe de la interfaz la lista de próximos avisos y programa las alarmas. */
        @JavascriptInterface
        fun scheduleReminders(json: String) {
            Reminders.save(this@MainActivity, json)
            Reminders.scheduleAll(this@MainActivity)
        }

        /** Pide permiso de notificaciones (Android 13+) la primera vez que se crea un aviso. */
        @JavascriptInterface
        fun ensureNotifications() {
            runOnUiThread {
                if (Build.VERSION.SDK_INT >= 33 &&
                    checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                ) {
                    requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQ_NOTIF)
                } else if (getSystemService(NotificationManager::class.java)?.areNotificationsEnabled() == false) {
                    web.evaluateJavascript("window.onNotifDenied && window.onNotifDenied()", null)
                }
            }
        }

        /** Alarma animada de prueba: suena en 10 segundos. */
        @JavascriptInterface
        fun testAlarm(json: String) = Alarms.test(this@MainActivity, json)

        /** En Android 14+ el permiso de pantalla completa puede venir apagado. */
        @JavascriptInterface
        fun fullScreenOk(): Boolean =
            Build.VERSION.SDK_INT < 34 || getSystemService(NotificationManager::class.java).canUseFullScreenIntent()

        @JavascriptInterface
        fun openFullScreenSettings() = runOnUiThread {
            if (Build.VERSION.SDK_INT >= 34) {
                try {
                    startActivity(Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:$packageName")))
                } catch (e: Exception) {
                    startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName))
                }
            }
        }

        @JavascriptInterface
        fun setBarColor(hex: String, dark: Boolean) {
            runOnUiThread {
                val color = try { Color.parseColor(hex) } catch (e: Exception) { return@runOnUiThread }
                window.statusBarColor = color
                window.navigationBarColor = color
                web.setBackgroundColor(color)
                @Suppress("DEPRECATION")
                var flags = window.decorView.systemUiVisibility
                @Suppress("DEPRECATION")
                val light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
                flags = if (dark) flags and light.inv() else flags or light
                @Suppress("DEPRECATION")
                window.decorView.systemUiVisibility = flags
            }
        }

        @JavascriptInterface
        fun vibrate(ms: Long) {
            val v = getSystemService(Vibrator::class.java) ?: return
            if (!v.hasVibrator()) return
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(ms.coerceIn(1, 200), VibrationEffect.DEFAULT_AMPLITUDE))
        }
    }

    companion object {
        private const val REQ_NOTIF = 7
        const val EXTRA_DATE = "date"
        private val DATE_RE = Regex("\\d{4}-\\d{2}-\\d{2}")
    }
}
