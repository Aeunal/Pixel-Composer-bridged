package io.github.aeunal.composer;

import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

/** Offline host. Only bundled assets may execute with the document bridge. */
public final class Editor extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private static final int OPEN = 10, SAVE = 11;
    private WebView editor;
    private ValueCallback<Uri[]> picker;
    private byte[] pending;
    private final ExecutorService io = Executors.newSingleThreadExecutor();

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        editor = new WebView(this);
        editor.setBackgroundColor(0xff171921);
        // Keep controls clear of cutouts and Android 15 edge-to-edge system bars.
        android.widget.FrameLayout frame = new android.widget.FrameLayout(this);
        frame.addView(editor);
        frame.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        setContentView(frame);
        WebSettings settings = editor.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setDomStorageEnabled(true);
        settings.setJavaScriptEnabled(true);
        editor.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                String url = req.getUrl().toString();
                if (url.startsWith(ORIGIN)) {
                    String name = url.substring(ORIGIN.length());
                    String type = null;
                    switch (name) {
                        case "index.html": type = "text/html"; break;
                        case "style.css": type = "text/css"; break;
                        case "worker.js": case "pipeline.js": case "scheduler.js":
                        case "gpu.js": case "resources.js": case "registry.js": case "session.js": case "execution.js": case "vault.js":
                        case "studio.js": case "graph.js": case "projects.js":
                        case "effects.js": case "desktop.js": case "motion.js": case "engine.js": case "editor.js": type = "text/javascript"; break;
                    }
                    if (type != null) {
                        try {
                            return new WebResourceResponse(type, "utf-8", getAssets().open(name));
                        } catch (IOException ignored) { }
                    }
                }
                return new WebResourceResponse("text/plain", "utf-8", null);
            }
        });
        editor.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                                        FileChooserParams params) {
                if (picker != null) picker.onReceiveValue(null);
                picker = callback;
                String[] types = params.getAcceptTypes();
                String mime = types.length > 0 && types[0].startsWith("image/") ? "image/*" : "*/*";
                try {
                    startActivityForResult(document(Intent.ACTION_OPEN_DOCUMENT, mime), OPEN);
                } catch (ActivityNotFoundException ex) {
                    picker = null;
                    callback.onReceiveValue(null);
                    message("No document picker installed");
                }
                return true;
            }
        });
        editor.addJavascriptInterface(new Documents(), "AndroidFiles");
        editor.loadUrl(ORIGIN + "index.html");
    }

    private Intent document(String action, String mime) {
        return new Intent(action).addCategory(Intent.CATEGORY_OPENABLE).setType(mime);
    }
    private void message(String text) {
        runOnUiThread(() -> Toast.makeText(this, text, Toast.LENGTH_SHORT).show());
    }
    public final class Documents {
        @JavascriptInterface public int memoryClass() {
            android.app.ActivityManager am = (android.app.ActivityManager) getSystemService(ACTIVITY_SERVICE);
            return am.isLowRamDevice() ? -am.getMemoryClass() : am.getMemoryClass();
        }
        @JavascriptInterface public void save(String kind, String data) {
            boolean pxc = "pxc".equals(kind);
            boolean gif = "gif".equals(kind);
            boolean png = "png".equals(kind);
            if ((!png && !pxc && !gif && !"json".equals(kind)) || data.length() > 8000000) {
                message("Export too large");
                return;
            }
            final byte[] bytes;
            try {
                bytes = Base64.decode(data, Base64.NO_WRAP);
            } catch (IllegalArgumentException ex) {
                message("Invalid export");
                return;
            }
            runOnUiThread(() -> {
                if (pending != null) return;
                pending = bytes;
                Intent intent = document(Intent.ACTION_CREATE_DOCUMENT, pxc ? "application/octet-stream" : gif ? "image/gif" : png ? "image/png" : "application/json");
                intent.putExtra(Intent.EXTRA_TITLE, pxc ? "desktop-copy.pxc" : gif ? "composition.gif" : png ? "composition.png" : "composition.pcm.json");
                try {
                    startActivityForResult(intent, SAVE);
                } catch (ActivityNotFoundException ex) {
                    pending = null;
                    message("No document picker installed");
                }
            });
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (uri != null && !"content".equals(uri.getScheme())) uri = null;
        if (request == OPEN && picker != null) {
            picker.onReceiveValue(uri == null ? null : new Uri[]{uri});
            picker = null;
        } else if (request == SAVE) {
            final Uri dest = uri;
            final byte[] bytes = pending;
            pending = null;
            if (dest == null) return;
            if (bytes == null) {
                message("Editor restarted. Please export again.");
                return;
            }
            io.execute(() -> {
                try (OutputStream out = getContentResolver().openOutputStream(dest, "wt")) {
                    if (out == null) throw new IOException();
                    out.write(bytes);
                } catch (IOException | RuntimeException ex) {
                    message("Could not save document");
                    return;
                }
                message("Saved");
            });
        }
    }

    @Override public void onBackPressed() {
        editor.evaluateJavascript("window.handleBack && window.handleBack()", result -> {
            if (!"true".equals(result)) moveTaskToBack(true);
        });
    }

    @Override protected void onDestroy() {
        if (picker != null) picker.onReceiveValue(null);
        editor.destroy();
        io.shutdown();
        super.onDestroy();
    }
}
