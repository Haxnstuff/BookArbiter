package net.haxtech.folio;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import org.json.*;

final class Orbit {
    private static final String KEY = "folio_session";
    private final SharedPreferences prefs;
    private String server, access, user, refresh;
    private final Context context;

    Orbit(Context context) {
        this.context = context;
        prefs = context.getSharedPreferences("orbit", Context.MODE_PRIVATE);
        server = prefs.getString("server", context.getString(R.string.default_server));
        user = prefs.getString("user", "");
        try {
            if (!user.isEmpty()) refresh = decrypt(prefs.getString("session", ""));
        } catch (Exception e) { user = ""; }
    }

    private SecretKey master() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (store.containsAlias(KEY)) return (SecretKey)store.getKey(KEY,null);
        KeyGenerator generator = KeyGenerator.getInstance("AES","AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(KEY,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return generator.generateKey();
    }
    private String encrypt(String value) throws Exception {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE,master());
        return Base64.encodeToString(c.getIV(),2)+"."+Base64.encodeToString(c.doFinal(value.getBytes(StandardCharsets.UTF_8)),2);
    }
    private String decrypt(String value) throws Exception {
        String[] v = value.split("\\.");
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE,master(),new GCMParameterSpec(128,Base64.decode(v[0],2)));
        return new String(c.doFinal(Base64.decode(v[1],2)),StandardCharsets.UTF_8);
    }
    synchronized JSONObject status() throws Exception {
        return new JSONObject().put("server",server).put("user",user);
    }
    private HttpURLConnection connect(String host, String route, String token, JSONObject data) throws Exception {
        HttpURLConnection c = (HttpURLConnection)new URL(host+"/api/v1/"+route).openConnection();
        c.setInstanceFollowRedirects(false);
        c.setConnectTimeout(12000);
        c.setReadTimeout(45000);
        c.setRequestProperty("User-Agent",context.getString(R.string.app_name)+" Android/"+BuildConfig.VERSION_NAME);
        if (token!=null) c.setRequestProperty("Authorization","Bearer "+token);
        if (data!=null) {
            c.setDoOutput(true);
            c.setRequestMethod("POST");
            c.setRequestProperty("Content-Type","application/json");
            try(OutputStream out=c.getOutputStream()){out.write(data.toString().getBytes(StandardCharsets.UTF_8));}
        }
        return c;
    }
    private static void check(int code) throws IOException {
        if (code==401) throw new IOException("Check your BookOrbit sign-in.");
        if (code==403) throw new IOException("BookOrbit denied access to this item.");
        if (code==429) throw new IOException("Too many attempts. Try again later.");
        if (code<200 || code>=300) throw new IOException("BookOrbit returned HTTP "+code+".");
    }
    private static JSONObject json(HttpURLConnection c) throws Exception {
        try {
            check(c.getResponseCode());
            try(InputStream in=c.getInputStream(); ByteArrayOutputStream b=new ByteArrayOutputStream()){
                byte[] buf=new byte[16384];
                for(int n;(n=in.read(buf))!=-1;) b.write(buf,0,n);
                return b.size()==0 ? new JSONObject() : new JSONObject(b.toString("UTF-8"));
            }
        } finally { c.disconnect(); }
    }
    private void accept(String host,String name,JSONObject credentials) throws Exception {
        String a=credentials.getString("accessToken"),r=credentials.getString("refreshToken");
        // A rotated refresh token must be persisted before the next request can use it.
        boolean stored=prefs.edit().putString("server",host).putString("user",name).putString("session",encrypt(r)).commit();
        if(!stored) throw new IOException("Could not save this session. Check the free space on your phone.");
        server=host; user=name; access=a; refresh=r;
    }
    synchronized JSONObject login(JSONObject request) throws Exception {
        String host=request.getString("server").trim().replaceAll("/+$","");
        URI uri=new URI(host);
        if (!"https".equals(uri.getScheme()) || uri.getHost()==null || uri.getUserInfo()!=null || uri.getQuery()!=null || uri.getFragment()!=null)
            throw new IOException("Enter the HTTPS address of your BookOrbit server.");
        String name=request.getString("user").trim();
        JSONObject dto=new JSONObject().put("username",name).put("password",request.getString("pass"))
                .put("clientKind","native").put("deviceLabel",context.getString(R.string.app_name)+" for Android");
        accept(host,name,json(connect(host,"auth/login",null,dto)));
        return status();
    }
    synchronized JSONObject logout() throws Exception {
        String old=refresh;
        user=""; access=null; refresh=null;
        prefs.edit().remove("session").remove("user").apply();
        if(old!=null) try {json(connect(server,"auth/logout",null,new JSONObject().put("refreshToken",old)));} catch(Exception ignored){}
        return status();
    }
    private synchronized String token(String expired) throws Exception {
        if (refresh==null) throw new IOException("Sign in to BookOrbit first.");
        if (access==null || access.equals(expired))
            accept(server,user,json(connect(server,"auth/refresh",null,new JSONObject().put("refreshToken",refresh))));
        return access;
    }
    private HttpURLConnection request(String path, JSONObject data) throws Exception {
        String bearer,host;
        synchronized(this){bearer=token(null);host=server;}
        HttpURLConnection c=connect(host,path,bearer,data);
        if (c.getResponseCode()==401) {
            c.disconnect();
            synchronized(this){
                if (!host.equals(server)) throw new IOException("Server changed.");
                bearer=token(bearer);
            }
            c=connect(host,path,bearer,data);
        }
        return c;
    }
    JSONObject page(int page) throws Exception {
        JSONObject q=new JSONObject().put("sort",new JSONArray().put(new JSONObject().put("field","addedAt").put("dir","desc")))
              .put("pagination",new JSONObject().put("page",page).put("size",60));
        return json(request("books/query",q));
    }
    JSONObject progress(int id) throws Exception {
        return json(request("books/files/"+id+"/progress",null));
    }
    interface Status { void update(long size,long total); }
    void download(int id, File local, boolean cover, Status status) throws Exception {
        HttpURLConnection c=request(cover ? "books/"+id+"/thumbnail" : "books/files/"+id+"/download",null);
        File tmp=File.createTempFile("folio", ".part",context.getFilesDir());
        try {
            check(c.getResponseCode());
            long total=c.getContentLengthLong();
            if(total>context.getFilesDir().getUsableSpace()) throw new IOException("Not enough free space on this phone.");
            try(InputStream in=c.getInputStream(); OutputStream out=new FileOutputStream(tmp)){
                long size=MainActivity.copy(in,out,total,status);
                if (size==0 || (total>0 && total!=size)) throw new IOException("Download incomplete. Try again.");
            }
            if (!tmp.renameTo(local)) throw new IOException("Could not save this file.");
        } finally { c.disconnect(); tmp.delete(); }
    }
}
