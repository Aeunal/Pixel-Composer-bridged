package io.github.aeunal.composer;

import android.app.Activity;
import android.os.*;
import android.util.Log;
import android.webkit.*;

// Compiled only in the isolated permission/timer test APK. No model or network.
public final class Editor extends Activity {
    private Assistant ai;
    private long start;
    private final Handler handler=new Handler(Looper.getMainLooper());
    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);
        WebView web=new WebView(this);
        setContentView(web);
        web.getSettings().setJavaScriptEnabled(true);
        ai=new Assistant(this,web);
        web.addJavascriptInterface(this,"Recorder");
        web.setWebViewClient(new WebViewClient(){
            @Override public void onPageFinished(WebView view,String url){
                ai.progress("working",0);
                handler.postDelayed(()->{
                    ai.progress("input",51);
                    Log.i("DecisionTest","ready");
                },2000);
            }
        });
        web.loadData("<script>window.agentAuto=function(n){Recorder.check(n)}</script>","text/html","utf-8");
    }
    @Override protected void onStart(){super.onStart();ai.visibility(false);}
    @Override protected void onStop(){
        start=SystemClock.elapsedRealtime();
        ai.visibility(true);
        if(ai.canChoose(51))throw new AssertionError("Early decision");
        Log.i("DecisionTest","background");
        super.onStop();
    }
    @JavascriptInterface public void check(int n){
        long elapsed=SystemClock.elapsedRealtime()-start;
        if(elapsed<=60000||n!=51||!ai.canChoose(n)||ai.canChoose(52))throw new AssertionError("Bad decision");
        ai.visibility(false);
        if(ai.canChoose(n))throw new AssertionError("Still eligible after opening");
        Log.i("DecisionTest","confirmed after "+elapsed+" ms");
        ai.progress("idle",0);
    }
    @Override public void onDestroy(){ai.shutdown();super.onDestroy();}
}
