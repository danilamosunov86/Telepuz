package com.telepuz.app;

import android.app.*;
import android.app.job.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import org.json.*;

public final class AlertJob extends JobService {
    static final int JOB=7552;
    static final String CHANNEL="telepuz-updates";
    static SharedPreferences prefs(Context c){ return c.getSharedPreferences("alerts",MODE_PRIVATE); }
    static synchronized void reset(Context c){
        c.getSystemService(JobScheduler.class).cancel(JOB);
        c.getSystemService(NotificationManager.class).cancelAll();
        prefs(c).edit().clear().apply();
    }
    static synchronized void configure(Activity c, JSONObject cfg) throws Exception {
        String uid=cfg.getString("uid"),token=cfg.getString("token");
        if(!token.matches("[a-f0-9]{64}")||!uid.matches("[0-9a-f-]{36}"))return;
        if(!uid.equals(prefs(c).getString("uid","")))reset(c);
        SharedPreferences p=prefs(c);
        p.edit().putString("uid",uid).putString("token",token).putString("kinds",cfg.getString("kinds"))
            .putLong("since",p.getLong("since",cfg.getLong("since"))).apply();
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL,"Сообщения и публикации",NotificationManager.IMPORTANCE_DEFAULT));
        if(Build.VERSION.SDK_INT>=33 && cfg.optBoolean("ask") && c.checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)
            c.requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},755);
        JobScheduler js=c.getSystemService(JobScheduler.class);
        if(js.getPendingJob(JOB)==null)js.schedule(new JobInfo.Builder(JOB,new ComponentName(c,AlertJob.class))
             .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(900000L).setPersisted(true).build());
    }
    static synchronized void publish(Context c,JSONObject data) throws Exception{
        SharedPreferences p=prefs(c);
        if(!data.getString("uid").equals(p.getString("uid","")))return;
        long cursor=p.getLong("since",0);
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        JSONArray items=data.getJSONArray("events");
        SharedPreferences.Editor edit=p.edit();
        for(int i=0;i<items.length();i++){
            JSONObject e=items.getJSONObject(i);
            String kind=e.getString("kind"),item=e.getString("item");
            if(e.getLong("at_ms")<cursor||!p.getString("kinds","").contains(kind)||!nm.areNotificationsEnabled())continue;
            String title;
            switch(kind){
                case "message":title="Новое сообщение";break;
                case "story":title="Новая история";break;
                case "reel":title="Новый ролик";break;
                case "post":title="Новая публикация";break;
                default:continue;
            }
            String key=kind+":"+("message".equals(kind)?e.getString("actor"):item);
            String tag=java.util.UUID.randomUUID().toString();
            String old=p.getString(key,"");
            if(!old.isEmpty())edit.remove(old);
            e.put("uid",data.getString("uid"));
            edit.putString(key,tag).putString(tag,e.toString());
            Intent intent=new Intent(c,MainActivity.class).setAction("telepuz.open."+tag)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent tap=PendingIntent.getActivity(c,key.hashCode(),intent,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
            nm.notify(key,1,new Notification.Builder(c,CHANNEL).setSmallIcon(android.R.drawable.stat_notify_chat)
                .setContentTitle("Telepuz").setContentText(title).setContentIntent(tap).setAutoCancel(true)
                .setVisibility(Notification.VISIBILITY_PRIVATE).setOnlyAlertOnce(true).build());
        }
        edit.putLong("since",Math.max(cursor,data.getLong("now_ms"))).apply();
    }
    static String take(Context c,Intent intent){
        String action=intent.getAction();
        if(action==null||!action.startsWith("telepuz.open."))return null;
        String id=action.substring("telepuz.open.".length());
        if(!id.matches("[0-9a-f-]{36}"))return null;
        String event=prefs(c).getString(id,null);
        prefs(c).edit().remove(id).apply();
        return event;
    }
    private volatile boolean stopped;
    @Override public boolean onStartJob(JobParameters args){
        stopped=false;
        new Thread(()->{
            HttpURLConnection conn=null;
            try{
                SharedPreferences p=prefs(this);
                String token=p.getString("token","");
                if(token.isEmpty())return;
                conn=(HttpURLConnection)new URL("https://wtphdkargxwapqhiktxt.supabase.co/rest/v1/rpc/beta_feed").openConnection();
                conn.setConnectTimeout(8000);conn.setReadTimeout(10000);conn.setInstanceFollowRedirects(false);
                conn.setRequestMethod("POST");conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type","application/json");
                conn.setRequestProperty("apikey","sb_publishable_1fnr1WIn5_ttDYuPDq0Iiw_Kfi-IGz1");
                JSONObject payload=new JSONObject().put("after_ms",p.getLong("since",0)).put("device_secret",token);
                try(OutputStream out=conn.getOutputStream()){out.write(payload.toString().getBytes(StandardCharsets.UTF_8));}
                if(conn.getResponseCode()!=200)return;
                StringBuilder buf=new StringBuilder();
                try(BufferedReader in=new BufferedReader(new InputStreamReader(conn.getInputStream(),StandardCharsets.UTF_8))){
                    for(String line;(line=in.readLine())!=null;)buf.append(line);
                }
                if(!stopped&&token.equals(p.getString("token",""))&&buf.length()>4)publish(this,new JSONObject(buf.toString()));
            }catch(Exception ignored){}finally{
                if(conn!=null)conn.disconnect();
                new Handler(Looper.getMainLooper()).post(()->{if(!stopped)jobFinished(args,false);});
            }
        }).start();
        return true;
    }
    @Override public boolean onStopJob(JobParameters args){stopped=true;return true;}
}
