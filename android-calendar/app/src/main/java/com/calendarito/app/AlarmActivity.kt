package com.calendarito.app

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.app.NotificationManager
import android.graphics.Color
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONObject

/**
 * Pantalla completa de la alarma animada. Se muestra incluso con el teléfono bloqueado.
 * Mientras está abierta, ella misma hace sonar la alarma y la voz de la mascota
 * (las dos por el volumen de alarma). Si se cierra sin apagarla, la notificación vuelve a sonar.
 */
class AlarmActivity : Activity() {

    private lateinit var web: WebView
    private var data = JSONObject()
    private var ring: MediaPlayer? = null
    private var voice: MediaPlayer? = null
    private var handled = false
    private var ringVol = 0.25f
    private val main = Handler(Looper.getMainLooper())
    private val alarmAttrs = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()
    private val rampUp = object : Runnable {
        override fun run() { // el timbre empieza suave y va subiendo
            ringVol = (ringVol + 0.08f).coerceAtMost(1f)
            if (voice == null) ring?.setVolume(ringVol, ringVol)
            if (ringVol < 1f) main.postDelayed(this, 1500)
        }
    }
    private val timeout = Runnable { // a los 10 minutos se rinde, igual que la notificación
        handled = true
        Alarms.stop(this, data.optInt("id"))
        finish()
    }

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
            settings.mediaPlaybackRequiresUserGesture = false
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

    override fun onStart() {
        super.onStart()
        if (handled) return
        // La pantalla ya está visible: callamos la notificación y sonamos desde aquí.
        getSystemService(NotificationManager::class.java)?.cancel(data.optInt("id"))
        startRing()
        main.removeCallbacks(timeout)
        main.postDelayed(timeout, 10 * 60 * 1000L)
    }

    override fun onStop() {
        super.onStop()
        stopSounds()
        main.removeCallbacks(timeout)
        // Se fue sin apagarla ni posponerla (botón de inicio, apagó la pantalla…): que siga sonando.
        if (!handled && !isChangingConfigurations) Alarms.ring(this, data)
    }

    override fun onDestroy() {
        stopSounds()
        main.removeCallbacksAndMessages(null)
        super.onDestroy()
    }

    private fun startRing() {
        if (ring != null) return
        val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
            ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION) ?: return
        ring = try {
            MediaPlayer().apply {
                setAudioAttributes(alarmAttrs)
                setDataSource(this@AlarmActivity, uri)
                isLooping = true
                ringVol = 0.25f
                setVolume(ringVol, ringVol)
                prepare()
                start()
            }
        } catch (e: Exception) { null }
        main.removeCallbacks(rampUp)
        main.postDelayed(rampUp, 1500)
    }

    /** Voz de la mascota: baja el timbre, habla y luego lo vuelve a subir. */
    private fun say(clip: String) {
        if (!Regex("[a-z0-9_]{1,40}").matches(clip) || handled && clip != "alarma_ok" && clip != "despertar_ok" && clip != "alarma_snooze") return
        voice?.release(); voice = null
        try {
            val fd = assets.openFd("voice/$clip.mp3")
            voice = MediaPlayer().apply {
                setAudioAttributes(alarmAttrs)
                setDataSource(fd.fileDescriptor, fd.startOffset, fd.length)
                fd.close()
                setOnCompletionListener { mp ->
                    mp.release()
                    if (voice === mp) { voice = null; ring?.setVolume(ringVol, ringVol) }
                }
                prepare()
            }
            ring?.setVolume(0.12f * ringVol, 0.12f * ringVol)
            voice?.start()
        } catch (e: Exception) {
            voice?.release(); voice = null
            ring?.setVolume(ringVol, ringVol)
        }
    }

    private fun stopSounds() {
        main.removeCallbacks(rampUp)
        ring?.let { try { it.stop() } catch (_: Exception) {}; it.release() }
        ring = null
        voice?.release(); voice = null
    }

    private fun show(intent: Intent?) {
        data = Alarms.parse(intent ?: return)
        handled = false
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

    /** Al apagar, el timbre calla ya, pero dejamos que la mascota termine su frase. */
    private fun finishAfterVoice() {
        main.removeCallbacks(rampUp)
        ring?.let { try { it.stop() } catch (_: Exception) {}; it.release() }
        ring = null
        main.postDelayed({ finish() }, if (voice != null) 1800L else 0L)
    }

    inner class Bridge {
        @JavascriptInterface
        fun stop() = runOnUiThread {
            handled = true
            Alarms.stop(this@AlarmActivity, data.optInt("id"))
            finishAfterVoice()
        }

        @JavascriptInterface
        fun snooze() = runOnUiThread {
            handled = true
            Alarms.snooze(this@AlarmActivity, data)
            finishAfterVoice()
        }

        @JavascriptInterface
        fun say(clip: String) = runOnUiThread { this@AlarmActivity.say(clip) }

        @JavascriptInterface
        fun vibrate(ms: Long) {
            val v = getSystemService(Vibrator::class.java) ?: return
            if (v.hasVibrator()) v.vibrate(VibrationEffect.createOneShot(ms.coerceIn(1, 200), VibrationEffect.DEFAULT_AMPLITUDE))
        }
    }
}
