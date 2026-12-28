package app.sakina.prayer;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/** Fires at prayer or dhikr time: posts a full-screen notification that opens SakinaAlertActivity. */
public class SakinaAlarmReceiver extends BroadcastReceiver {
    static final String ADHAN_CHANNEL = "sakina-alert-adhan-v1";
    static final String DHIKR_CHANNEL = "sakina-alert-dhikr-v1";

    @Override public void onReceive(Context context, Intent intent) {
        String kind = intent.getStringExtra("kind");
        String title = intent.getStringExtra("title");
        String body = intent.getStringExtra("body");
        String prayer = intent.getStringExtra("prayer");
        int id = intent.getIntExtra("id", 1);
        boolean adhan = "prayer".equals(kind);

        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            // The alert screen plays the adhan itself, so the adhan channel stays silent.
            NotificationChannel a = new NotificationChannel(ADHAN_CHANNEL, "شاشة الأذان", NotificationManager.IMPORTANCE_HIGH);
            a.setSound(null, null);
            a.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(a);
            NotificationChannel d = new NotificationChannel(DHIKR_CHANNEL, "شاشة الأذكار", NotificationManager.IMPORTANCE_HIGH);
            d.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            d.enableVibration(true);
            nm.createNotificationChannel(d);
        }

        Intent screen = new Intent(context, SakinaAlertActivity.class)
            .putExtras(intent)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent full = PendingIntent.getActivity(context, id, screen,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification.Builder b = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(context, adhan ? ADHAN_CHANNEL : DHIKR_CHANNEL)
            : new Notification.Builder(context);
        int icon = context.getResources().getIdentifier("ic_sakina_notification", "drawable", context.getPackageName());
        b.setSmallIcon(icon != 0 ? icon : android.R.drawable.ic_dialog_info)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new Notification.BigTextStyle().bigText(body))
            .setColor(0xFF07565B)
            .setCategory(adhan ? Notification.CATEGORY_ALARM : Notification.CATEGORY_REMINDER)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setContentIntent(full)
            .setFullScreenIntent(full, true);
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_MAX);
        try { nm.notify(id, b.build()); } catch (SecurityException ignored) { }

        // Full-screen intents only open the screen while the phone is locked/asleep, and some ROMs
        // (Xiaomi, Oppo, Vivo, Huawei, Android 14+ without permission) show only a banner. Wake the
        // screen and open the alert directly whenever Android allows it.
        try {
            android.os.PowerManager pm = (android.os.PowerManager) context.getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                @SuppressWarnings("deprecation")
                android.os.PowerManager.WakeLock wl = pm.newWakeLock(android.os.PowerManager.SCREEN_BRIGHT_WAKE_LOCK
                    | android.os.PowerManager.ACQUIRE_CAUSES_WAKEUP, "sakina:alert");
                wl.acquire(10_000);
            }
        } catch (Exception ignored) { }
        if (Build.VERSION.SDK_INT < 29 || SakinaAlarmPlugin.canOverlay(context)) {
            try { context.startActivity(screen); } catch (Exception ignored) { }
        }

        // When the app is open, let it show its own in-app screen too.
        SakinaAlarmPlugin.emit(kind, prayer, title, body);
        SakinaWidgetData.refreshAllWidgets(context);
    }
}
