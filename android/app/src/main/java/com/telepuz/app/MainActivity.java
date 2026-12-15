package com.telepuz.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.util.*;

public final class MainActivity extends Activity {
    private static final int MEDIA = 10, PICK = 11;
    private WebView web;
    private Button retry;
    private PermissionRequest pending;
    private ValueCallback<Uri[]> picker;
    private boolean requesting, picking, failed;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        pendingEvent=AlertJob.take(this,getIntent());
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xff201735);
        web = new WebView(this);
        web.setBackgroundColor(0xff201735);
        root.addView(web);
        retry = new Button(this);
        retry.setText("Не удалось загрузить Telepuz\nПовторить");
        retry.setOnClickListener(v -> web.loadUrl(Site.HOME));
        retry.setVisibility(View.GONE);
        root.addView(retry, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets i = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(root);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setMediaPlaybackRequiresUserGesture(false);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!request.isForMainFrame()) return true;
                if (Site.trusted(uri.toString(), false)) return false;
                if ("https".equals(uri.getScheme()) && request.hasGesture()) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE));
                    } catch (android.content.ActivityNotFoundException e) {
                        notice("Нет приложения для открытия ссылки");
                    }
                }
                return true;
            }

            @Override public void onPageStarted(WebView view, String url, Bitmap icon) {
                cancelRequests();
                failed = false;
                view.setVisibility(View.VISIBLE);
                retry.setVisibility(View.GONE);
                if (!Site.trusted(url, false)) {
                    android.util.Log.w("Telepuz", "Navigation blocked");
                    view.stopLoading();
                    showRetry();
                }
            }

            @Override public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError error) {
                if (req.isForMainFrame()) {
                    android.util.Log.w("Telepuz", "Network error " + error.getErrorCode());
                    showRetry();
                }
            }

            @Override public void onReceivedHttpError(WebView v, WebResourceRequest req, WebResourceResponse error) {
                if (req.isForMainFrame()) {
                    android.util.Log.w("Telepuz", "HTTP " + error.getStatusCode());
                    showRetry();
                }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest request) {
                if (requesting || !trustedPage() || !Site.trusted(request.getOrigin().toString(), true)) {
                    request.deny();
                    return;
                }
                List<String> missing = new ArrayList<>();
                for (String resource : request.getResources()) {
                    String permission;
                    if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource))
                        permission = Manifest.permission.RECORD_AUDIO;
                    else if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource))
                        permission = Manifest.permission.CAMERA;
                    else {
                        request.deny();
                        return;
                    }
                    if (checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED)
                        missing.add(permission);
                }
                if (missing.isEmpty()) request.grant(request.getResources());
                else {
                    pending = request;
                    requesting = true;
                    requestPermissions(missing.toArray(new String[0]), MEDIA);
                }
            }

            @Override public void onPermissionRequestCanceled(PermissionRequest request) {
                if (pending == request) pending = null;
            }

            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (picking || !trustedPage()) {
                    cb.onReceiveValue(null);
                    return true;
                }
                List<String> types = new ArrayList<>();
                for (String group : params.getAcceptTypes())
                    for (String type : group.split(","))
                        if (type.contains("/")) types.add(type.trim());
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(types.size() == 1 ? types.get(0) : "*/*")
                    .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                if (types.size() > 1) intent.putExtra(Intent.EXTRA_MIME_TYPES, types.toArray(new String[0]));
                picker = cb;
                picking = true;
                try {
                    startActivityForResult(intent, PICK);
                } catch (android.content.ActivityNotFoundException ex) {
                    picking = false;
                    picker = null;
                    cb.onReceiveValue(null);
                    notice("Установите системное приложение для выбора файлов");
                }
                return true;
            }
        });
        web.loadUrl(Site.HOME);
    }

    private boolean trustedPage() {
        return !failed && Site.trusted(web.getUrl(), false);
    }

    private void notice(String message) {
        Toast.makeText(this, message, Toast.LENGTH_LONG).show();
    }

    private void showRetry() {
        failed = true;
        web.setVisibility(View.GONE);
        retry.setVisibility(View.VISIBLE);
    }

    @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        super.onRequestPermissionsResult(code, names, results);
        if(code==755){AlertService.ensure(this);return;}
        if (code != MEDIA) return;
        requesting = false;
        PermissionRequest request = pending;
        pending = null;
        if (request == null) return;
        boolean allowed = trustedPage() && results.length > 0 && results.length == names.length;
        for (int result : results) allowed &= result == PackageManager.PERMISSION_GRANTED;
        if (allowed) request.grant(request.getResources());
        else {
            request.deny();
            notice("Разрешения можно изменить в настройках Telepuz");
        }
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code != PICK) return;
        picking = false;
        ValueCallback<Uri[]> cb = picker;
        picker = null;
        if (cb == null) return;
        List<Uri> files = new ArrayList<>();
        if (result == RESULT_OK && data != null && trustedPage()) {
            if (data.getClipData() != null) {
                for (int i = 0; i < data.getClipData().getItemCount(); i++)
                    files.add(data.getClipData().getItemAt(i).getUri());
            } else files.add(data.getData());
        }
        files.removeIf(u -> u == null || !"content".equals(u.getScheme())
            || checkUriPermission(u, android.os.Process.myPid(), android.os.Process.myUid(),
                Intent.FLAG_GRANT_READ_URI_PERMISSION) != PackageManager.PERMISSION_GRANTED);
        cb.onReceiveValue(files.isEmpty() ? null : files.toArray(new Uri[0]));
    }

    private void cancelRequests() {
        if (pending != null) pending.deny();
        pending = null;
        if (picker != null) picker.onReceiveValue(null);
        picker = null;
    }

    @Override public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else moveTaskToBack(true);
    }

    private String pendingEvent;
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);
        setIntent(intent);
        String event=AlertJob.take(this,intent);
        if(event!=null)pendingEvent=event;
    }
    private final Runnable syncAlerts=new Runnable(){
        public void run(){
            if(web==null||isFinishing()||isDestroyed())return;
            if(trustedPage()){
                final String event=pendingEvent;
                boolean enabled=getSystemService(android.app.NotificationManager.class).areNotificationsEnabled();
                String call="window.telepuzSync && window.telepuzSync("+enabled+","+(event==null?"null":event)+",true)";
                web.evaluateJavascript(call,value->{
                    if(!trustedPage()||value==null||!value.startsWith("{"))return;
                    try{
                        org.json.JSONObject data=new org.json.JSONObject(value);
                        if(data.optBoolean("taken")&&pendingEvent==event)pendingEvent=null;
                        if(data.optBoolean("off"))AlertJob.reset(MainActivity.this);
                        if(data.has("cfg")){
                            try{AlertJob.configure(MainActivity.this,data.getJSONObject("cfg"));}
                            catch(Exception problem){android.util.Log.w("Telepuz","Background alerts: "+problem.getClass().getSimpleName());}
                        }
                        String post=data.optString("sharePost","");
                        if(!post.trim().isEmpty()&&post.length()<=4096&&hasWindowFocus()){
                            Intent share=new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,post);
                            startActivity(Intent.createChooser(share,"Выберите MAX и канал Telepuz"));
                        }
                        if(data.has("batch"))AlertJob.publish(MainActivity.this,data.getJSONObject("batch"),false);
                    }catch(Exception ignored){}
                });
            }
            web.postDelayed(this,1500);
        }
    };
    @Override protected void onPause() {
        web.removeCallbacks(syncAlerts);
        CookieManager.getInstance().flush();
        web.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        web.onResume();
        AlertService.ensure(this);
        web.post(syncAlerts);
    }

    @Override protected void onDestroy() {
        cancelRequests();
        ((ViewGroup)web.getParent()).removeView(web);
        web.removeCallbacks(syncAlerts);
        web.destroy();
        super.onDestroy();
    }
}
