package com.hiloahilo.juego;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

/**
 * Hosts the game (assets/index.html) in a full-screen WebView.
 *  - The page is always loaded fresh (restoring a WebView can leave it blank).
 *  - Progress is also kept in SharedPreferences (window.HiloNative).
 *  - Google Play Billing is exposed as window.HiloBilling (BillingBridge).
 *  - Text size ignores the system font scale so the layout always fits.
 *  - Back goes through the game first (dialogs, pause, map); predictive back on Android 13+.
 *  - Content stays clear of the status and navigation bars (edge-to-edge on Android 15+).
 */
public class MainActivity extends Activity {
    private static final String PREFS = "hilo";
    private static final String KEY_SAVE = "save_v3";
    private static final String URL = "file:///android_asset/index.html";
    private WebView web;
    private BillingBridge billing;
    private Object backCallback;

    /** Exposed to JavaScript as window.HiloNative. */
    public static class SaveBridge {
        private final SharedPreferences prefs;
        private final Activity activity;
        SaveBridge(Activity a) { activity = a; prefs = a.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
        /** "Salir" button on the loading-error screen. */
        @JavascriptInterface public void exit() { activity.runOnUiThread(activity::finish); }
        @JavascriptInterface public String load() {
            String v = prefs.getString(KEY_SAVE, "");
            return v.isEmpty() ? prefs.getString("save_v2", "") : v;   // saves from version 1.x
        }
        @JavascriptInterface public void save(String json) {
            if (json != null && json.length() < 500_000) prefs.edit().putString(KEY_SAVE, json).apply();
        }
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        int night = Color.parseColor("#17143A");
        getWindow().getDecorView().setBackgroundColor(night);
        if (Build.VERSION.SDK_INT < 35) {
            getWindow().setStatusBarColor(Color.parseColor("#2C2565"));
            getWindow().setNavigationBarColor(night);
        }

        web = new WebView(this);
        web.setBackgroundColor(night);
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
        billing = new BillingBridge(this, web);
        web.addJavascriptInterface(billing, "HiloBilling");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame()) view.postDelayed(() -> view.loadUrl(URL), 300);
            }
        });
        // keep the game clear of the system bars (Android 15+ draws edge to edge)
        web.setOnApplyWindowInsetsListener((v, insets) -> {
            int top, bottom, left, right;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                top = i.top; bottom = i.bottom; left = i.left; right = i.right;
            } else {
                top = insets.getSystemWindowInsetTop(); bottom = insets.getSystemWindowInsetBottom();
                left = insets.getSystemWindowInsetLeft(); right = insets.getSystemWindowInsetRight();
            }
            v.setPadding(left, top, right, bottom);
            return insets;
        });
        setContentView(web);
        web.loadUrl(URL);

        if (Build.VERSION.SDK_INT >= 33) {
            OnBackInvokedCallback cb = this::handleBack;
            backCallback = cb;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, cb);
        }
    }

    // The game answers true if it handled Back (closed a dialog, paused, or changed screen).
    private void handleBack() {
        if (web == null) { finish(); return; }
        web.evaluateJavascript("window.hiloBack ? window.hiloBack() : false", value -> {
            if (!"true".equals(value)) finish();
        });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() { handleBack(); }   // Android 12 and older

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) web.evaluateJavascript("window.hiloPause && window.hiloPause()", null);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.evaluateJavascript("window.hiloResume && window.hiloResume()", null);
        if (billing != null) billing.restore();   // completes purchases that were pending
    }

    @Override
    protected void onDestroy() {
        if (Build.VERSION.SDK_INT >= 33 && backCallback != null) {
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback((OnBackInvokedCallback) backCallback);
        }
        if (billing != null) billing.destroy();
        if (web != null) {
            web.removeJavascriptInterface("HiloNative");
            web.removeJavascriptInterface("HiloBilling");
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
