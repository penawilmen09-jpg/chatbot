package com.hiloahilo.juego;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.ConsumeParams;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Google Play Billing for Hilo a Hilo, exposed to the game as window.HiloBilling.
 *
 * Flow for every purchase (new, pending that completes later, or found on start-up):
 *   Google Play reports it -> PURCHASED? -> verify (signature with the Play license key,
 *   plus the optional server check) -> tell the game, which delivers ONCE per purchase
 *   token -> the game calls finish() -> consume (packs) or acknowledge (non-consumables).
 * Purchases are never delivered before verification, and nothing is consumed before
 * the game has delivered it, so a crash in between cannot lose or duplicate a pack.
 * No card data is ever seen by the app: payment happens inside Google Play.
 */
public class BillingBridge implements PurchasesUpdatedListener {
    private final Activity activity;
    private final WebView web;
    private final BillingClient client;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final Map<String, ProductDetails> details = new HashMap<>();
    private final Map<String, String> types = new HashMap<>();          // productId -> consumable | nonconsumable
    private final Map<String, Purchase> awaitingFinish = new HashMap<>(); // token -> purchase delivered to the game
    private final Set<String> reported = new HashSet<>();
    private long retryDelay = 1000;
    private boolean connecting = false;

    BillingBridge(Activity activity, WebView web) {
        this.activity = activity;
        this.web = web;
        this.client = BillingClient.newBuilder(activity)
                .setListener(this)
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .build();
    }

    // ---------- called from JavaScript ----------
    @JavascriptInterface public void connect() { main.post(this::startConnection); }

