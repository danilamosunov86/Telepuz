package com.telepuz.app;

import android.app.*;
import android.content.*;
import android.net.*;
import android.os.*;
import java.util.concurrent.*;

public final class AlertService extends Service {
    private static final String STATUS="telepuz-background";
    private final ScheduledExecutorService executor=Executors.newSingleThreadScheduledExecutor();
    private ScheduledFuture<?> next;
    private int delay=30;
    private boolean closed;
    private final ConnectivityManager.NetworkCallback network=new ConnectivityManager.NetworkCallback(){
        @Override public void onAvailable(Network n){schedule(0);}
    };
    static boolean enabled(Context c){
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        NotificationChannel channel=nm.getNotificationChannel(AlertJob.CHANNEL);
        return nm.areNotificationsEnabled() && channel!=null && channel.getImportance()!=NotificationManager.IMPORTANCE_NONE
            && !AlertJob.prefs(c).getString("token","").isEmpty()
            && !AlertJob.prefs(c).getString("kinds","").isEmpty();
    }
    static void ensure(Context c){
        Intent i=new Intent(c,AlertService.class);
        if(!enabled(c)){c.stopService(i);return;}
        try{c.startForegroundService(i);}
        catch(RuntimeException denied){android.util.Log.w("Telepuz","Scheduled delivery only");}
    }
    @Override public IBinder onBind(Intent intent){return null;}
    @Override public void onCreate(){
        super.onCreate();
        NotificationManager nm=getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(STATUS,"Фоновое подключение",NotificationManager.IMPORTANCE_LOW));
        PendingIntent open=PendingIntent.getActivity(this,7553,new Intent(this,MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE);
        startForeground(7553,new Notification.Builder(this,STATUS)
            .setSmallIcon(android.R.drawable.stat_notify_chat).setContentTitle("Telepuz")
            .setContentText("Фоновые уведомления включены").setContentIntent(open)
            .setOngoing(true).setOnlyAlertOnce(true).build());
        try{getSystemService(ConnectivityManager.class).registerDefaultNetworkCallback(network);}
        catch(RuntimeException ignored){}
    }
    @Override public int onStartCommand(Intent intent,int flags,int id){
        if(!enabled(this)){stopSelf();return START_NOT_STICKY;}
        schedule(0);
        return START_STICKY;
    }
    private synchronized void schedule(int seconds){
        if(closed)return;
        if(next!=null)next.cancel(false);
        next=executor.schedule(()->{
            if(!enabled(this)){stopSelf();return;}
            if(getSystemService(ConnectivityManager.class).getActiveNetwork()!=null){
                delay=AlertJob.fetch(this)?30:Math.min(300,delay*2);
            }
            schedule(delay);
        },seconds,TimeUnit.SECONDS);
    }
    @Override public synchronized void onDestroy(){
        closed=true;
        try{getSystemService(ConnectivityManager.class).unregisterNetworkCallback(network);}
        catch(RuntimeException ignored){}
        executor.shutdownNow();
        super.onDestroy();
    }
    public static final class Boot extends BroadcastReceiver {
        @Override public void onReceive(Context c,Intent intent){
            if(Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction()))ensure(c);
        }
    }
}
