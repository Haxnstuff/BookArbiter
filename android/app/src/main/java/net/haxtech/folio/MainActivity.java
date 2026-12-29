package net.haxtech.folio;

import android.app.*;
import android.content.*;
import android.content.pm.ActivityInfo;
import android.database.Cursor;
import android.graphics.Color;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.*;
import android.provider.OpenableColumns;
import android.view.*;
import android.webkit.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

public class MainActivity extends Activity {
    private static final String HOME="https://folio.invalid/";
    private final ExecutorService io=Executors.newFixedThreadPool(4);
    private final Handler ui=new Handler(Looper.getMainLooper());
    private WebView view;
    private Orbit orbit;
    private boolean ready;
    private Uri pending;
    private volatile boolean volumeKeys;

    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        orbit=new Orbit(getApplicationContext());
        view=new WebView(this);
        view.setBackgroundColor(Color.rgb(16,20,22));
        WebSettings settings=view.getSettings();
        // Only the packaged UI runs here. The client below rejects navigations and external loads.
        settings.setJavaScriptEnabled(true);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccess(false);
        settings.setDomStorageEnabled(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setSupportMultipleWindows(false);
        settings.setBuiltInZoomControls(false);
        settings.setSupportZoom(false);
        view.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
                String url=r.getUrl().toString();
                if(r.isForMainFrame() && r.hasGesture() && (url.equals("https://github.com/bookorbit/bookorbit")
                        || url.equals("https://github.com/Haxnstuff/BookArbiter"))){
                    try { startActivity(new Intent(Intent.ACTION_VIEW,r.getUrl())); }
                    catch(ActivityNotFoundException e) {
                        android.widget.Toast.makeText(MainActivity.this,"No browser available.",android.widget.Toast.LENGTH_SHORT).show();
                    }
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                Uri uri=r.getUrl();
                try {
                    if(!uri.toString().startsWith(HOME)) throw new IOException();
                    String path=uri.getPath().substring(1);
                    if(path.contains("..") || path.contains("\\")) throw new IOException();
                    InputStream in=path.startsWith("data/") ? new FileInputStream(stored(path.substring(5))) : getAssets().open(path);
                    String ext=path.substring(path.lastIndexOf('.')+1);
                    String mime=switch(ext){
                        case "html" -> "text/html";
                        case "js","mjs" -> "text/javascript";
                        case "woff2" -> "font/woff2";
                        case "css" -> "text/css";
                        case "svg" -> "image/svg+xml";
                        case "wasm" -> "application/wasm";
                        case "cover" -> "image/jpeg";
                        case "pdf" -> "application/pdf";
                        default -> "application/octet-stream";
                    };
                    return new WebResourceResponse(mime,mime.startsWith("text/")?"UTF-8":null,in);
                } catch(Exception e){
                    return new WebResourceResponse("text/plain","UTF-8",404,"Missing",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
                }
            }
        });
        view.addJavascriptInterface(new Bridge(),"FolioAndroid");
        setContentView(view);
        view.loadUrl(HOME+"index.html");
        onNewIntent(getIntent());
    }
    private File stored(String name) throws IOException {
        if(!name.matches("[a-zA-Z0-9_-]{1,90}\\.(bin|cover)")) throw new IOException("Invalid file name.");
        return new File(getFilesDir(),name);
    }
    private void send(String event,Object value) {
        String quoted=JSONObject.quote(event),json=JSONObject.wrap(value).toString();
        if(value instanceof String) json=JSONObject.quote((String)value);
        String script="window.receive("+quoted+","+json+")";
        ui.post(()->{if(view!=null) view.evaluateJavascript(script,null);});
    }
    private void window(JSONObject p){
        Window win=getWindow();
        int color=Color.parseColor(p.optString("color","#101416"));
        win.setStatusBarColor(color);
        win.setNavigationBarColor(color);
        int flags=p.optBoolean("light") ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0;
        if(p.optBoolean("full")) flags|=View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY;
        win.getDecorView().setSystemUiVisibility(flags);
        if(p.optBoolean("awake")) win.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else win.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        volumeKeys=p.optBoolean("keys");
        int orientation=switch(p.optString("orientation")){
            case "Portrait" -> ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT;
            case "Landscape" -> ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE;
            default -> ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
        };
        if (getRequestedOrientation()!=orientation) setRequestedOrientation(orientation);
    }
    class Bridge {
        @JavascriptInterface public void call(int ticket,String method,String msg){
            io.execute(()->{
                JSONObject result=new JSONObject();
                try {
                    JSONObject p=new JSONObject(msg);
                    Object r=switch(method) {
                        case "init" -> {
                            ui.post(()->{ready=true;if(pending!=null){importFile(pending);pending=null;}});
                            yield orbit.status().put("version",BuildConfig.VERSION_NAME).put("files",new JSONArray(Arrays.asList(fileList())));
                        }
                        case "login" -> orbit.login(p);
                        case "logout" -> orbit.logout();
                        case "list" -> orbit.page(p.getInt("page"));
                        case "progress" -> orbit.progress(p.getInt("id"));
                        case "download","cover" -> {
                            boolean cover=method.equals("cover");
                            String key=p.getString("key");
                            File dest=stored(key+(cover?".cover":".bin"));
                            if (!dest.exists()) orbit.download(p.getInt("id"),dest,cover,(bytes,total)->{
                                if(!cover) send("bytes",key+","+bytes+","+total);
                            });
                            yield dest.length();
                        }
                        case "remove" -> {
                            String key=p.getString("key");
                            File f=stored(key+".bin");
                            if (f.exists()&&!f.delete()) throw new IOException("Could not remove local file.");
                            stored(key+".cover").delete();
                            yield true;
                        }
                        case "pick" -> {
                            ui.post(()->{
                                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                                    .setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true);
                                startActivityForResult(i,41);
                            });
                            yield true;
                        }
                        case "window" -> {ui.post(()->window(p));yield true;}
                        case "player" -> PlayerService.snapshot();
                        case "audio" -> {
                            String action=p.getString("action");
                            Intent i=new Intent(MainActivity.this,PlayerService.class).setAction(action);
                            if(action.equals("open")){
                                String key=p.getString("key");
                                i.putExtra("file",stored(key+".bin").getPath()).putExtra("key",key)
                                  .putExtra("title",p.getString("title")).putExtra("author",p.optString("author"))
                                  .putExtra("bookmark",p.optBoolean("bookmark"));
                            }
                            i.putExtra("value",p.optDouble("value",0)).putExtra("speed",p.optDouble("speed",1));
                            if(action.equals("open") || action.equals("play")) startForegroundService(i);
                            else startService(i);
                            yield true;
                        }
                        default -> throw new IOException("Unknown command.");
                    };
                    result.put("value",r);
                }catch(Exception e){
                    try {result.put("error",e.getMessage()!=null ? e.getMessage() : "Unable to finish. Check your connection.");}catch(Exception ignored){}
                }
                send(String.valueOf(ticket),result);
            });
        }
    }
    static long copy(InputStream in,OutputStream out,long total,Orbit.Status status) throws IOException {
        byte[] buf=new byte[65536];long count=0,at=0;
        for(int n;(n=in.read(buf))!=-1;){
            out.write(buf,0,n);
            count+=n;
            long now=SystemClock.elapsedRealtime();
            if(status!=null && now-at>180){status.update(count,total);at=now;}
        }
        return count;
    }
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);
        if(Intent.ACTION_VIEW.equals(intent.getAction()) && intent.getData()!=null){
            if(ready) importFile(intent.getData()); else pending=intent.getData();
        }
    }
    @Override protected void onActivityResult(int request,int code,Intent data){
        super.onActivityResult(request,code,data);
        if(request!=41||code!=RESULT_OK||data==null)return;
        ClipData clip=data.getClipData();
        if (clip!=null) for(int i=0;i<clip.getItemCount();i++) importFile(clip.getItemAt(i).getUri());
        else if (data.getData()!=null) importFile(data.getData());
    }
    private void importFile(Uri uri) {
        if(!ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())) return;
        io.execute(()->{
            File dest=null;
            try{
                ContentResolver cr=getContentResolver();
                String name=uri.getLastPathSegment();
                try(Cursor c=cr.query(uri,new String[]{OpenableColumns.DISPLAY_NAME},null,null,null)){
                    if (c!=null && c.moveToFirst()) name=c.getString(0);
                }
                if(name==null)throw new IOException("No file name.");
                int dot=name.lastIndexOf('.');
                String ext=name.substring(dot+1).toLowerCase(Locale.ROOT);
                if(!ext.matches("pdf|epub|kepub|cbz|txt|md|mp3|m4a|m4b|ogg|opus|flac|wav|aac"))
                    throw new IOException("Unsupported format. Choose PDF, EPUB, CBZ, text or audio.");
                String key="local_"+UUID.randomUUID();
                dest=stored(key+".bin");
                send("notice","Adding "+name);
                try(InputStream in=cr.openInputStream(uri);OutputStream out=new FileOutputStream(dest)){
                    if(in==null || copy(in,out,0,null)==0)throw new IOException("Empty file.");
                }
                JSONObject b=new JSONObject().put("key",key).put("title",dot>0?name.substring(0,dot):name)
                    .put("ext",ext).put("size",dest.length()).put("local",true);
                if(ext.matches("mp3|m4a|m4b|ogg|opus|flac|wav|aac")){
                    MediaMetadataRetriever m=new MediaMetadataRetriever();
                    try{
                        m.setDataSource(dest.getPath());
                        String author=m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST);
                        if(author!=null)b.put("author",author);
                        byte[] art=m.getEmbeddedPicture();
                        if(art!=null && art.length<10000000){
                            try(FileOutputStream out=new FileOutputStream(stored(key+".cover"))){out.write(art);}
                            b.put("cover",true);
                        }
                    }catch(Exception ignored){}finally{m.release();}
                }
                send("import",b);
            }catch(Exception e){
                if(dest!=null) dest.delete();
                send("notice",e.getMessage()!=null?e.getMessage():"Unable to import this file.");
            }
        });
    }
    @Override public boolean onKeyDown(int code,KeyEvent event){
        if(volumeKeys && (code==KeyEvent.KEYCODE_VOLUME_DOWN || code==KeyEvent.KEYCODE_VOLUME_UP)){
            if(event.getRepeatCount()==0) send("turn",code==KeyEvent.KEYCODE_VOLUME_DOWN?1:-1);
            return true;
        }
        return super.onKeyDown(code,event);
    }
    @Override public void onBackPressed(){
        view.evaluateJavascript("window.goBack && window.goBack()",r->{if(!"true".equals(r))moveTaskToBack(true);});
    }
    @Override protected void onPause(){if(ready)send("pause",true);super.onPause();}
    @Override protected void onDestroy(){io.shutdownNow();view.destroy();view=null;super.onDestroy();}
}
