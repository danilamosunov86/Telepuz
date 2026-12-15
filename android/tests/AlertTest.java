package com.telepuz.app;

import android.app.*;
import android.content.*;
import android.os.*;
import org.json.*;
import java.util.concurrent.atomic.AtomicBoolean;

public final class AlertTest extends Instrumentation {
    @Override public void onCreate(Bundle b){super.onCreate(b);start();}
    @Override public void onStart(){
        Bundle out=new Bundle();
        Context c=getTargetContext();
        try{
            // Isolate this emulator fixture from the real feed.
            java.lang.reflect.Field field=AlertJob.class.getDeclaredField("busy");
            field.setAccessible(true);
            ((AtomicBoolean)field.get(null)).set(true);
            Activity a=startActivitySync(new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            String uid="00000000-0000-0000-0000-000000000001";
            JSONObject config=new JSONObject().put("uid",uid).put("token",new String(new char[64]).replace((char)0,'a'))
                .put("kinds","message").put("since",1000);
            AlertJob.configure(a,config);
            SystemClock.sleep(1200);
            runOnMainSync(a::finish);
            SystemClock.sleep(800);
            JSONObject item=new JSONObject().put("actor","demo").put("kind","message").put("item","123").put("at_ms",1500);
            JSONObject batch=new JSONObject().put("uid",uid).put("now_ms",2000).put("events",new JSONArray().put(item));
            AlertJob.publish(c,batch,true);
            String tag=AlertJob.prefs(c).getString("message:demo","");
            AlertJob.publish(c,batch,false);
            if(tag.isEmpty()||!tag.equals(AlertJob.prefs(c).getString("message:demo","")))throw new Exception("duplicate");
            SystemClock.sleep(1200);
            boolean status=false,alert=false;
            // Android can defer the foreground-service notification for several seconds.
            for(int i=0;i<36&&(!status||!alert);i++){
              SystemClock.sleep(500);
              for(android.service.notification.StatusBarNotification n:c.getSystemService(NotificationManager.class).getActiveNotifications()){
                status|=n.getId()==7553;
                alert|=n.getId()==1&&n.getNotification().contentIntent!=null;
            }
            }
            if(!a.isDestroyed())throw new Exception("activity still open");
            if(!status||!alert)throw new Exception("status="+status+" alert="+alert);
            Intent click=new Intent().setAction("telepuz.open."+tag);
            if(!"123".equals(new JSONObject(AlertJob.take(c,click)).getString("item"))||AlertJob.take(c,click)!=null)
                throw new Exception("tap");
            AlertJob.reset(c);
            if(AlertService.enabled(c))throw new Exception("logout");
            out.putString("result","BACKGROUND_ALERTS_OK");
        }catch(Throwable failure){out.putString("result",android.util.Log.getStackTraceString(failure));}
        finish(Activity.RESULT_OK,out);
    }
}