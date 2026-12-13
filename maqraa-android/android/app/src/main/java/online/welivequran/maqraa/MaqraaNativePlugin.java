package online.welivequran.maqraa;

import android.content.Intent;
import android.net.Uri;

import com.getcapacitor.Bridge;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** The small bridge the web page talks to for the things a page cannot do alone:
 *  keeping audio alive with the screen off, the lock-screen transport, the daily
 *  wird reminder, and sharing out to WhatsApp. Every method fails soft: a broken
 *  native path must never take the portal down with it. */
@CapacitorPlugin(
    name = "MaqraaNative",
    permissions = {
        @com.getcapacitor.annotation.Permission(
            alias = "notifications",
            strings = { android.Manifest.permission.POST_NOTIFICATIONS })
    })
public class MaqraaNativePlugin extends Plugin {

    static Bridge sharedBridge;

    @Override
    public void load() {
        sharedBridge = getBridge();
    }

    @PluginMethod
    public void startSession(PluginCall call) {
        try {
            String title = call.getString("title", "المقرأة الحرّة");
            String subtitle = call.getString("subtitle", "");
            boolean playing = Boolean.TRUE.equals(call.getBoolean("playing", Boolean.FALSE));
            MaqraaAudioService.update(title, subtitle, playing);
            Intent i = new Intent(getContext(), MaqraaAudioService.class);
            if (android.os.Build.VERSION.SDK_INT >= 26) getContext().startForegroundService(i);
            else getContext().startService(i);
            call.resolve();
        } catch (Throwable t) {
            call.reject("startSession failed: " + t);
        }
    }

    @PluginMethod
    public void updateSession(PluginCall call) {
        try {
            MaqraaAudioService.update(
                call.getString("title", "المقرأة الحرّة"),
                call.getString("subtitle", ""),
                Boolean.TRUE.equals(call.getBoolean("playing", Boolean.FALSE)));
            call.resolve();
        } catch (Throwable t) {
            call.reject("updateSession failed: " + t);
        }
    }

    @PluginMethod
    public void endSession(PluginCall call) {
        try {
            getContext().stopService(new Intent(getContext(), MaqraaAudioService.class));
            call.resolve();
        } catch (Throwable t) {
            call.reject("endSession failed: " + t);
        }
    }

    @PluginMethod
    public void scheduleWird(PluginCall call) {
        try {
            Integer hour = call.getInt("hour");
            Integer minute = call.getInt("minute");
            if (hour == null || minute == null) { call.reject("hour and minute are required"); return; }
            WirdAlarm.schedule(getContext(), hour, minute);
            JSObject out = new JSObject();
            out.put("scheduled", true);
            call.resolve(out);
        } catch (Throwable t) {
            call.reject("scheduleWird failed: " + t);
        }
    }

    @PluginMethod
    public void cancelWird(PluginCall call) {
        try {
            WirdAlarm.cancel(getContext());
            call.resolve();
        } catch (Throwable t) {
            call.reject("cancelWird failed: " + t);
        }
    }

    /** Share plain text, or an image the page rendered, straight to WhatsApp. */
    @PluginMethod
    public void share(PluginCall call) {
        try {
            String text = call.getString("text", "");
            String base64 = call.getString("base64", null);
            String filename = call.getString("filename", "maqraa.png");
            Intent send;
            if (base64 != null && base64.length() > 0) {
                Uri uri = ShareStore.writeImage(getContext(), base64, filename);
                if (uri == null) { call.reject("image could not be written"); return; }
                send = new Intent(Intent.ACTION_SEND);
                send.setType("image/png");
                send.putExtra(Intent.EXTRA_STREAM, uri);
                send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                if (text != null && text.length() > 0) send.putExtra(Intent.EXTRA_TEXT, text);
            } else {
                send = new Intent(Intent.ACTION_SEND);
                send.setType("text/plain");
                send.putExtra(Intent.EXTRA_TEXT, text == null ? "" : text);
            }
            Intent chooser = Intent.createChooser(send, "مشاركة");
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);
            call.resolve();
        } catch (Throwable t) {
            call.reject("share failed: " + t);
        }
    }

    /** Ask for the notification permission on Android 13+ (the reminder needs it). */
    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        try {
            if (android.os.Build.VERSION.SDK_INT >= 33) {
                requestPermissionForAlias("notifications", call, "notificationsCallback");
            } else {
                JSObject out = new JSObject();
                out.put("granted", true);
                call.resolve(out);
            }
        } catch (Throwable t) {
            call.reject("requestNotificationPermission failed: " + t);
        }
    }

    @com.getcapacitor.annotation.PermissionCallback
    private void notificationsCallback(PluginCall call) {
        JSObject out = new JSObject();
        out.put("granted", getPermissionState("notifications") == com.getcapacitor.PermissionState.GRANTED);
        call.resolve(out);
    }

}
