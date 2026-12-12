package com.hana.styleacademy;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.util.Locale;

public class MainActivity extends Activity {
    private static final String LIVE_URL = "https://glmstar746383.github.io/Hana-s-Style-Academy/";
    private static final String OFFLINE_URL = "file:///android_asset/game/index.html";

    private WebView webView;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private boolean fellBackToOffline = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowFileAccessFromFileURLs(true);
        settings.setAllowUniversalAccessFromFileURLs(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        tts = new TextToSpeech(this, status -> {
            if (status == TextToSpeech.SUCCESS) {
                ttsReady = true;
            }
        });

        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void speak(final String text, final String lang, final float rate) {
                runOnUiThread(() -> {
                    if (!ttsReady || tts == null || text == null || text.isEmpty()) return;
                    Locale loc = (lang != null && lang.toLowerCase(Locale.ROOT).startsWith("en"))
                        ? Locale.US
                        : new Locale("vi", "VN");
                    tts.setLanguage(loc);
                    tts.setSpeechRate(rate > 0 ? rate : 0.9f);
                    tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "hana_tts");
                });
            }
        }, "AndroidTTS");

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onJsAlert(WebView view, String url, String message, final JsResult result) {
                new AlertDialog.Builder(MainActivity.this)
                    .setMessage(message)
                    .setPositiveButton("OK", (dialog, which) -> result.confirm())
                    .setOnCancelListener(dialog -> result.cancel())
                    .show();
                return true;
            }
        });

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request != null && request.isForMainFrame() && !fellBackToOffline) {
                    String reqUrl = request.getUrl() != null ? request.getUrl().toString() : "";
                    if (reqUrl.startsWith("https://")) {
                        fellBackToOffline = true;
                        view.loadUrl(OFFLINE_URL);
                    }
                }
            }
        });

        if (isOnline()) {
            settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
            webView.loadUrl(LIVE_URL);
        } else {
            fellBackToOffline = true;
            webView.loadUrl(OFFLINE_URL);
        }
    }

    private boolean isOnline() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return false;
            Network nw = cm.getActiveNetwork();
            if (nw == null) return false;
            NetworkCapabilities caps = cm.getNetworkCapabilities(nw);
            return caps != null && (
                caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) ||
                caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) ||
                caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)
            );
        } catch (Exception e) {
            return false;
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null) {
            webView.evaluateJavascript(
                "(function(){var b=document.getElementById('btn-back');if(b&&!b.classList.contains('hidden')){b.click();return '1';}return '0';})();",
                val -> {
                    if (!"\"1\"".equals(val)) {
                        runOnUiThread(() -> MainActivity.super.onBackPressed());
                    }
                }
            );
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (tts != null) {
            tts.stop();
            tts.shutdown();
        }
        if (webView != null) {
            webView.destroy();
        }
        super.onDestroy();
    }
}
