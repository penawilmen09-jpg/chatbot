package com.hiloahilo.juego;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Window;
import android.view.WindowInsetsController;
import android.view.WindowManager;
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
 *  - Immersive full screen: status and navigation bars are hidden while playing.
 *    A swipe from the edge shows them for a moment; they hide again on their own,
 *    and immersive mode is re-applied on resume, on focus (after Google Play's
 *    purchase sheet or any system dialog) and whenever the bars come back.
 *    Only the camera cutout (notch) is kept clear, so no control sits under it.
 */
public class MainActivity extends Activity {
    private static final String PREFS = "hilo";
    private static final String KEY_SAVE = "save_v3";
    private static final String URL = "file:///android_asset/index.html";
    private WebView web;
    private BillingBridge billing;
    private Object backCallback;
    private static final String TAG = "HiloImmersive";
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Runnable reHide = this::enterImmersive;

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
        // draw under the camera cutout too; the WebView padding keeps controls out of it
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
                    ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                    : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);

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
        // Padding only for what is really on screen: the cutout always, and the
        // system bars only if they are visible (they are not, in immersive mode).
        web.setOnApplyWindowInsetsListener((v, insets) -> {
            int top = 0, bottom = 0, left = 0, right = 0;
            boolean nav, status;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                top = i.top; bottom = i.bottom; left = i.left; right = i.right;
                nav = insets.isVisible(WindowInsets.Type.navigationBars());
                status = insets.isVisible(WindowInsets.Type.statusBars());
            } else {
                top = insets.getSystemWindowInsetTop(); bottom = insets.getSystemWindowInsetBottom();
                left = insets.getSystemWindowInsetLeft(); right = insets.getSystemWindowInsetRight();
                if (Build.VERSION.SDK_INT >= 28 && insets.getDisplayCutout() != null) {
                    android.view.DisplayCutout dc = insets.getDisplayCutout();
                    top = Math.max(top, dc.getSafeInsetTop()); bottom = Math.max(bottom, dc.getSafeInsetBottom());
                    left = Math.max(left, dc.getSafeInsetLeft()); right = Math.max(right, dc.getSafeInsetRight());
                }
                int f = getWindow().getDecorView().getSystemUiVisibility();
                nav = (f & View.SYSTEM_UI_FLAG_HIDE_NAVIGATION) == 0;
                status = (f & View.SYSTEM_UI_FLAG_FULLSCREEN) == 0;
            }
            v.setPadding(left, top, right, bottom);
            Log.i(TAG, "nav=" + nav + " status=" + status + " padding=" + left + "," + top + "," + right + "," + bottom);
            // if something brought the bars back for good (not the short swipe peek), hide them again
            ui.removeCallbacks(reHide);
            if (nav || status) ui.postDelayed(reHide, 1500);
            return insets;
        });
        setContentView(web);
        enterImmersive();
        web.loadUrl(URL);

        if (Build.VERSION.SDK_INT >= 33) {
            OnBackInvokedCallback cb = this::handleBack;
            backCallback = cb;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, cb);
        }
    }

    /** Official immersive APIs: WindowInsetsController on Android 11+, IMMERSIVE_STICKY flags before. */
    @SuppressWarnings("deprecation")
    private void enterImmersive() {
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
            }
        } else {
            View d = w.getDecorView();
            d.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_FULLSCREEN);
            d.setOnSystemUiVisibilityChangeListener(vis -> {
                if ((vis & View.SYSTEM_UI_FLAG_FULLSCREEN) == 0 || (vis & View.SYSTEM_UI_FLAG_HIDE_NAVIGATION) == 0) {
                    ui.removeCallbacks(reHide);
                    ui.postDelayed(reHide, 1500);
                }
            });
        }
    }

    // Purchase sheet, permission dialogs, notification shade or app switcher closed: hide again.
    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) enterImmersive();
        // notification shade, purchase sheet or a system dialog on top: pause the game
        // so it stops animating while the player is not looking at it
        else if (web != null) web.evaluateJavascript("window.hiloPause && window.hiloPause()", null);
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
        if (web != null) {
            web.evaluateJavascript("window.hiloPause && window.hiloPause()", null);
            web.onPause();          // stop WebView drawing and animations in the background
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        enterImmersive();
        if (web != null) web.evaluateJavascript("window.hiloResume && window.hiloResume()", null);
        if (billing != null) billing.restore();   // completes purchases that were pending
    }

    @Override
    protected void onDestroy() {
        ui.removeCallbacksAndMessages(null);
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
