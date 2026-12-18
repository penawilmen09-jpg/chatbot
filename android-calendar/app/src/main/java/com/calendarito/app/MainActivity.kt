package com.calendarito.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.NotificationManager
import android.content.pm.PackageManager
import android.graphics.Color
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

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true // guarda los planes en el teléfono
            settings.allowFileAccess = true
            overScrollMode = View.OVER_SCROLL_NEVER
            isVerticalScrollBarEnabled = false
            setBackgroundColor(Color.parseColor("#FFE3F0"))
            webViewClient = WebViewClient()
            addJavascriptInterface(Bridge(), "Android")
        }
        Reminders.ensureChannel(this)
        setContentView(web)
        if (savedInstanceState != null) web.restoreState(savedInstanceState)
        else web.loadUrl("file:///android_asset/index.html")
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

    companion object { private const val REQ_NOTIF = 7 }
}
