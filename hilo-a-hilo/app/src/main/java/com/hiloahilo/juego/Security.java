package com.hiloahilo.juego;

import android.text.TextUtils;
import android.util.Base64;

import java.security.KeyFactory;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;

/**
 * Checks that a purchase really comes from Google Play: the purchase data must
 * be signed with the app's Play license key (a PUBLIC key from Play Console,
 * safe to ship in the APK). No private keys or service credentials live here.
 */
final class Security {
    private Security() {}

    static boolean verifyPurchase(String base64PublicKey, String signedData, String signature) {
        if (TextUtils.isEmpty(base64PublicKey) || TextUtils.isEmpty(signedData) || TextUtils.isEmpty(signature)) {
            return false;
        }
        try {
            byte[] keyBytes = Base64.decode(base64PublicKey, Base64.DEFAULT);
            PublicKey key = KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(keyBytes));
            Signature sig = Signature.getInstance("SHA1withRSA");
            sig.initVerify(key);
            sig.update(signedData.getBytes("UTF-8"));
            return sig.verify(Base64.decode(signature, Base64.DEFAULT));
        } catch (Exception e) {
            return false;
        }
    }
}
