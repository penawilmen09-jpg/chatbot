package com.calendarito.app

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONObject

/** Pantalla completa de la alarma animada. Se muestra incluso con el teléfono bloqueado. */
class AlarmActivity : Activity() {

    private lateinit var web: WebView
    private var data = JSONObject()

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true // para leer el look de la mascota
            settings.allowFileAccess = true
            overScrollMode = View.OVER_SCROLL_NEVER
            setBackgroundColor(Color.WHITE)
            webViewClient = WebViewClient()
            addJavascriptInterface(Bridge(), "AlarmBridge")
        }
        setContentView(web)
        show(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        show(intent) // otra alarma llegó mientras esta seguía en pantalla
    }

    private fun show(intent: Intent?) {
        data = Alarms.parse(intent ?: return)
        val page = JSONObject()
            .put("cat", data.optString("cat"))
            .put("name", data.optString("name"))
            .put("time", data.optString("time"))
            .put("snoozes", data.optInt("snoozes"))
        web.loadUrl("file:///android_asset/alarm.html#" + Uri.encode(page.toString()))
    }

    @Deprecated("La alarma se apaga solo con sus botones")
    override fun onBackPressed() {
        // No hace nada a propósito: hay que elegir "5 min más" o apagarla.
    }

    inner class Bridge {
        @JavascriptInterface
        fun stop() = runOnUiThread {
            Alarms.stop(this@AlarmActivity, data.optInt("id"))
            finish()
        }

        @JavascriptInterface
        fun snooze() = runOnUiThread {
            Alarms.snooze(this@AlarmActivity, data)
            finish()
        }

        @JavascriptInterface
        fun vibrate(ms: Long) {
            val v = getSystemService(Vibrator::class.java) ?: return
            if (v.hasVibrator()) v.vibrate(VibrationEffect.createOneShot(ms.coerceIn(1, 200), VibrationEffect.DEFAULT_AMPLITUDE))
        }
    }
}
