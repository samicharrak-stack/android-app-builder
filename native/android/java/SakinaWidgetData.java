package app.sakina.prayer;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.icu.util.IslamicCalendar;
import com.getcapacitor.JSArray;
import com.getcapacitor.PluginCall;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** Shared offline snapshot & Hijri/countdown formatter for all Sakina Android home screen widgets. */
final class SakinaWidgetData {
    static final String PREFS = "sakina-widget-data";
    static final String[] HIJRI_MONTHS = {
        "محرّم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة",
        "رجب", "شعبان", "رمضان", "شوّال", "ذو القعدة", "ذو الحجة"
    };
    private static final String[] GREG_MONTHS = {
        "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
        "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"
    };

    static final class PrayerSlot {
        final String key;
        final String name;
        final String time;
        final long at;

        PrayerSlot(String key, String name, String time, long at) {
            this.key = key;
            this.name = name;
            this.time = time;
            this.at = at;
        }
    }

    private SakinaWidgetData() {}

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static void saveFromCall(Context c, PluginCall call) {
        SharedPreferences.Editor ed = prefs(c).edit();
        String city = call.getString("city");
        if (city != null && !city.isEmpty()) ed.putString("city", city);
        if (call.hasOption("khatmaActive")) ed.putBoolean("khatmaActive", Boolean.TRUE.equals(call.getBoolean("khatmaActive", false)));
        if (call.hasOption("khatmaPage")) ed.putInt("khatmaPage", Math.max(1, Math.min(604, call.getInt("khatmaPage", 1))));
        if (call.hasOption("khatmaTargetDays")) ed.putInt("khatmaTargetDays", Math.max(1, call.getInt("khatmaTargetDays", 30)));
        if (call.hasOption("tomorrowFajr")) {
            Long tf = call.getLong("tomorrowFajr");
            if (tf != null && tf > 0) ed.putLong("tomorrowFajr", tf);
        }
        JSArray prayers = call.getArray("prayers");
        if (prayers != null && prayers.length() > 0) {
            ed.putString("prayers", prayers.toString());
        }
        ed.apply();
    }

    static String city(Context c) {
        return prefs(c).getString("city", "مكة المكرمة");
    }

    static int khatmaPage(Context c) {
        return prefs(c).getInt("khatmaPage", 1);
    }

    static boolean khatmaActive(Context c) {
        return prefs(c).getBoolean("khatmaActive", false);
    }

    static int khatmaTargetDays(Context c) {
        return prefs(c).getInt("khatmaTargetDays", 30);
    }

