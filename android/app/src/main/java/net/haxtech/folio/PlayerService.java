package net.haxtech.folio;

import android.app.*;
import android.content.*;
import android.media.*;
import android.media.session.*;
import android.os.*;
import org.json.JSONObject;

public class PlayerService extends Service {
    private static final String CHANNEL="reading";
    private static volatile String state="{}";
    private final Handler handler=new Handler(Looper.getMainLooper());
    private MediaPlayer player;
    private OnlineAudio stream;
    private MediaSession session;
    private AudioManager audio;
    private AudioFocusRequest focus;
    private boolean ready, resume;
    private String key,title,author,error;
    private float speed=1;
    private long end;
    private int duration,position;
    private final BroadcastReceiver unplug=new BroadcastReceiver(){
        @Override public void onReceive(Context c,Intent i){pause();}
    };
    private final Runnable tick=new Runnable(){
        @Override public void run(){
            if(end>0 && SystemClock.elapsedRealtime()>=end){end=0;pause();}
            publish(false);
            if(ready)handler.postDelayed(this,800);
        }
    };
    static JSONObject snapshot() throws Exception {return new JSONObject(state);}
    @Override public IBinder onBind(Intent i){return null;}
    @Override public void onCreate(){
        super.onCreate();
        getSystemService(NotificationManager.class).createNotificationChannel(
            new NotificationChannel(CHANNEL,"Audiobooks",NotificationManager.IMPORTANCE_LOW));
        session=new MediaSession(this,getString(R.string.app_name));
        session.setCallback(new MediaSession.Callback(){
            @Override public void onPlay(){play();}
            @Override public void onPause(){pause();}
            @Override public void onStop(){stopSelf();}
            @Override public void onSeekTo(long ms){seek((int)ms);}
            @Override public void onRewind(){seek(position-15000);}
            @Override public void onFastForward(){seek(position+30000);}
        });
        audio=getSystemService(AudioManager.class);
        focus=new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
            .setAudioAttributes(attributes()).setWillPauseWhenDucked(true)
            .setOnAudioFocusChangeListener(change->{
                if(change==AudioManager.AUDIOFOCUS_GAIN){if(resume)play();}
                else if(ready && player.isPlaying()){pause();resume=change!=AudioManager.AUDIOFOCUS_LOSS;}
            }).build();
        if(Build.VERSION.SDK_INT>=33) registerReceiver(unplug,new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY),RECEIVER_NOT_EXPORTED);
        else registerReceiver(unplug,new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY));
    }
    private AudioAttributes attributes(){
        return new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
    }
    private Notification.Action action(String id,int icon) {
        PendingIntent pi=PendingIntent.getService(this,id.hashCode(),new Intent(this,PlayerService.class).setAction(id),PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Action.Builder(icon,id,pi).build();
    }
    private void publish(boolean notify){
        boolean playing=ready && player.isPlaying();
        if(ready)position=player.getCurrentPosition();
        if(key!=null) getSharedPreferences("listen",MODE_PRIVATE).edit().putInt(key,position).apply();
        try{
            state=new JSONObject().put("key",key).put("duration",duration).put("pos",position).put("playing",playing)
                .put("timer",Math.max(0,end-SystemClock.elapsedRealtime())).put("speed",speed).put("error",error).toString();
        }catch(Exception ignored){}
        if(!notify)return;
        session.setPlaybackState(new PlaybackState.Builder()
            .setActions(PlaybackState.ACTION_PLAY|PlaybackState.ACTION_PAUSE|PlaybackState.ACTION_SEEK_TO|
              PlaybackState.ACTION_REWIND|PlaybackState.ACTION_FAST_FORWARD|PlaybackState.ACTION_STOP|PlaybackState.ACTION_PLAY_PAUSE)
            .setState(playing?PlaybackState.STATE_PLAYING:PlaybackState.STATE_PAUSED,position,speed).build());
        session.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE,title)
            .putString(MediaMetadata.METADATA_KEY_ARTIST,author).putLong(MediaMetadata.METADATA_KEY_DURATION,duration).build());
        PendingIntent content=PendingIntent.getActivity(this,1,new Intent(this,MainActivity.class),PendingIntent.FLAG_IMMUTABLE);
        Notification n=new Notification.Builder(this,CHANNEL)
            .setSmallIcon(R.drawable.headphones).setContentTitle(title).setContentText(author).setContentIntent(content)
            .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0,1,2))
            .addAction(action("rewind",android.R.drawable.ic_media_rew))
            .addAction(playing?action("pause",android.R.drawable.ic_media_pause):action("play",android.R.drawable.ic_media_play))
            .addAction(action("forward",android.R.drawable.ic_media_ff)).setOnlyAlertOnce(true).build();
        startForeground(7,n);
        if(ready && !playing) stopForeground(STOP_FOREGROUND_DETACH);
    }
    private void play(){
        if(!ready)return;
        resume=false;
        if(audio.requestAudioFocus(focus)==AudioManager.AUDIOFOCUS_REQUEST_GRANTED){
            player.start();
            try{player.setPlaybackParams(player.getPlaybackParams().setSpeed(speed));}catch(Exception e){speed=1;}
            session.setActive(true);
        }
        publish(true);
    }
    private void pause(){resume=false;if(ready){player.pause();publish(true);}}
    private void seek(int p){
        if(!ready)return;
        player.seekTo(Math.max(0,Math.min(duration,p)),MediaPlayer.SEEK_CLOSEST);
    }
    @Override public int onStartCommand(Intent i,int flags,int startId){
        if(i==null)return START_NOT_STICKY;
        double value=i.getDoubleExtra("value",0);
        if("open".equals(i.getAction())){
            if(player!=null){publish(false);releasePlayer();}
            handler.removeCallbacks(tick);ready=false;error=null;
            key=i.getStringExtra("key");title=i.getStringExtra("title");author=i.getStringExtra("author");
            speed=(float)i.getDoubleExtra("speed",1);
            duration=0;end=0;
            position=i.getBooleanExtra("bookmark",false)?(int)value:getSharedPreferences("listen",MODE_PRIVATE).getInt(key,(int)value);
            publish(true);
            player=new MediaPlayer();
            try{
                player.setAudioAttributes(attributes());
                player.setWakeMode(this,PowerManager.PARTIAL_WAKE_LOCK);
                if(i.hasExtra("stream")){
                    stream=new OnlineAudio(Orbit.shared(this),i.getStringExtra("stream"),i.getLongExtra("size",-1),getFileStreamPath(key+".bin"));
                    player.setDataSource(stream);
                } else player.setDataSource(i.getStringExtra("file"));
                player.setOnPreparedListener(m->{
                    duration=m.getDuration(); ready=true;
                    if(position>0 && position<duration-500)seek(position);
                    play();handler.post(tick);
                });
                player.setOnSeekCompleteListener(m->publish(true));
                player.setOnCompletionListener(m->{end=0;publish(true);audio.abandonAudioFocusRequest(focus);});
                player.setOnErrorListener((m,what,extra)->{failed();return true;});
                player.prepareAsync();
            }catch(Exception e){failed();}
        }else if(player==null || "stop".equals(i.getAction()))stopSelf();
        else switch(i.getAction()){
            case "play" -> play();
            case "pause" -> pause();
            case "seek" -> seek((int)value);
            case "forward" -> seek(position+30000);
            case "rewind" -> seek(position-15000);
            case "speed" -> {speed=(float)value;if(ready && player.isPlaying())play();else publish(false);}
            case "sleep" -> {end=value==0?0:SystemClock.elapsedRealtime()+(long)value;publish(false);}
        }
        return START_NOT_STICKY;
    }
    private void failed(){
        ready=false;
        error=stream==null ? "This audio file could not be decoded." : "Playback interrupted. Check your connection and retry.";
        publish(false);
        stopSelf();
    }
    private void releasePlayer(){
        if(stream!=null){stream.close();stream=null;}
        if(player!=null){player.release();player=null;}
    }
    @Override public void onDestroy(){
        handler.removeCallbacks(tick);unregisterReceiver(unplug);
        audio.abandonAudioFocusRequest(focus);
        releasePlayer();
        session.release();stopForeground(STOP_FOREGROUND_REMOVE);
        if(error==null)state="{}";
        super.onDestroy();
    }
}
