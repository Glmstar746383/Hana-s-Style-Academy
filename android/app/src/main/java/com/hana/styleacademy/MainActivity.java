package com.hana.styleacademy;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.speech.tts.TextToSpeech;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends Activity {
    private static final String VIRTUAL_HOST = "hana.local";
    private static final String START_URL = "https://hana.local/index.html";
    private static final String REMOTE_BASE = "https://glmstar746383.github.io/Hana-s-Style-Academy/";
    private static final int BUNDLED_VERSION = 38;
    private static final String PREFS_NAME = "hana_updater_prefs";
    private static final String KEY_LOCAL_VERSION = "local_version";

    private static final int REQ_FILE_CHOOSER = 1001;
    private static final int REQ_CAMERA_CAPTURE = 1002;
    private static final int REQ_AVATAR_GALLERY = 1003;
    private static final int REQ_AVATAR_CAMERA = 1004;
    private static final int REQ_PERM_CAMERA = 2001;
    private static final int REQ_PERM_GALLERY = 2002;

    private WebView webView;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private volatile boolean updating = false;
    private ValueCallback<Uri[]> filePathCallback;
    private volatile String pendingAvatarDataUrl = null;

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
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);

        tts = new TextToSpeech(this, status -> {
            if (status == TextToSpeech.SUCCESS) {
                ttsReady = true;
            }
        });

        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void speak(final String text, final String lang, final float rate) {
                speakWithVolume(text, lang, rate, 1.0f);
            }

            @JavascriptInterface
            public void speakWithVolume(final String text, final String lang, final float rate, final float volume) {
                runOnUiThread(() -> {
                    if (!ttsReady || tts == null || text == null || text.isEmpty()) return;
                    float v = Math.max(0f, Math.min(1f, volume));
                    if (v <= 0.001f) { tts.stop(); return; }
                    Locale loc = (lang != null && lang.toLowerCase(Locale.ROOT).startsWith("en"))
                        ? Locale.US
                        : new Locale("vi", "VN");
                    tts.setLanguage(loc);
                    tts.setSpeechRate(rate > 0 ? rate : 0.9f);
                    Bundle params = new Bundle();
                    params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, v);
                    tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, "hana_tts");
                });
            }
        }, "AndroidTTS");

        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void captureFromCamera() {
                runOnUiThread(() -> {
                    if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                        requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_PERM_CAMERA);
                    } else {
                        launchNativeCamera();
                    }
                });
            }

            @JavascriptInterface
            public void pickFromGallery() {
                runOnUiThread(() -> {
                    String perm = (Build.VERSION.SDK_INT >= 33)
                        ? Manifest.permission.READ_MEDIA_IMAGES
                        : Manifest.permission.READ_EXTERNAL_STORAGE;
                    if (checkSelfPermission(perm) != PackageManager.PERMISSION_GRANTED) {
                        requestPermissions(new String[]{perm}, REQ_PERM_GALLERY);
                    } else {
                        launchNativeGallery();
                    }
                });
            }
        }, "AndroidAvatar");

        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public int getLocalVersion() {
                SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                return prefs.getInt(KEY_LOCAL_VERSION, BUNDLED_VERSION);
            }

            @JavascriptInterface
            public void checkAndUpdate() {
                if (updating) return;
                updating = true;
                new Thread(() -> runUpdateCheck()).start();
            }
        }, "AndroidUpdater");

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

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("image/*");
                startActivityForResult(Intent.createChooser(intent, "Chọn ảnh đại diện"), REQ_FILE_CHOOSER);
                return true;
            }
        });

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (request == null || request.getUrl() == null) return null;
                if (!VIRTUAL_HOST.equals(request.getUrl().getHost())) {
                    return super.shouldInterceptRequest(view, request);
                }
                String path = request.getUrl().getPath();
                if (path == null || path.isEmpty() || "/".equals(path)) {
                    path = "index.html";
                } else if (path.startsWith("/")) {
                    path = path.substring(1);
                }
                if (path.contains("..")) return null;
                return openLocalOrAsset(path);
            }
        });

        webView.loadUrl(START_URL);
    }

    private void launchNativeCamera() {
        try {
            Intent camIntent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            startActivityForResult(camIntent, REQ_AVATAR_CAMERA);
        } catch (Exception e) {
            new AlertDialog.Builder(this)
                .setMessage("Không thể mở Camera trên thiết bị này.")
                .setPositiveButton("OK", null)
                .show();
        }
    }

    private void launchNativeGallery() {
        if (Build.VERSION.SDK_INT >= 33) {
            try {
                Intent picker = new Intent(MediaStore.ACTION_PICK_IMAGES);
                picker.setType("image/*");
                startActivityForResult(picker, REQ_AVATAR_GALLERY);
                return;
            } catch (Exception ignored) {}
        }
        try {
            Intent pick = new Intent(Intent.ACTION_PICK);
            pick.setDataAndType(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, "image/*");
            startActivityForResult(pick, REQ_AVATAR_GALLERY);
        } catch (Exception e) {
            try {
                Intent get = new Intent(Intent.ACTION_GET_CONTENT);
                get.addCategory(Intent.CATEGORY_OPENABLE);
                get.setType("image/*");
                startActivityForResult(Intent.createChooser(get, "Chọn ảnh đại diện"), REQ_AVATAR_GALLERY);
            } catch (Exception ignored) {}
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
        if (requestCode == REQ_PERM_CAMERA) {
            if (granted) launchNativeCamera();
            else new AlertDialog.Builder(this).setMessage("Em Hana cần cấp quyền Camera để chụp ảnh đại diện nhé!").setPositiveButton("OK", null).show();
        } else if (requestCode == REQ_PERM_GALLERY) {
            if (granted) launchNativeGallery();
            else launchNativeGallery(); // Photo picker on modern Android may still work without storage perm
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_AVATAR_CAMERA && resultCode == RESULT_OK && data != null && data.getExtras() != null) {
            Object extra = data.getExtras().get("data");
            if (extra instanceof Bitmap) {
                deliverBitmapToJs((Bitmap) extra);
            }
            return;
        }
        if (requestCode == REQ_AVATAR_GALLERY && resultCode == RESULT_OK && data != null && data.getData() != null) {
            try (InputStream is = getContentResolver().openInputStream(data.getData())) {
                Bitmap bmp = BitmapFactory.decodeStream(is);
                if (bmp != null) deliverBitmapToJs(bmp);
            } catch (Exception ignored) {}
            return;
        }
        if (filePathCallback != null) {
            Uri[] results = (requestCode == REQ_FILE_CHOOSER)
                ? WebChromeClient.FileChooserParams.parseResult(resultCode, data)
                : null;
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
        }
    }

    private void deliverBitmapToJs(Bitmap src) {
        try {
            int minSide = Math.min(src.getWidth(), src.getHeight());
            int x = (src.getWidth() - minSide) / 2;
            int y = (src.getHeight() - minSide) / 2;
            Bitmap square = Bitmap.createBitmap(src, x, y, minSide, minSide);
            Bitmap scaled = Bitmap.createScaledBitmap(square, 256, 256, true);
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            scaled.compress(Bitmap.CompressFormat.JPEG, 85, bos);
            String b64 = Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP);
            String dataUrl = "data:image/jpeg;base64," + b64;
            pendingAvatarDataUrl = dataUrl;
            runOnUiThread(() -> {
                if (webView != null) {
                    webView.postDelayed(() -> {
                        if (pendingAvatarDataUrl != null && webView != null) {
                            String url = pendingAvatarDataUrl;
                            pendingAvatarDataUrl = null;
                            webView.evaluateJavascript("if(window.onNativeAvatarPicked)window.onNativeAvatarPicked(" + JSONObject.quote(url) + ");", null);
                        }
                    }, 150);
                }
            });
        } catch (Exception ignored) {}
    }

    @Override
    protected void onPause() {
        if (webView != null) {
            webView.evaluateJavascript("if(window.onAppBackgrounded)window.onAppBackgrounded(true);", null);
            webView.onPause();
            webView.pauseTimers();
        }
        if (tts != null) tts.stop();
        super.onPause();
    }

    @Override
    protected void onStop() {
        if (webView != null) {
            webView.evaluateJavascript("if(window.onAppBackgrounded)window.onAppBackgrounded(true);", null);
        }
        if (tts != null) tts.stop();
        super.onStop();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
            webView.resumeTimers();
            webView.evaluateJavascript("if(window.onAppBackgrounded)window.onAppBackgrounded(false);", null);
            if (pendingAvatarDataUrl != null) {
                webView.postDelayed(() -> {
                    if (pendingAvatarDataUrl != null && webView != null) {
                        String url = pendingAvatarDataUrl;
                        pendingAvatarDataUrl = null;
                        webView.evaluateJavascript("if(window.onNativeAvatarPicked)window.onNativeAvatarPicked(" + JSONObject.quote(url) + ");", null);
                    }
                }, 150);
            }
        }
    }

    private WebResourceResponse openLocalOrAsset(String relPath) {
        String mime = guessMime(relPath);
        String encoding = mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json") ? "UTF-8" : null;
        try {
            File liveFile = new File(new File(getFilesDir(), "live_game"), relPath);
            if (liveFile.exists() && liveFile.isFile()) {
                return new WebResourceResponse(mime, encoding, new FileInputStream(liveFile));
            }
            InputStream assetIn = getAssets().open("game/" + relPath);
            return new WebResourceResponse(mime, encoding, assetIn);
        } catch (Exception e) {
            return null;
        }
    }

    private String guessMime(String path) {
        String p = path.toLowerCase(Locale.ROOT);
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".mp3")) return "audio/mpeg";
        return "application/octet-stream";
    }

    private void notifyUpdateStatus(final String status, final String message) {
        runOnUiThread(() -> {
            if (webView == null) return;
            String js = "if(window.onAppUpdateStatus)window.onAppUpdateStatus(" +
                JSONObject.quote(status) + "," + JSONObject.quote(message) + ");";
            webView.evaluateJavascript(js, null);
        });
    }

    private void runUpdateCheck() {
        try {
            if (!isOnline()) {
                notifyUpdateStatus("offline", "Vui lòng bật WiFi/4G để kiểm tra cập nhật!");
                return;
            }
            notifyUpdateStatus("checking", "Đang kiểm tra bản cập nhật mới...");

            String manifestJson = downloadText(REMOTE_BASE + "version.json?t=" + System.currentTimeMillis());
            JSONObject obj = new JSONObject(manifestJson);
            int remoteVersion = obj.optInt("version", 0);

            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
            int localVersion = prefs.getInt(KEY_LOCAL_VERSION, BUNDLED_VERSION);
            if (remoteVersion <= localVersion) {
                notifyUpdateStatus("latest", "Game đã là bản mới nhất (v" + localVersion + ")!");
                return;
            }

            JSONArray files = obj.optJSONArray("files");
            if (files == null || files.length() == 0) {
                notifyUpdateStatus("error", "Danh sách tệp cập nhật trống.");
                return;
            }

            File liveDir = new File(getFilesDir(), "live_game");
            for (int i = 0; i < files.length(); i++) {
                String rel = files.optString(i, "");
                if (rel.isEmpty() || rel.contains("..")) continue;
                notifyUpdateStatus("downloading", "Đang tải (" + (i + 1) + "/" + files.length() + "): " + rel);
                byte[] data = downloadBytes(REMOTE_BASE + rel + "?t=" + System.currentTimeMillis());
                File outFile = new File(liveDir, rel);
                File parent = outFile.getParentFile();
                if (parent != null && !parent.exists()) parent.mkdirs();
                File tmpFile = new File(liveDir, rel + ".tmp");
                try (FileOutputStream fos = new FileOutputStream(tmpFile)) {
                    fos.write(data);
                }
                if (outFile.exists()) outFile.delete();
                tmpFile.renameTo(outFile);
            }

            prefs.edit().putInt(KEY_LOCAL_VERSION, remoteVersion).apply();
            notifyUpdateStatus("updated", "Đã cập nhật lên v" + remoteVersion + "! Đang tải lại...");
            runOnUiThread(() -> {
                if (webView != null) webView.reload();
            });
        } catch (Exception e) {
            notifyUpdateStatus("error", "Không thể kết nối máy chủ cập nhật.");
        } finally {
            updating = false;
        }
    }

    private String downloadText(String urlStr) throws Exception {
        return new String(downloadBytes(urlStr), StandardCharsets.UTF_8);
    }

    private byte[] downloadBytes(String urlStr) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setConnectTimeout(10000);
        conn.setReadTimeout(15000);
        conn.setUseCaches(false);
        try (InputStream in = new BufferedInputStream(conn.getInputStream());
             ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) != -1) {
                bos.write(buf, 0, n);
            }
            return bos.toByteArray();
        } finally {
            conn.disconnect();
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
