package com.hiloahilo.juego;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * Hosts the game (assets/index.html) in a full-screen WebView.
 *
 * v1.1 fixes:
 *  - The page is always loaded fresh. v1.0 called WebView.restoreState() when
 *    Android recreated the activity, which can leave a blank WebView.
 *  - Progress is also kept in SharedPreferences (HiloNative bridge), so it
 *    survives even if the WebView's storage is cleared.
 *  - Text size ignores the system font scale, so the layout always fits.
 *  - The game is paused and muted when the app goes to the background.
 */
public class MainActivity extends Activity {
    private static final String PREFS = "hilo";
    private static final String KEY_SAVE = "save_v2";
    private WebView web;

    /** Exposed to JavaScript as window.HiloNative. */
    public static class SaveBridge {
        private final SharedPreferences prefs;
        SaveBridge(Context ctx) { prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
        @JavascriptInterface public String load() { return prefs.getString(KEY_SAVE, ""); }
        @JavascriptInterface public void save(String json) {
            if (json != null && json.length() < 200_000) prefs.edit().putString(KEY_SAVE, json).apply();
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        int felt = Color.parseColor("#1D5652");
        getWindow().setStatusBarColor(felt);
        getWindow().setNavigationBarColor(felt);

        web = new WebView(this);
        web.setBackgroundColor(felt);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        web.addJavascriptInterface(new SaveBridge(this), "HiloNative");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                // If the main page itself failed, try once more instead of showing nothing.
                if (req.isForMainFrame()) view.postDelayed(() -> view.loadUrl("file:///android_asset/index.html"), 300);
            }
        });
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) web.evaluateJavascript("window.hiloPause && window.hiloPause()", null);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.evaluateJavascript("window.hiloResume && window.hiloResume()", null);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        // The game answers true if it handled Back (closed a dialog, paused, or changed screen).
        web.evaluateJavascript("window.hiloBack ? window.hiloBack() : false", value -> {
            if (!"true".equals(value)) finish();
        });
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.removeJavascriptInterface("HiloNative");
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
