package online.welivequran.maqraa;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Turns a lock-screen transport tap into a command for the page. */
public class MediaCommandReceiver extends BroadcastReceiver {
    static final String ACTION = "online.welivequran.maqraa.MEDIA_COMMAND";
    static final String EXTRA_COMMAND = "command";

    @Override
    public void onReceive(Context context, Intent intent) {
        try {
            String cmd = intent == null ? null : intent.getStringExtra(EXTRA_COMMAND);
            if (cmd == null) return;
            boolean playing = "play".equals(cmd);
            if ("play".equals(cmd) || "pause".equals(cmd)) {
                MaqraaAudioService.update(null, null, playing);
                context.startService(new Intent(context, MaqraaAudioService.class));
            }
            MaqraaAudioService.sendToPage(
                "window.MaqraaNative&&window.MaqraaNative.onMediaCommand&&window.MaqraaNative.onMediaCommand('" + cmd + "')");
        } catch (Throwable ignored) { }
    }
}
