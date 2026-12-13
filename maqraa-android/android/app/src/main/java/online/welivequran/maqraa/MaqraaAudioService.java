package online.welivequran.maqraa;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.IBinder;
import android.webkit.WebView;

/** Holds the process up while the page plays Quran audio, so playback survives the
 *  screen locking and the app going to the background, and puts the transport on
 *  the lock screen. Commands travel back to the page as a JS call on the player. */
public class MaqraaAudioService extends Service {

    static final String CHANNEL = "maqraa_playback";
    static final int NOTIF_ID = 7101;

    private static volatile String sTitle = "المقرأة الحرّة";
    private static volatile String sSubtitle = "";
    private static volatile boolean sPlaying = false;

    private MediaSession session;

    static void update(String title, String subtitle, boolean playing) {
        if (title != null && title.length() > 0) sTitle = title;
        sSubtitle = subtitle == null ? "" : subtitle;
        sPlaying = playing;
    }

    /** Fire a command into the page's own player; nothing here owns the audio. */
    static void sendToPage(String js) {
        try {
            if (MaqraaNativePlugin.sharedBridge == null) return;
            WebView wv = MaqraaNativePlugin.sharedBridge.getWebView();
            if (wv == null) return;
            wv.post(() -> {
                try { wv.evaluateJavascript(js, null); } catch (Throwable ignored) { }
            });
        } catch (Throwable ignored) { }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        try {
            createChannel();
            session = new MediaSession(this, "maqraa");
            session.setCallback(new MediaSession.Callback() {
                @Override public void onPlay() { sendToPage("window.MaqraaNative&&window.MaqraaNative.onMediaCommand&&window.MaqraaNative.onMediaCommand('play')"); }
                @Override public void onPause() { sendToPage("window.MaqraaNative&&window.MaqraaNative.onMediaCommand&&window.MaqraaNative.onMediaCommand('pause')"); }
                @Override public void onSkipToNext() { sendToPage("window.MaqraaNative&&window.MaqraaNative.onMediaCommand&&window.MaqraaNative.onMediaCommand('next')"); }
                @Override public void onSkipToPrevious() { sendToPage("window.MaqraaNative&&window.MaqraaNative.onMediaCommand&&window.MaqraaNative.onMediaCommand('prev')"); }
                @Override public void onSeekTo(long pos) { sendToPage("window.MaqraaNative&&window.MaqraaNative.onMediaCommand&&window.MaqraaNative.onMediaCommand('seek'," + pos + ")"); }
                @Override public void onStop() { sendToPage("window.MaqraaNative&&window.MaqraaNative.onMediaCommand&&window.MaqraaNative.onMediaCommand('pause')"); }
            });
            session.setActive(true);
        } catch (Throwable ignored) { }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        try {
            Notification n = build();
            if (Build.VERSION.SDK_INT >= 29) {
                startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(NOTIF_ID, n);
            }
        } catch (Throwable t) {
            // Never let a notification failure kill the page: stop being foreground, keep serving.
            try { stopForeground(true); } catch (Throwable ignored) { }
        }
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        try { if (session != null) { session.setActive(false); session.release(); } } catch (Throwable ignored) { }
        try { stopForeground(true); } catch (Throwable ignored) { }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }

    private void createChannel() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "تشغيل التلاوة", NotificationManager.IMPORTANCE_LOW);
        ch.setShowBadge(false);
        ch.setSound(null, null);
        nm.createNotificationChannel(ch);
    }

    private PendingIntent openApp() {
        Intent i = new Intent(this, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(this, 41, i, flags);
    }

    private Notification.Action action(int icon, String label, String command) {
        Intent i = new Intent(this, MediaCommandReceiver.class);
        i.setAction(MediaCommandReceiver.ACTION);
        i.putExtra(MediaCommandReceiver.EXTRA_COMMAND, command);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getBroadcast(this, command.hashCode(), i, flags);
        return new Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(this, icon), label, pi).build();
    }

    private Notification build() {
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) b = new Notification.Builder(this, CHANNEL);
        else b = new Notification.Builder(this);
        b.setSmallIcon(android.R.drawable.ic_media_play)
            .setContentTitle(sTitle)
            .setContentText(sSubtitle)
            .setContentIntent(openApp())
            .setOngoing(sPlaying)
            .setOnlyAlertOnce(true)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .addAction(action(android.R.drawable.ic_media_previous, "السابق", "prev"))
            .addAction(sPlaying
                ? action(android.R.drawable.ic_media_pause, "إيقاف مؤقت", "pause")
                : action(android.R.drawable.ic_media_play, "تشغيل", "play"))
            .addAction(action(android.R.drawable.ic_media_next, "التالي", "next"));
        try {
            if (session != null) {
                PlaybackState state = new PlaybackState.Builder()
                    .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE
                        | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_SKIP_TO_NEXT
                        | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_SEEK_TO)
                    .setState(sPlaying ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, 0L, 1f)
                    .build();
                session.setPlaybackState(state);
                MediaMetadata md = new MediaMetadata.Builder()
                    .putString(MediaMetadata.METADATA_KEY_TITLE, sTitle)
                    .putString(MediaMetadata.METADATA_KEY_ARTIST, sSubtitle)
                    .build();
                session.setMetadata(md);
                b.setStyle(new Notification.MediaStyle()
                    .setMediaSession(session.getSessionToken())
                    .setShowActionsInCompactView(0, 1, 2));
            }
        } catch (Throwable ignored) { }
        if (Build.VERSION.SDK_INT >= 26) return b.build();
        return b.build();
    }
}
