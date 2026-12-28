package app.sakina.prayer;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;

/** Stores the reminder plan and schedules one exact alarm per item; survives reboots via SakinaBootReceiver. */
final class SakinaAlarms {
    static final String PREFS = "sakina-alarms";
    private SakinaAlarms() {}

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    static boolean canExact(Context c) {
        if (Build.VERSION.SDK_INT < 31) return true;
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        return am != null && am.canScheduleExactAlarms();
    }

    private static PendingIntent intentFor(Context c, JSONObject item, int flags) {
        Intent i = new Intent(c, SakinaAlarmReceiver.class).setAction("app.sakina.prayer.ALARM")
            .putExtra("id", item.optInt("id"))
            .putExtra("kind", item.optString("kind"))
            .putExtra("title", item.optString("title"))
            .putExtra("body", item.optString("body"))
            .putExtra("prayer", item.optString("prayer"))
            .putExtra("heading", item.optString("heading"));
        return PendingIntent.getBroadcast(c, item.optInt("id"), i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent launchIntent(Context c) {
        Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        if (open == null) open = new Intent(c, MainActivity.class);
        return PendingIntent.getActivity(c, 900001, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void cancelAll(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        try {
            JSONArray items = new JSONArray(prefs(c).getString("items", "[]"));
            for (int k = 0; k < items.length(); k++) {
                PendingIntent pi = intentFor(c, items.getJSONObject(k), PendingIntent.FLAG_NO_CREATE);
                if (pi != null && am != null) { am.cancel(pi); pi.cancel(); }
            }
        } catch (Exception ignored) { }
        prefs(c).edit().remove("items").apply();
    }

    static void store(Context c, String json, boolean adhanSound) {
        prefs(c).edit().putString("items", json).putBoolean("adhanSound", adhanSound).apply();
    }

    static int scheduleStored(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return 0;
        boolean exact = canExact(c);
        long now = System.currentTimeMillis();
        int count = 0;
        try {
            JSONArray items = new JSONArray(prefs(c).getString("items", "[]"));
            for (int k = 0; k < items.length(); k++) {
                JSONObject item = items.getJSONObject(k);
                long at = item.optLong("at");
                if (at <= now) continue;
                PendingIntent pi = intentFor(c, item, PendingIntent.FLAG_UPDATE_CURRENT);
                // Prayer times use the alarm-clock API: it needs no special permission and is the
                // schedule Xiaomi/Huawei/Oppo/Vivo battery managers reliably leave alone.
                if ("prayer".equals(item.optString("kind"))) {
                    am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, launchIntent(c)), pi);
                } else if (exact) {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                } else {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                }
                count++;
            }
        } catch (Exception ignored) { }
        return count;
    }
}
