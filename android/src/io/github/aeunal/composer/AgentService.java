package io.github.aeunal.composer;

import android.app.*;
import android.content.*;
import android.os.*;
import android.service.notification.StatusBarNotification;

/** Keep an explicitly started assistant transfer foreground while its editor lives. */
public final class AgentService extends Service {
    static final int ID=7309;
    static final String CHANNEL="assistant-progress", DECISION="assistant-choice";
    static volatile boolean running;
    static volatile boolean waiting;
    static void notice(Context owner,boolean ask) {
        NotificationManager nm=owner.getSystemService(NotificationManager.class);
        String channel=ask?DECISION:CHANNEL;
        nm.createNotificationChannel(new NotificationChannel(channel,ask?"Assistant decisions":"Assistant progress",
            ask?NotificationManager.IMPORTANCE_DEFAULT:NotificationManager.IMPORTANCE_LOW));
        Intent open=new Intent(owner,Editor.class).setAction("composer.OPEN_ASSISTANT")
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        Notification note=new Notification.Builder(owner,channel)
            .setSmallIcon(android.R.drawable.ic_menu_edit)
            .setContentTitle(ask?"Your input is needed":"Pixel Composer is working")
            .setContentText(ask?"Open chat to choose a setting":"Open chat to follow or stop")
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setOngoing(true).setOnlyAlertOnce(!ask)
            .setContentIntent(PendingIntent.getActivity(owner,ID,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT)).build();
        if(owner instanceof Service)((Service)owner).startForeground(ID,note);
        else nm.notify(ID,note);
    }
    static boolean visible(Context owner){
        NotificationManager nm=owner.getSystemService(NotificationManager.class);
        NotificationChannel channel=nm.getNotificationChannel(DECISION);
        if(!running||!nm.areNotificationsEnabled()||channel==null||channel.getImportance()==NotificationManager.IMPORTANCE_NONE)return false;
        for(StatusBarNotification s:nm.getActiveNotifications())
            if(s.getId()==ID&&DECISION.equals(s.getNotification().getChannelId()))return true;
        return false;
    }
    @Override public int onStartCommand(Intent i,int flags,int startId){
        try {notice(this,waiting);running=true;}
        catch(RuntimeException denied){stopSelf();}
        return START_NOT_STICKY;
    }
    @Override public void onTimeout(int startId,int type){stopSelf();}
    @Override public void onDestroy(){running=false;super.onDestroy();}
    @Override public IBinder onBind(Intent i){return null;}
}
