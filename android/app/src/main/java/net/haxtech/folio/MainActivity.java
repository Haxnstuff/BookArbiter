package net.haxtech.folio;

import android.app.*;
import android.content.*;
import android.content.pm.*;
import android.database.Cursor;
import android.graphics.*;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.Icon;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.*;
import android.provider.OpenableColumns;
import android.view.*;
import android.webkit.*;
import java.io.*;
import java.net.HttpURLConnection;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

public class MainActivity extends Activity {
    private static final String HOME="https://folio.invalid/";
    private static final String CUSTOM_ICON_FILE="custom_icon.png";
    private static final String SHORTCUT_PREFIX="bookarbiter_icon_";
    private static final Map<String,String> LAUNCHER_ALIASES=new LinkedHashMap<>();
    private static final Map<String,Integer> LAUNCHER_DRAWABLES=new LinkedHashMap<>();
    static {
        LAUNCHER_ALIASES.put("default",".LauncherDefault");
        LAUNCHER_ALIASES.put("obsidian",".LauncherObsidian");
        LAUNCHER_ALIASES.put("midnight",".LauncherMidnight");
        LAUNCHER_ALIASES.put("forest",".LauncherForest");
        LAUNCHER_ALIASES.put("crimson",".LauncherCrimson");
        LAUNCHER_ALIASES.put("linen",".LauncherLinen");
        LAUNCHER_ALIASES.put("sunset",".LauncherSunset");
        LAUNCHER_ALIASES.put("mono",".LauncherMono");
        LAUNCHER_DRAWABLES.put("default",R.drawable.ic_launcher);
        LAUNCHER_DRAWABLES.put("obsidian",R.drawable.ic_launcher_obsidian);
        LAUNCHER_DRAWABLES.put("midnight",R.drawable.ic_launcher_midnight);
        LAUNCHER_DRAWABLES.put("forest",R.drawable.ic_launcher_forest);
        LAUNCHER_DRAWABLES.put("crimson",R.drawable.ic_launcher_crimson);
        LAUNCHER_DRAWABLES.put("linen",R.drawable.ic_launcher_linen);
        LAUNCHER_DRAWABLES.put("sunset",R.drawable.ic_launcher_sunset);
        LAUNCHER_DRAWABLES.put("mono",R.drawable.ic_launcher_mono);
    }