    static PrayerSlot[] loadPrayers(Context c) {
        try {
            JSONArray arr = new JSONArray(prefs(c).getString("prayers", "[]"));
            if (arr.length() == 0) return new PrayerSlot[0];
            PrayerSlot[] out = new PrayerSlot[arr.length()];
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                out[i] = new PrayerSlot(
                    o.optString("key", ""),
                    o.optString("name", ""),
                    o.optString("time", "--:--"),
                    o.optLong("at", 0L)
                );
            }
            return out;
        } catch (Exception ignored) {
            return new PrayerSlot[0];
        }
    }

    static int nextPrayerIndex(PrayerSlot[] slots, long now) {
        for (int i = 0; i < slots.length; i++) {
            if (slots[i].at > now) return i;
        }
        return 0;
    }

    static long nextPrayerAt(Context c, PrayerSlot[] slots, int idx, long now) {
        if (slots.length == 0) return 0L;
        if (slots[idx].at > now) return slots[idx].at;
        long tomorrow = prefs(c).getLong("tomorrowFajr", 0L);
        return tomorrow > now ? tomorrow : slots[idx].at + 86_400_000L;
    }

    static String formatRemainingArabic(long diffMs) {
        if (diffMs <= 0) return "الآن";
        long totalMin = Math.max(1, Math.round(diffMs / 60_000.0));
        long hours = totalMin / 60;
        long mins = totalMin % 60;
        if (hours == 0) return mins + " دقيقة";
        if (mins == 0) return hours == 1 ? "ساعة" : (hours == 2 ? "ساعتان" : hours + " ساعات");
        return hours + " س " + mins + " د";
    }

    static String formatClockCountdown(long diffMs) {
        long secs = Math.max(0L, diffMs / 1000L);
        long h = secs / 3600L;
        long m = (secs % 3600L) / 60L;
        return String.format(Locale.US, "%02d:%02d", h, m);
    }

    static String hijriDay() {
        try {
            IslamicCalendar cal = new IslamicCalendar();
            cal.setCalculationType(IslamicCalendar.CalculationType.ISLAMIC_UMALQURA);
            return String.valueOf(cal.get(IslamicCalendar.DAY_OF_MONTH));
        } catch (Throwable ignored) {
            return "";
        }
    }

    static int hijriDayInt() {
        try {
            IslamicCalendar cal = new IslamicCalendar();
            cal.setCalculationType(IslamicCalendar.CalculationType.ISLAMIC_UMALQURA);
            return cal.get(IslamicCalendar.DAY_OF_MONTH);
        } catch (Throwable ignored) {
            return 1;
        }
    }

    static String hijriMonthName() {
        try {
            IslamicCalendar cal = new IslamicCalendar();
            cal.setCalculationType(IslamicCalendar.CalculationType.ISLAMIC_UMALQURA);
            int m = cal.get(IslamicCalendar.MONTH);
            return (m >= 0 && m < HIJRI_MONTHS.length) ? HIJRI_MONTHS[m] : "";
        } catch (Throwable ignored) {
            return "";
        }
    }

    static String hijriFull() {
        try {
            IslamicCalendar cal = new IslamicCalendar();
            cal.setCalculationType(IslamicCalendar.CalculationType.ISLAMIC_UMALQURA);
            return cal.get(IslamicCalendar.DAY_OF_MONTH) + " " + HIJRI_MONTHS[cal.get(IslamicCalendar.MONTH)] + " " + cal.get(IslamicCalendar.YEAR) + " هـ";
        } catch (Throwable ignored) {
            return "";
        }
    }

    static String weekdayAr() {
        return new SimpleDateFormat("EEEE", new Locale("ar")).format(new Date());
    }

    static String gregDay() {
        return String.valueOf(Calendar.getInstance().get(Calendar.DAY_OF_MONTH));
    }

    static String gregMonthName() {
        int m = Calendar.getInstance().get(Calendar.MONTH);
        return (m >= 0 && m < GREG_MONTHS.length) ? GREG_MONTHS[m] : "";
    }

    static String nextPrayerSummary(Context c) {
        PrayerSlot[] slots = loadPrayers(c);
        if (slots.length == 0) return "افتح سكينة لضبط المواقيت";
        long now = System.currentTimeMillis();
        int idx = nextPrayerIndex(slots, now);
        long target = nextPrayerAt(c, slots, idx, now);
        return slots[idx].name + " بعد : " + formatRemainingArabic(target - now);
    }

    static PendingIntent openAppIntent(Context c, int requestCode) {
        Intent launch = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        if (launch == null) launch = new Intent(c, MainActivity.class);
        return PendingIntent.getActivity(c, requestCode, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Sends an update broadcast to every Sakina widget provider currently placed on the home screen. */
    static void refreshAllWidgets(Context c) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(c);
        Class<?>[] providers = {
            SakinaWidget.class,
            SakinaAyahWidget.class,
            SakinaHijriWidget.class,
            SakinaCalendarWidget.class,
            SakinaPrayerBarWidget.class,
            SakinaPrayerRowWidget.class,
            SakinaPrayerListWidget.class,
            SakinaOccasionWidget.class,
            SakinaKhatmaWidget.class
        };
        for (Class<?> cls : providers) {
            int[] ids = mgr.getAppWidgetIds(new ComponentName(c, cls));
            if (ids != null && ids.length > 0) {
                Intent i = new Intent(c, cls)
                    .setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
                    .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
                c.sendBroadcast(i);
            }
        }
    }
}
