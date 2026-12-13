package online.welivequran.maqraa;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

/** The daily wird reminder: one local alarm a day at the time he picked on the page.
 *  A local alarm, not a push: nothing paid, no server, and it works with no internet. */
public class WirdAlarm {

    static final String PREFS = "maqraa_wird";
    static final String CHANNEL = "maqraa_wird";
    static final int REQ = 7201;
    static final int NOTIF_ID = 7202;

    static void schedule(Context ctx, int hour, int minute) {
        try {
            SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            sp.edit().putInt("hour", hour).putInt("minute", minute).putBoolean("on", true).apply();
            set(ctx, hour, minute);
        } catch (Throwable ignored) { }
    }

    static void set(Context ctx, int hour, int minute) {
        try {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            long when = nextTrigger(hour, minute);
            Intent i = new Intent(ctx, WirdReceiver.class);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
            PendingIntent pi = PendingIntent.getBroadcast(ctx, REQ, i, flags);
            if (Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi);
            else am.set(AlarmManager.RTC_WAKEUP, when, pi);
        } catch (Throwable ignored) { }
    }

    static long nextTrigger(int hour, int minute) {
        java.util.Calendar now = java.util.Calendar.getInstance();
        java.util.Calendar t = (java.util.Calendar) now.clone();
        t.set(java.util.Calendar.HOUR_OF_DAY, hour);
        t.set(java.util.Calendar.MINUTE, minute);
        t.set(java.util.Calendar.SECOND, 0);
        t.set(java.util.Calendar.MILLISECOND, 0);
        if (t.getTimeInMillis() <= now.getTimeInMillis()) t.add(java.util.Calendar.DAY_OF_YEAR, 1);
        return t.getTimeInMillis();
    }

    static void cancel(Context ctx) {
        try {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            Intent i = new Intent(ctx, WirdReceiver.class);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
            PendingIntent pi = PendingIntent.getBroadcast(ctx, REQ, i, flags);
            if (am != null) am.cancel(pi);
            ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("on", false).apply();
        } catch (Throwable ignored) { }
    }

    static void notifyWird(Context ctx) {
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationChannel ch = new NotificationChannel(CHANNEL, "تذكير الورد اليومي", NotificationManager.IMPORTANCE_DEFAULT);
                nm.createNotificationChannel(ch);
            }
            Intent open = new Intent(ctx, MainActivity.class);
            open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            open.putExtra("maqraa_deeplink", "https://welivequran.online/maqraa.html#wird");
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
            PendingIntent pi = PendingIntent.getActivity(ctx, 7203, open, flags);
            Notification.Builder b;
            if (Build.VERSION.SDK_INT >= 26) b = new Notification.Builder(ctx, CHANNEL);
            else b = new Notification.Builder(ctx);
            b.setSmallIcon(android.R.drawable.ic_popup_reminder)
                .setContentTitle("ورد اليوم")
                .setContentText("وقت الورد اليومي — افتح المقرأة واقرأ وردك.")
                .setAutoCancel(true)
                .setContentIntent(pi);
            nm.notify(NOTIF_ID, b.build());
        } catch (Throwable ignored) { }
    }

    /** Fires at the chosen time, then arms tomorrow's. */
    public static class WirdReceiver extends BroadcastReceiver {
        @Override
        public void onReceive(Context context, Intent intent) {
            try {
                SharedPreferences sp = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
                if (!sp.getBoolean("on", false)) return;
                notifyWird(context);
                set(context, sp.getInt("hour", 20), sp.getInt("minute", 0));
            } catch (Throwable ignored) { }
        }
    }

    /** Alarms do not survive a reboot; put the next one back. */
    public static class BootReceiver extends BroadcastReceiver {
        @Override
        public void onReceive(Context context, Intent intent) {
            try {
                SharedPreferences sp = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
                if (sp.getBoolean("on", false)) set(context, sp.getInt("hour", 20), sp.getInt("minute", 0));
            } catch (Throwable ignored) { }
        }
    }
}