    private final ExecutorService io=Executors.newFixedThreadPool(4);
    private final Handler ui=new Handler(Looper.getMainLooper());
    private WebView view;
    private Orbit orbit;
    private SharedPreferences appearance;
    private boolean ready;
    private Uri pending;
    private volatile boolean volumeKeys;

    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        orbit=Orbit.shared(this);
        appearance=getSharedPreferences("appearance",MODE_PRIVATE);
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
                    if(path.matches("online/[0-9]+(/[0-9]+/[0-9]+)?") || path.matches("comic/[0-9]+(/[0-9]+)?"))
                        return readOnline(path);
                    InputStream in=path.startsWith("data/") ? new FileInputStream(stored(path.substring(5))) : getAssets().open(path);
                    String ext=path.substring(path.lastIndexOf('.')+1);
                    String mime=switch(ext){
                        case "html" -> "text/html";
                        case "js","mjs" -> "text/javascript";
                        case "woff2" -> "font/woff2";
                        case "css" -> "text/css";
                        case "svg" -> "image/svg+xml";
                        case "png" -> "image/png";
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
    private WebResourceResponse readOnline(String path) throws Exception {
        String[] parts=path.split("/");
        boolean comic=parts[0].equals("comic");
        String route=comic ? "cbz/files/"+parts[1]+"/pages"+(parts.length==3 ? "/"+parts[2] : "")
                : "books/files/"+parts[1]+"/serve";
        String range=parts.length==4 ? "bytes="+parts[2]+"-"+parts[3] : null;
        HttpURLConnection c=orbit.stream(route,range);
        try {
            Map<String,String> headers=new HashMap<>();
            headers.put("Cache-Control","no-store");
            headers.put("X-Content-Type-Options","nosniff");
            if(range!=null){
                String contentRange=c.getHeaderField("Content-Range");
                if(c.getResponseCode()!=206 || contentRange==null || !contentRange.startsWith("bytes "+parts[2]+"-"))
                    throw new IOException("Invalid PDF range.");
                headers.put("X-Book-Size",contentRange.substring(contentRange.lastIndexOf('/')+1));
            }
            String type=comic && parts.length==2 ? "application/json" : "application/octet-stream";
            InputStream stream=new FilterInputStream(c.getInputStream()){
                @Override public void close() throws IOException {
                    try { super.close(); } finally { c.disconnect(); }
                }
            };
            return new WebResourceResponse(type,null,200,"OK",headers,stream);
        } catch(Exception e){c.disconnect();throw e;}
    }
    private File stored(String name) throws IOException {
        if(!name.matches("[a-zA-Z0-9_-]{1,90}\\.(bin|cover|png)")) throw new IOException("Invalid file name.");
        return new File(getFilesDir(),name);
    }
    private File customIconFile(){
        return new File(getFilesDir(),CUSTOM_ICON_FILE);
    }
    private String activeLauncherIcon(){
        PackageManager pm=getPackageManager();
        for(Map.Entry<String,String> entry : LAUNCHER_ALIASES.entrySet()){
            ComponentName cn=new ComponentName(this,getPackageName()+entry.getValue());
            int state=pm.getComponentEnabledSetting(cn);
            if(state==PackageManager.COMPONENT_ENABLED_STATE_ENABLED) return entry.getKey();
        }
        return appearance.getString("launcherIcon","default");
    }
    private void setLauncherIcon(String id){
        String target=LAUNCHER_ALIASES.containsKey(id) ? id : "default";
        appearance.edit().putString("launcherIcon",target).commit();
        PackageManager pm=getPackageManager();
        ComponentName enableCn=new ComponentName(this,getPackageName()+LAUNCHER_ALIASES.get(target));
        if(pm.getComponentEnabledSetting(enableCn)!=PackageManager.COMPONENT_ENABLED_STATE_ENABLED){
            pm.setComponentEnabledSetting(enableCn,PackageManager.COMPONENT_ENABLED_STATE_ENABLED,PackageManager.DONT_KILL_APP);
        }
        for(Map.Entry<String,String> entry : LAUNCHER_ALIASES.entrySet()){
            if(entry.getKey().equals(target)) continue;
            ComponentName disableCn=new ComponentName(this,getPackageName()+entry.getValue());
            int cur=pm.getComponentEnabledSetting(disableCn);
            boolean shouldDisable=cur==PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                    || (entry.getKey().equals("default") && cur==PackageManager.COMPONENT_ENABLED_STATE_DEFAULT);
            if(shouldDisable){
                pm.setComponentEnabledSetting(disableCn,PackageManager.COMPONENT_ENABLED_STATE_DISABLED,PackageManager.DONT_KILL_APP);
            }
        }
        refreshPinnedShortcuts();
    }
    private static int parseColorSafe(String hex,int fallback){
        try { return Color.parseColor(hex); }
        catch(Exception e){ return fallback; }
    }
    private Bitmap decodeIconBitmap(Uri uri) throws IOException {
        Bitmap raw;
        if(Build.VERSION.SDK_INT>=28){
            ImageDecoder.Source src=ImageDecoder.createSource(getContentResolver(),uri);
            raw=ImageDecoder.decodeBitmap(src,(decoder,info,source)->{
                int maxDim=Math.max(info.getSize().getWidth(),info.getSize().getHeight());
                int sample=1;
                while(maxDim/sample>1024) sample*=2;
                decoder.setTargetSampleSize(sample);
                decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
            });
        } else {
            BitmapFactory.Options bounds=new BitmapFactory.Options();
            bounds.inJustDecodeBounds=true;
            try(InputStream in=getContentResolver().openInputStream(uri)){
                if(in==null) throw new IOException("Could not open image.");
                BitmapFactory.decodeStream(in,null,bounds);
            }
            if(bounds.outWidth<=0 || bounds.outHeight<=0) throw new IOException("Unsupported image file.");
            int sample=1;
            int maxDim=Math.max(bounds.outWidth,bounds.outHeight);
            while(maxDim/sample>1024) sample*=2;
            BitmapFactory.Options opts=new BitmapFactory.Options();
            opts.inSampleSize=sample;
            try(InputStream in=getContentResolver().openInputStream(uri)){
                if(in==null) throw new IOException("Could not open image.");
                raw=BitmapFactory.decodeStream(in,null,opts);
            }
        }
        if(raw==null) throw new IOException("Could not decode this image.");
        int w=raw.getWidth(),h=raw.getHeight();
        int maxSide=512;
        if(w<=maxSide && h<=maxSide) return raw;
        float scale=(float)maxSide/Math.max(w,h);
        int tw=Math.max(1,Math.round(w*scale));
        int th=Math.max(1,Math.round(h*scale));
        Bitmap scaled=Bitmap.createScaledBitmap(raw,tw,th,true);
        if(scaled!=raw) raw.recycle();
        return scaled;
    }
    private Bitmap buildAdaptiveIconBitmap(String fit,String bgHex){
        int size=432;
        Bitmap out=Bitmap.createBitmap(size,size,Bitmap.Config.ARGB_8888);
        Canvas canvas=new Canvas(out);
        canvas.drawColor(parseColorSafe(bgHex,Color.parseColor("#122825")));
        File f=customIconFile();
        Bitmap src=f.exists() ? BitmapFactory.decodeFile(f.getPath()) : null;
        if(src!=null){
            Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
            float sw=src.getWidth(),sh=src.getHeight();
            if("contain".equals(fit)){
                float safe=284f;
                float scale=Math.min(safe/sw,safe/sh);
                float dw=sw*scale,dh=sh*scale;
                float left=(size-dw)/2f,top=(size-dh)/2f;
                canvas.drawBitmap(src,null,new RectF(left,top,left+dw,top+dh),paint);
            } else {
                float scale=Math.max(size/sw,size/sh);
                float dw=sw*scale,dh=sh*scale;
                float left=(size-dw)/2f,top=(size-dh)/2f;
                canvas.drawBitmap(src,null,new RectF(left,top,left+dw,top+dh),paint);
            }
            src.recycle();
        } else {
            Integer resId=LAUNCHER_DRAWABLES.getOrDefault(activeLauncherIcon(),R.drawable.ic_launcher);
            Drawable d=getDrawable(resId!=null ? resId : R.drawable.ic_launcher);
            if(d!=null){
                d.setBounds(0,0,size,size);
                d.draw(canvas);
            }
        }
        return out;
    }
    private Icon currentShortcutIcon(String fit,String bgHex){
        if(customIconFile().exists()){
            return Icon.createWithAdaptiveBitmap(buildAdaptiveIconBitmap(fit,bgHex));
        }
        Integer resId=LAUNCHER_DRAWABLES.getOrDefault(activeLauncherIcon(),R.drawable.ic_launcher);
        return Icon.createWithResource(this,resId!=null ? resId : R.drawable.ic_launcher);
    }
    private ShortcutInfo buildLauncherShortcut(String shortcutId,String fit,String bgHex){
        Intent launch=new Intent(this,MainActivity.class)
                .setAction(Intent.ACTION_MAIN)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        String name=getString(R.string.app_name);
        return new ShortcutInfo.Builder(this,shortcutId)
                .setShortLabel(name)
                .setLongLabel(name)
                .setIcon(currentShortcutIcon(fit,bgHex))
                .setIntent(launch)
                .build();
    }
    private void refreshPinnedShortcuts(){
        try {
            ShortcutManager sm=getSystemService(ShortcutManager.class);
            if(sm==null) return;
            String fit=appearance.getString("iconFit","cover");
            String bg=appearance.getString("iconBg","#122825");
            List<ShortcutInfo> updates=new ArrayList<>();
            for(ShortcutInfo s : sm.getPinnedShortcuts()){
                if(s.getId()!=null && s.getId().startsWith(SHORTCUT_PREFIX)){
                    updates.add(buildLauncherShortcut(s.getId(),fit,bg));
                }
            }
            if(!updates.isEmpty()) sm.updateShortcuts(updates);
        } catch(Exception ignored){}
    }
    private void pinCustomIcon(String fit,String bgHex) throws IOException {
        appearance.edit().putString("iconFit",fit).putString("iconBg",bgHex).apply();
        ShortcutManager sm=getSystemService(ShortcutManager.class);
        if(sm==null || !sm.isRequestPinShortcutSupported()){
            throw new IOException("Your launcher does not support pinned shortcuts.");
        }
        ShortcutInfo info=buildLauncherShortcut(SHORTCUT_PREFIX+System.currentTimeMillis(),fit,bgHex);
        if(!sm.requestPinShortcut(info,null)){
            throw new IOException("Could not request a home screen icon.");
        }
    }
    private void importIcon(Uri uri){
        if(uri==null || !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())) return;
        io.execute(()->{
            File tmp=null;
            Bitmap bmp=null;
            try {
                bmp=decodeIconBitmap(uri);
                tmp=File.createTempFile("custom_icon",".png",getFilesDir());
                try(FileOutputStream out=new FileOutputStream(tmp)){
                    if(!bmp.compress(Bitmap.CompressFormat.PNG,100,out)) throw new IOException("Could not save icon image.");
                }
                File dest=customIconFile();
                if(!tmp.renameTo(dest)){
                    dest.delete();
                    if(!tmp.renameTo(dest)) throw new IOException("Could not replace custom icon.");
                }
                tmp=null;
                refreshPinnedShortcuts();
                send("icon",new JSONObject().put("hasCustomIcon",true).put("v",System.currentTimeMillis()));
            } catch(Exception e){
                if(tmp!=null) tmp.delete();
                send("notice",e.getMessage()!=null ? e.getMessage() : "Unable to load that image.");
            } finally {
                if(bmp!=null) bmp.recycle();
            }
        });
    }
    private void send(String event,Object value) {
        String quoted=JSONObject.quote(event),json=JSONObject.wrap(value).toString();
        if(value instanceof String) json=JSONObject.quote((String)value);
        String script="window.receive("+quoted+","+json+")";
        ui.post(()->{if(view!=null) view.evaluateJavascript(script,null);});
    }
    private void window(JSONObject p){
        Window win=getWindow();
        int color=parseColorSafe(p.optString("color","#101416"),Color.rgb(16,20,22));
        if(view!=null) view.setBackgroundColor(color);
        win.setStatusBarColor(color);
        win.setNavigationBarColor(color);
        try {
            setTaskDescription(new ActivityManager.TaskDescription(getString(R.string.app_name),null,color | 0xFF000000));
        } catch(Exception ignored){}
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
                            ShortcutManager sm=getSystemService(ShortcutManager.class);
                            boolean canPin=sm!=null && sm.isRequestPinShortcutSupported();
                            yield orbit.status()
                                    .put("version",BuildConfig.VERSION_NAME)
                                    .put("files",new JSONArray(Arrays.asList(fileList())))
                                    .put("launcherIcon",activeLauncherIcon())
                                    .put("hasCustomIcon",customIconFile().exists())
                                    .put("canPinIcon",canPin);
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
                            if(p.optBoolean("local")) stored(key+".cover").delete();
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
                        case "pickIcon" -> {
                            ui.post(()->{
                                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                                    .setType("image/*");
                                startActivityForResult(i,42);
                            });
                            yield true;
                        }
                        case "clearIcon" -> {
                            File f=customIconFile();
                            if(f.exists() && !f.delete()) throw new IOException("Could not remove custom icon.");
                            refreshPinnedShortcuts();
                            yield true;
                        }
                        case "updateIconAppearance" -> {
                            String fit=p.optString("fit","cover");
                            String bg=p.optString("bg","#122825");
                            appearance.edit().putString("iconFit",fit).putString("iconBg",bg).apply();
                            refreshPinnedShortcuts();
                            yield true;
                        }
                        case "pinIcon" -> {
                            String fit=p.optString("fit","cover");
                            String bg=p.optString("bg","#122825");
                            pinCustomIcon(fit,bg);
                            yield true;
                        }
                        case "setLauncherIcon" -> {
                            String id=p.optString("id","default");
                            setLauncherIcon(id);
                            yield id;
                        }
                        case "window" -> {ui.post(()->window(p));yield true;}
                        case "player" -> PlayerService.snapshot();
                        case "audio" -> {
                            String action=p.getString("action");
                            Intent i=new Intent(MainActivity.this,PlayerService.class).setAction(action);
                            if(action.equals("open")){
                                String key=p.getString("key");
                                File local=stored(key+".bin");
                                if(local.isFile()) i.putExtra("file",local.getPath());
                                else if(p.has("remote")){
                                    JSONObject remote=p.getJSONObject("remote");
                                    JSONObject asset=orbit.audioAsset(remote.getInt("book"),remote.getInt("id"),remote.getString("ext"));
                                    i.putExtra("stream",asset.getString("path")).putExtra("size",asset.optLong("sizeBytes",remote.optLong("size",-1)));
                                } else throw new IOException("Local audio file unavailable.");
                                i.putExtra("key",key)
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
        if(code!=RESULT_OK||data==null)return;
        if(request==42){
            if(data.getData()!=null) importIcon(data.getData());
            return;
        }
        if(request!=41)return;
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
