package io.github.aeunal.composer;

import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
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
    private Assistant assistant;
    private ValueCallback<Uri[]> picker;
    private volatile File pending;
    private Uri capture;
    private File captured;
    private static final int CAMERA_GRANT = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
    private final Documents documents = new Documents();
    private final ExecutorService io = Executors.newSingleThreadExecutor();

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        // A killed process may leave an unfinished export in the app cache.
        io.execute(() -> {
            long cutoff = System.currentTimeMillis() - 86400000L;
            File[] files = getCacheDir().listFiles((dir, name) ->
                    (name.startsWith("pcm-export-") && name.endsWith(".part")) || (name.startsWith("capture-") && name.endsWith(".jpg")));
            if (files != null) for (File f : files) if (f.lastModified() < cutoff) f.delete();
        });
        editor = new WebView(this);
        // Android can expose pressure and hover even when WebView flattens
        // the stroke to mouse input. Own only pen strokes inside the pad.
        editor.setOnTouchListener(this::drawWithPen);
        editor.setOnHoverListener((v, e) -> {
            if (isPen(e)) sendPen(e, e.getActionMasked() == MotionEvent.ACTION_HOVER_EXIT ? "leave" : "hover");
            return false;
        });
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
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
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
                        case "fx-index.js": case "fx-graphs.js": case "fx-review.js": case "fx-panel.js":
                        case "cut.js": case "paths.js": case "stage.js": case "compositor.js": case "worker.js": case "pipeline.js": case "scheduler.js":
                        case "streams.js": case "gpu.js": case "resources.js": case "fluid.js": case "volume.js": case "kernels.js": case "registry.js": case "session.js": case "execution.js": case "vault.js":
                        case "cards.js": case "frames.js": case "work.js": case "advice.js": case "tools.js": case "chat.js": case "studio.js": case "parts.js": case "graph.js": case "projects.js": case "archive.js": case "library.js":
                        case "lighting.js": case "particle.js": case "fields.js": case "effects.js": case "values.js": case "desktop.js": case "motion.js": case "raster.js": case "fidelity.js": case "spatial.js": case "engine.js": case "editor.js": type = "text/javascript"; break;
                    }
                    if (name.matches("pixelfx/src/(core|fx)(/[a-z0-9_-]+){1,2}[.]js")) type="text/javascript";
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
                    if(params.isCaptureEnabled() && mime.equals("image/*")) {
                        clearCapture();
                        capture=Uri.parse("content://"+getPackageName()+".photos/capture-"+java.util.UUID.randomUUID()+".jpg");
                        captured=PhotoProvider.file(Editor.this,capture);
                        if(!captured.createNewFile())throw new IOException();
                        Intent camera=new Intent(MediaStore.ACTION_IMAGE_CAPTURE)
                            .putExtra(MediaStore.EXTRA_OUTPUT,capture).addFlags(CAMERA_GRANT);
                        camera.setClipData(ClipData.newRawUri("photo",capture));
                        startActivityForResult(camera,OPEN);
                    } else {
                        startActivityForResult(document(Intent.ACTION_OPEN_DOCUMENT, mime), OPEN);
                    }
                } catch (IOException | RuntimeException ex) {
                    clearCapture();
                    picker = null;
                    callback.onReceiveValue(null);
                    message(params.isCaptureEnabled() ? "Camera unavailable. Choose an image instead." : "No document picker installed");
                }
                return true;
            }
        });
        assistant = new Assistant(this, editor);
        editor.addJavascriptInterface(assistant, "AndroidAI");
        editor.addJavascriptInterface(documents, "AndroidFiles");
        editor.loadUrl(ORIGIN + "index.html");
    }

    private volatile android.graphics.RectF pad;
    private boolean drawing;
    private static boolean isPen(MotionEvent event) {
        int tool = event.getToolType(0);
        return tool == MotionEvent.TOOL_TYPE_STYLUS || tool == MotionEvent.TOOL_TYPE_ERASER;
    }
    private boolean drawWithPen(View view, MotionEvent event) {
        int action = event.getActionMasked();
        if (action == MotionEvent.ACTION_DOWN) {
            android.graphics.RectF hit = pad;
            drawing = isPen(event) && hit != null && hit.contains(
                event.getX()/view.getWidth(), event.getY()/view.getWidth());
        }
        if (!drawing) return false;
        if (action == MotionEvent.ACTION_MOVE) sendPen(event, "move");
        if (action == MotionEvent.ACTION_DOWN) sendPen(event, "down");
        if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) {
            sendPen(event, action == MotionEvent.ACTION_UP ? "up" : "cancel");
            drawing = false;
        }
        return true;
    }
    private void sendPen(MotionEvent e, String action) {
        if (editor.getWidth() <= 0) return;
        StringBuilder js = new StringBuilder("window.penPacket && penPacket('");
        js.append(action).append("',").append(editor.getWidth()).append(",[");
        int last = e.getHistorySize();
        for (int i = "move".equals(action) ? 0 : last; i <= last; i++) {
            if (i < last) js.append(e.getHistoricalX(i)).append(',').append(e.getHistoricalY(i))
                .append(',').append(e.getHistoricalPressure(i)).append(',');
            else js.append(e.getX()).append(',').append(e.getY()).append(',').append(e.getPressure());
        }
        js.append("],").append(e.getToolType(0) == MotionEvent.TOOL_TYPE_ERASER).append(")");
        editor.evaluateJavascript(js.toString(), null);
    }

    private Intent document(String action, String mime) {
        return new Intent(action).addCategory(Intent.CATEGORY_OPENABLE).setType(mime);
    }
    private void message(String text) {
        runOnUiThread(() -> Toast.makeText(this, text, Toast.LENGTH_SHORT).show());
    }
    public final class Documents {
        @JavascriptInterface public void brushBounds(float left, float top, float right, float bottom) {
            pad = right > left && bottom > top ? new android.graphics.RectF(left, top, right, bottom) : null;
        }
        @JavascriptInterface public int memoryClass() {
            android.app.ActivityManager am = (android.app.ActivityManager) getSystemService(ACTIVITY_SERVICE);
            return am.isLowRamDevice() ? -am.getMemoryClass() : am.getMemoryClass();
        }
        private File staged;
        private OutputStream stream;
        private String format;
        private int length;

        @JavascriptInterface public synchronized boolean begin(String kind) {
            if (pending != null || stream != null || !("gif".equals(kind) || "png".equals(kind)
                    || "pxc".equals(kind) || "vtt".equals(kind) || "json".equals(kind))) return false;
            try {
                staged = File.createTempFile("pcm-export-", ".part", getCacheDir());
                stream = new BufferedOutputStream(new FileOutputStream(staged));
                length = 0;
                format = kind;
                return true;
            } catch (IOException e) { abort(); return false; }
        }

        @JavascriptInterface public synchronized boolean append(String data) {
            if (stream == null || data == null || data.length() > 131072) return false;
            try {
                byte[] bytes = Base64.decode(data, Base64.NO_WRAP);
                if (length + bytes.length > 160 * 1024 * 1024) { abort(); return false; }
                stream.write(bytes);
                length += bytes.length;
                return true;
            } catch (IOException | IllegalArgumentException e) { abort(); return false; }
        }

        @JavascriptInterface public synchronized void abort() {
            try { if (stream != null) stream.close(); } catch (IOException ignored) { }
            stream = null;
            if (staged != null) staged.delete();
            staged = null;
        }

        @JavascriptInterface public synchronized boolean finish() {
            if (stream == null || length == 0) { abort(); return false; }
            try { stream.close(); } catch (IOException e) { abort(); return false; }
            stream = null;
            pending = staged;
            staged = null;
            final String kind = format;
            runOnUiThread(() -> {
                boolean pxc = "pxc".equals(kind), gif = "gif".equals(kind), png = "png".equals(kind);
                Intent intent = document(Intent.ACTION_CREATE_DOCUMENT, pxc ? "application/octet-stream" : gif ? "image/gif" : png ? "image/png" : "vtt".equals(kind) ? "text/vtt" : "application/json");
                intent.putExtra(Intent.EXTRA_TITLE, pxc ? "desktop-copy.pxc" : gif ? "composition.gif" : png ? "composition.png" : "vtt".equals(kind) ? "captions.vtt" : "composition.pcm.json");
                try {
                    startActivityForResult(intent, SAVE);
                } catch (ActivityNotFoundException e) {
                    if (pending != null) pending.delete();
                    pending = null;
                    message("No document picker installed");
                }
            });
            return true;
        }
    }

    private void clearCapture(){
        if(capture!=null)revokeUriPermission(capture,CAMERA_GRANT);
        capture=null;
        if(captured!=null)captured.delete();
        captured=null;
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (uri != null && !"content".equals(uri.getScheme())) uri = null;
        if (request == OPEN && picker != null) {
            if(capture!=null){
                revokeUriPermission(capture,CAMERA_GRANT);
                uri=result==RESULT_OK && captured.length()>0 ? capture : null;
                capture=null;
                if(uri==null)clearCapture();
            } else if(uri!=null && (getPackageName()+".photos").equals(uri.getAuthority()))uri=null;
            picker.onReceiveValue(uri == null ? null : new Uri[]{uri});
            picker = null;
        } else if (request == SAVE) {
            final Uri dest = uri;
            final File file = pending;
            pending = null;
            if (dest == null) { if (file != null) file.delete(); return; }
            if (file == null) {
                message("Editor restarted. Please export again.");
                return;
            }
            io.execute(() -> {
                try (InputStream input = new FileInputStream(file);
                     OutputStream out = getContentResolver().openOutputStream(dest, "wt")) {
                    if (out == null) throw new IOException();
                    byte[] buffer = new byte[65536];
                    int count;
                    while ((count = input.read(buffer)) != -1) out.write(buffer, 0, count);
                } catch (IOException | RuntimeException ex) {
                    message("Could not save document");
                    return;
                } finally { file.delete(); }
                message("Saved");
            });
        }
    }

    @Override protected void onStop(){assistant.visibility(true);super.onStop();}
    @Override protected void onStart(){super.onStart();assistant.visibility(false);}
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);
        if("composer.OPEN_ASSISTANT".equals(intent.getAction()))assistant.visibility(false);
    }

    @Override public void onBackPressed() {
        editor.evaluateJavascript("window.handleBack && window.handleBack()", result -> {
            if (!"true".equals(result)) moveTaskToBack(true);
        });
    }

    @Override protected void onDestroy() {
        if (picker != null) picker.onReceiveValue(null);
        documents.abort();
        if (pending != null) pending.delete();
        clearCapture();
        assistant.shutdown();
        editor.destroy();
        io.shutdown();
        super.onDestroy();
    }
}