    @JavascriptInterface public void queryProducts(String json) {
        main.post(() -> {
            try {
                JSONArray arr = new JSONArray(json);
                List<QueryProductDetailsParams.Product> list = new ArrayList<>();
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject o = arr.getJSONObject(i);
                    types.put(o.getString("id"), o.getString("type"));
                    list.add(QueryProductDetailsParams.Product.newBuilder()
                            .setProductId(o.getString("id"))
                            .setProductType(BillingClient.ProductType.INAPP).build());
                }
                client.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(list).build(),
                        (result, productDetails) -> {
                            JSONArray out = new JSONArray();
                            if (result.getResponseCode() == BillingClient.BillingResponseCode.OK && productDetails != null) {
                                for (ProductDetails d : productDetails) {
                                    details.put(d.getProductId(), d);
                                    ProductDetails.OneTimePurchaseOfferDetails offer = d.getOneTimePurchaseOfferDetails();
                                    try {
                                        out.put(new JSONObject().put("id", d.getProductId())
                                                .put("title", d.getName())
                                                .put("price", offer != null ? offer.getFormattedPrice() : ""));
                                    } catch (Exception ignored) {}
                                }
                            }
                            emit(event("products").putSafe("list", out));
                        });
            } catch (Exception e) {
                emit(event("error").putSafe("where", "products").putSafe("message", "No se pudieron leer los productos."));
            }
        });
    }

    @JavascriptInterface public void buy(String productId) {
        main.post(() -> {
            ProductDetails d = details.get(productId);
            if (d == null || !client.isReady()) {
                emit(event("error").putSafe("where", "buy").putSafe("message", "Este paquete no está disponible ahora."));
                return;
            }
            List<BillingFlowParams.ProductDetailsParams> params = new ArrayList<>();
            params.add(BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(d).build());
            BillingResult r = client.launchBillingFlow(activity, BillingFlowParams.newBuilder().setProductDetailsParamsList(params).build());
            if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) reportError("buy", r);
        });
    }

    /** The game delivered the items for this purchase: now tell Google Play. */
    @JavascriptInterface public void finish(String token, String productId, boolean consumable) {
        main.post(() -> {
            Purchase p = awaitingFinish.remove(token);
            if (p == null) return;
            if (consumable) {
                client.consumeAsync(ConsumeParams.newBuilder().setPurchaseToken(token).build(), (r, t) -> {
                    if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) awaitingFinish.put(token, p); // retried on next start-up
                });
            } else if (!p.isAcknowledged()) {
                client.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(token).build(), r -> {
                    if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) awaitingFinish.put(token, p);
                });
            }
        });
    }

    /** Silent check on start-up/resume: unfinished, pending-now-paid and owned purchases. */
    @JavascriptInterface public void restore() { main.post(() -> queryOwned(false)); }

    /** "Restaurar compras" button. */
    @JavascriptInterface public void restoreManual() { main.post(() -> queryOwned(true)); }

    // ---------- Google Play callbacks ----------
    private void startConnection() {
        if (client.isReady()) { emit(event("ready")); return; }
        if (connecting) return;
        connecting = true;
        client.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(BillingResult r) {
                connecting = false;
                if (r.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    retryDelay = 1000;
                    emit(event("ready"));
                } else {
                    emit(event("error").putSafe("where", "connect").putSafe("message", message(r)));
                    scheduleRetry();
                }
            }
            @Override public void onBillingServiceDisconnected() {
                connecting = false;
                emit(event("disconnected"));
                scheduleRetry();
            }
        });
    }

    private void scheduleRetry() {
        main.postDelayed(this::startConnection, retryDelay);
        retryDelay = Math.min(retryDelay * 2, 60_000);
    }

    @Override public void onPurchasesUpdated(BillingResult r, List<Purchase> purchases) {
        int code = r.getResponseCode();
        if (code == BillingClient.BillingResponseCode.OK && purchases != null) {
            for (Purchase p : purchases) handle(p, false);
        } else if (code == BillingClient.BillingResponseCode.USER_CANCELED) {
            emit(event("canceled"));
        } else if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
            queryOwned(false);
        } else {
            reportError("purchase", r);
        }
    }

    private void queryOwned(boolean manual) {
        if (!client.isReady()) {
            if (manual) emit(event("error").putSafe("where", "restore").putSafe("message", "Sin conexión con Google Play."));
            startConnection();
            return;
        }
        client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(),
                (r, list) -> {
                    if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                        if (manual) reportError("restore", r);
                        return;
                    }
                    JSONArray owned = new JSONArray();
                    for (Purchase p : list) {
                        if (p.getPurchaseState() != Purchase.PurchaseState.PURCHASED) continue;
                        for (String id : p.getProducts()) if ("nonconsumable".equals(types.get(id)) && verifyLocal(p)) owned.put(id);
                        handle(p, true);
                    }
                    emit(event("restored").putSafe("productIds", owned).putSafe("manual", manual));
                });
    }

    private void handle(Purchase p, boolean fromQuery) {
        String token = p.getPurchaseToken();
        String productId = p.getProducts().isEmpty() ? "" : p.getProducts().get(0);
        if (p.getPurchaseState() == Purchase.PurchaseState.PENDING) {
            if (!fromQuery) emit(event("pending").putSafe("productId", productId).putSafe("token", token));
            return;
        }
        if (p.getPurchaseState() != Purchase.PurchaseState.PURCHASED) return;
        boolean consumable = "consumable".equals(types.get(productId));
        if (!consumable && p.isAcknowledged()) return;   // already delivered and finished earlier
        if (reported.contains(token)) return;
        io.execute(() -> {
            boolean ok = verifyLocal(p) && verifyServer(p, productId);
            main.post(() -> {
                if (!ok) { emit(event("verify_failed").putSafe("productId", productId)); return; }
                reported.add(token);
                awaitingFinish.put(token, p);
                emit(event("purchase").putSafe("productId", productId).putSafe("token", token)
                        .putSafe("orderId", p.getOrderId() == null ? "" : p.getOrderId()).putSafe("verified", true));
            });
        });
    }

    // ---------- verification ----------
    private boolean verifyLocal(Purchase p) {
        return Security.verifyPurchase(BuildConfig.PLAY_LICENSE_KEY, p.getOriginalJson(), p.getSignature());
    }

    /** Optional: if VERIFY_URL is set, the server must confirm the purchase with Google too. */
    private boolean verifyServer(Purchase p, String productId) {
        String endpoint = BuildConfig.VERIFY_URL;
        if (endpoint == null || endpoint.isEmpty()) return true;
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(endpoint).openConnection();
            c.setConnectTimeout(10_000);
            c.setReadTimeout(15_000);
            c.setRequestMethod("POST");
            c.setRequestProperty("Content-Type", "application/json");
            c.setDoOutput(true);
            String body = new JSONObject().put("packageName", activity.getPackageName())
                    .put("productId", productId).put("purchaseToken", p.getPurchaseToken()).toString();
            try (OutputStream os = c.getOutputStream()) { os.write(body.getBytes("UTF-8")); }
            if (c.getResponseCode() != 200) return false;
            StringBuilder sb = new StringBuilder();
            byte[] buf = new byte[1024]; int n;
            java.io.InputStream in = c.getInputStream();
            while ((n = in.read(buf)) > 0) sb.append(new String(buf, 0, n, "UTF-8"));
            return new JSONObject(sb.toString()).optBoolean("valid", false);
        } catch (Exception e) {
            return false;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    // ---------- messages to the game ----------
    private void reportError(String where, BillingResult r) {
        emit(event("error").putSafe("where", where).putSafe("code", r.getResponseCode()).putSafe("message", message(r)));
    }

    private static String message(BillingResult r) {
        switch (r.getResponseCode()) {
            case BillingClient.BillingResponseCode.SERVICE_UNAVAILABLE:
            case BillingClient.BillingResponseCode.SERVICE_DISCONNECTED:
            case BillingClient.BillingResponseCode.NETWORK_ERROR:
                return "Sin conexión con Google Play. Revisa tu internet e inténtalo de nuevo.";
            case BillingClient.BillingResponseCode.BILLING_UNAVAILABLE:
                return "Google Play Billing no está disponible en este dispositivo o cuenta.";
            case BillingClient.BillingResponseCode.ITEM_UNAVAILABLE:
                return "Este paquete no está a la venta en tu país todavía.";
            case BillingClient.BillingResponseCode.DEVELOPER_ERROR:
                return "La tienda aún no está configurada en Google Play Console.";
            default:
                return "La compra no se completó. No se hizo ningún cargo.";
        }
    }

    private static Ev event(String type) { return new Ev(type); }

    private void emit(Ev e) {
        final String js = "window.Hilo&&Hilo.billing&&Hilo.billing.onEvent(" + JSONObject.quote(e.toString()) + ")";
        main.post(() -> web.evaluateJavascript(js, null));
    }

    void destroy() {
        io.shutdown();
        if (client.isReady()) client.endConnection();
    }

    /** JSONObject that never throws while building small events. */
    static final class Ev extends JSONObject {
        Ev(String type) { putSafe("type", type); }
        Ev putSafe(String k, Object v) { try { put(k, v); } catch (Exception ignored) {} return this; }
    }
}
