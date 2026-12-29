package io.github.aeunal.composer;

import android.app.Activity;
import android.content.*;
import android.os.*;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.spec.MGF1ParameterSpec;
import java.util.concurrent.*;
import javax.crypto.Cipher;
import javax.crypto.spec.*;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

/** Single-endpoint chat transport. The browser and tools never receive credentials. */
public final class Assistant {
    private static final String ALIAS = "pcm-assistant-1";
    private final Activity owner;
    private final WebView web;
    private final ExecutorService queue = Executors.newSingleThreadExecutor();
    private volatile HttpsURLConnection active;
    private volatile int generation;
    private volatile JSONObject config;
    private String status = "Not configured";

    Assistant(Activity owner, WebView web) {
        this.owner = owner;
        this.web = web;
        try {
            byte[] bytes;
            File imported = new File(owner.getFilesDir(), "assistant.pca");
            try (InputStream in = imported.exists() ? new FileInputStream(imported)
                    : owner.getAssets().open("assistant.pca")) {
                bytes = read(in, 9000);
            }
            config = open(bytes);
        } catch (FileNotFoundException missing) {
            status = "Not configured";
        } catch (Exception invalid) {
            status = "Configuration unavailable on this device";
        }
    }
    private static KeyStore keyStore() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        return store;
    }
    private synchronized PublicKey deviceKey() throws Exception {
            KeyStore store = keyStore();
            if (!store.containsAlias(ALIAS)) {
                KeyPairGenerator gen = KeyPairGenerator.getInstance("RSA", "AndroidKeyStore");
                gen.initialize(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_DECRYPT)
                        .setKeySize(2048).setDigests(KeyProperties.DIGEST_SHA256, KeyProperties.DIGEST_SHA1)
                        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_RSA_OAEP).build());
                gen.generateKeyPair();
            }
            return store.getCertificate(ALIAS).getPublicKey();
    }
    @JavascriptInterface public String copyDeviceKey() {
        try {
            String key = Base64.encodeToString(deviceKey().getEncoded(), Base64.NO_WRAP);
            owner.runOnUiThread(() -> {
                ClipboardManager clipboard = (ClipboardManager) owner.getSystemService(Context.CLIPBOARD_SERVICE);
                clipboard.setPrimaryClip(ClipData.newPlainText("AI_DEVICE_PUBLIC_KEY", key));
            });
            return "Device public key copied";
        } catch (Exception err) { return "Android Keystore unavailable"; }
    }
    private static JSONObject open(byte[] data) throws Exception {
        if (data.length < 285 || data.length > 9000) throw new IOException();
        Cipher rsa = Cipher.getInstance("RSA/ECB/OAEPPadding");
        rsa.init(Cipher.DECRYPT_MODE, keyStore().getKey(ALIAS, null),
                new OAEPParameterSpec("SHA-256","MGF1",MGF1ParameterSpec.SHA1,PSource.PSpecified.DEFAULT));
        SecretKeySpec key = new SecretKeySpec(rsa.doFinal(data,0,256),"AES");
        Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
        aes.init(Cipher.DECRYPT_MODE,key,new GCMParameterSpec(128,data,256,12));
        aes.updateAAD(ALIAS.getBytes(StandardCharsets.UTF_8));
        JSONObject c = new JSONObject(new String(aes.doFinal(data,268,data.length-268),StandardCharsets.UTF_8));
        URL url = new URL(c.getString("url"));
        if (!url.getProtocol().equals("https") || url.getHost().isEmpty() || url.getUserInfo()!=null ||
                url.getQuery()!=null || url.getRef()!=null || c.getString("model").isEmpty() ||
                c.getString("token").isEmpty()) throw new IOException();
        return c;
    }
    @JavascriptInterface public String info() {
        try {
            JSONObject c = config, result = new JSONObject();
            result.put("ready",c!=null);
            result.put("label",c==null?status:c.getString("model")+" · "+new URL(c.getString("url")).getHost());
            return result.toString();
        } catch (Exception e) { return "{}"; }
    }
    private android.widget.EditText field(android.widget.LinearLayout layout,String label,String value,boolean secret) {
        android.widget.TextView title=new android.widget.TextView(owner);
        title.setText(label);layout.addView(title);
        android.widget.EditText input=new android.widget.EditText(owner);
        input.setSingleLine(true);
        input.setInputType(android.text.InputType.TYPE_CLASS_TEXT |
            (secret?android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD:android.text.InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS));
        input.setImportantForAutofill(android.view.View.IMPORTANT_FOR_AUTOFILL_NO);
        input.setText(value);
        layout.addView(input);
        return input;
    }
    @JavascriptInterface public void configure() {
        owner.runOnUiThread(()->{
            android.widget.LinearLayout form=new android.widget.LinearLayout(owner);
            form.setOrientation(android.widget.LinearLayout.VERTICAL);
            int margin=(int)(20*owner.getResources().getDisplayMetrics().density);
            form.setPadding(margin,margin,margin,margin);
            android.widget.ScrollView scroll=new android.widget.ScrollView(owner);
            scroll.addView(form);
            JSONObject old=config;
            android.widget.EditText base=field(form,"HTTPS base URL including /v1",old==null?"":old.optString("url"),false);
            android.widget.EditText name=field(form,"Model ID",old==null?"":old.optString("model"),false);
            android.widget.EditText token=field(form,"API key", "",true);
            android.app.AlertDialog dialog=new android.app.AlertDialog.Builder(owner)
                .setTitle("Connect a model").setView(scroll)
                .setNegativeButton("Cancel",null).setPositiveButton("Save",null).create();
            dialog.getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
            dialog.show();
            dialog.getButton(android.app.AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
                String endpoint=base.getText().toString().trim().replaceAll("/+$","");
                String model=name.getText().toString().trim(),value=token.getText().toString().trim();
                if(!endpoint.startsWith("https://")||model.isEmpty()||value.isEmpty()){
                    android.widget.Toast.makeText(owner,"Enter an HTTPS address, model and key",android.widget.Toast.LENGTH_SHORT).show();
                    return;
                }
                token.setText("");dialog.dismiss();
                queue.execute(()->{
                    boolean saved=false;
                    try {
                        JSONObject c=new JSONObject().put("url",endpoint).put("model",model).put("token",value);
                        byte[] secret=new byte[32],iv=new byte[12];
                        SecureRandom random=new SecureRandom();random.nextBytes(secret);random.nextBytes(iv);
                        Cipher rsa=Cipher.getInstance("RSA/ECB/OAEPPadding");
                        rsa.init(Cipher.ENCRYPT_MODE,deviceKey(),
                            new OAEPParameterSpec("SHA-256","MGF1",MGF1ParameterSpec.SHA1,PSource.PSpecified.DEFAULT));
                        Cipher aes=Cipher.getInstance("AES/GCM/NoPadding");
                        aes.init(Cipher.ENCRYPT_MODE,new SecretKeySpec(secret,"AES"),new GCMParameterSpec(128,iv));
                        aes.updateAAD(ALIAS.getBytes(StandardCharsets.UTF_8));
                        ByteArrayOutputStream data=new ByteArrayOutputStream();
                        data.write(rsa.doFinal(secret));data.write(iv);
                        data.write(aes.doFinal(c.toString().getBytes(StandardCharsets.UTF_8)));
                        saved=install(Base64.encodeToString(data.toByteArray(),Base64.NO_WRAP));
                    }catch(Exception ignored){}
                    String feedback=saved?"Connection saved":"Check URL and device key";
                    owner.runOnUiThread(()->{
                        if(owner.isDestroyed())return;
                        android.widget.Toast.makeText(owner,feedback,android.widget.Toast.LENGTH_SHORT).show();
                        web.evaluateJavascript("window.chatConfigured && chatConfigured()",null);
                    });
                });
            });
        });
    }
    private boolean install(String encrypted) {
        if (encrypted==null || encrypted.length()>12500) return false;
        try {
            byte[] bytes=Base64.decode(encrypted,Base64.NO_WRAP);
            JSONObject next=open(bytes);
            File temp=new File(owner.getFilesDir(),"assistant.tmp");
            try (OutputStream stream=new FileOutputStream(temp)) { stream.write(bytes); }
            if (!temp.renameTo(new File(owner.getFilesDir(),"assistant.pca"))) return false;
            config=next;
            return true;
        } catch (Exception err) { return false; }
    }
    @JavascriptInterface public void clear() {
        cancel();
        new File(owner.getFilesDir(),"assistant.pca").delete();
        try { keyStore().deleteEntry(ALIAS); } catch(Exception ignored) {}
        config=null;status="Not configured";
    }
    private static byte[] read(InputStream in,int limit) throws IOException {
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        byte[] buf=new byte[8192];
        for(int n;(n=in.read(buf))!=-1;){
            if(out.size()+n>limit)throw new IOException();
            out.write(buf,0,n);
        }
        return out.toByteArray();
    }
    @JavascriptInterface public void cancel() {
        generation++;
        HttpsURLConnection connection=active;
        if(connection!=null)connection.disconnect();
    }
    @JavascriptInterface public void send(int id,String message) {
        final JSONObject settings=config;
        final int job=++generation;
        queue.execute(() -> {
            String reply;
            try {
                if(settings==null||message==null||message.length()>2500000)throw new IOException();
                JSONObject input=new JSONObject(message);
                JSONObject body=new JSONObject().put("model",settings.getString("model"))
                    .put("messages",input.getJSONArray("messages"))
                    .put("max_tokens",6144).put("stream",false);
                if(input.getJSONArray("tools").length()>0)body.put("tools",input.getJSONArray("tools"));
                String base=settings.getString("url");
                URL url=new URL(base.endsWith("/chat/completions")?base:base+"/chat/completions");
                HttpsURLConnection conn=(HttpsURLConnection)url.openConnection();
                active=conn;
                if(job!=generation)return;
                conn.setInstanceFollowRedirects(false);
                conn.setConnectTimeout(15000);conn.setReadTimeout(90000);
                conn.setRequestMethod("POST");conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type","application/json");
                conn.setRequestProperty("Authorization","Bearer "+settings.getString("token"));
                byte[] bytes=body.toString().getBytes(StandardCharsets.UTF_8);
                conn.setFixedLengthStreamingMode(bytes.length);
                try(OutputStream out=conn.getOutputStream()){out.write(bytes);}
                int code=conn.getResponseCode();
                if(code!=200)reply="{\"error\":\"Server returned HTTP "+code+"\"}";
                else try(InputStream in=conn.getInputStream()){
                    String content=new String(read(in,1048576),StandardCharsets.UTF_8);
                    JSONObject response=new JSONObject(content);
                    if(!response.has("choices"))throw new IOException();
                    reply=content;
                }
            } catch (java.net.SocketTimeoutException e){reply="{\"error\":\"Connection timed out\"}";}
            catch (Exception e) {reply="{\"error\":\"Connection failed or incompatible model response\"}";}
            finally {if(active!=null)active.disconnect();active=null;}
            String encoded=Base64.encodeToString(reply.getBytes(StandardCharsets.UTF_8),Base64.NO_WRAP);
            owner.runOnUiThread(()->{
                if(generation==job&&!owner.isDestroyed())
                    web.evaluateJavascript("window.chatReply && chatReply("+id+",'"+encoded+"')",null);
            });
        });
    }
    private final Handler clock=new Handler(Looper.getMainLooper());
    private volatile boolean away,opened;
    private volatile int decision;
    private volatile long eligible;
    private boolean started;
    private final Runnable expire=this::onDeadline;
    private void onDeadline(){
        if(canChoose(decision))web.evaluateJavascript("window.agentAuto && window.agentAuto("+decision+")",null);
        else if(away&&decision!=0)endProgress();
    }
    private void schedule(){
        clock.removeCallbacks(expire);
        eligible=0;
        if(away&&!opened&&decision!=0&&started){
            eligible=SystemClock.elapsedRealtime()+60000;
            clock.removeCallbacks(idleInput);clock.postDelayed(idleInput,125000);
            clock.postDelayed(expire,60050);
        }
    }
    void visibility(boolean hidden){
        if(away&&!hidden&&decision!=0)opened=true;
        away=hidden;schedule();
    }
    @JavascriptInterface public void notifications(){
        if(Build.VERSION.SDK_INT>=33)owner.runOnUiThread(()->{
            if(owner.checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)
                owner.requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},92);
        });
    }
    @JavascriptInterface public boolean canChoose(int token){
        try{return token!=0&&decision==token&&!opened&&away&&eligible>0&&
            SystemClock.elapsedRealtime()>eligible&&AgentService.visible(owner);}
        catch(RuntimeException e){return false;}
    }
    private void endProgress(){
        clock.removeCallbacks(expire);clock.removeCallbacks(idleInput);
        decision=0;eligible=0;
        if(started)owner.stopService(new Intent(owner,AgentService.class));
        started=false;
    }
    @JavascriptInterface public void progress(String phase,int token){
        owner.runOnUiThread(()->{
            if(owner.isDestroyed())return;
            if("idle".equals(phase)){endProgress();return;}
            boolean ask="input".equals(phase);
            decision=ask?token:0;opened=false;
            AgentService.waiting=ask;
            try{
                if(!started&&!away){
                    owner.startForegroundService(new Intent(owner,AgentService.class));
                    started=true;
                }else if(started&&AgentService.running)AgentService.notice(owner,ask);
            }catch(RuntimeException unavailable){endProgress();}
            schedule();
            // Keep an unanswered prompt posted, but bound the service lifetime.
            if(ask&&started){clock.removeCallbacks(idleInput);clock.postDelayed(idleInput,away?125000:300000);}
            else clock.removeCallbacks(idleInput);
        });
    }
    private final Runnable idleInput=()->{
        if(started&&AgentService.waiting)endProgress();
    };
    void shutdown(){endProgress();clock.removeCallbacksAndMessages(null);cancel();queue.shutdownNow();}
}
