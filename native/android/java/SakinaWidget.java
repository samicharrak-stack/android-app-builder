package app.sakina.prayer;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.widget.RemoteViews;
import android.icu.util.IslamicCalendar;
import java.text.DateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/** Offline home-screen dhikr widget; it never starts a WebView in the background. */
public class SakinaWidget extends AppWidgetProvider {
    private static final String NEXT = "app.sakina.prayer.WIDGET_NEXT";
    private static final String[] DHIKR = {
        "سبحان الله وبحمده، سبحان الله العظيم",
        "اللهم صلِّ وسلم على نبينا محمد",
        "لا حول ولا قوة إلا بالله",
        "أستغفر الله العظيم وأتوب إليه",
        "سبحان الله، والحمد لله، ولا إله إلا الله، والله أكبر",
        "اللهم أعني على ذكرك وشكرك وحسن عبادتك",
        "يا حي يا قيوم برحمتك أستغيث"
    };

    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) render(context, manager, id);
    }

    @Override public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        render(context, manager, id);
    }

    @Override public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (!NEXT.equals(intent.getAction())) return;
        int id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        // Only handle widget ids actually owned by this provider.
        for (int owned : manager.getAppWidgetIds(new ComponentName(context, SakinaWidget.class))) {
            if (id == owned) {
                SharedPreferences prefs = context.getSharedPreferences("sakina-widget", Context.MODE_PRIVATE);
                String key = "offset-" + id;
                prefs.edit().putInt(key, (prefs.getInt(key, 0) + 1) % DHIKR.length).apply();
                render(context, manager, id);
                return;
            }
        }
    }

    @Override public void onDeleted(Context context, int[] ids) {
        SharedPreferences.Editor editor = context.getSharedPreferences("sakina-widget", Context.MODE_PRIVATE).edit();
        for (int id : ids) editor.remove("offset-" + id);
        editor.apply();
    }

    private static final String[] HIJRI_MONTHS = {
        "محرّم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة",
        "رجب", "شعبان", "رمضان", "شوّال", "ذو القعدة", "ذو الحجة"
    };

    private static String hijri() {
        try {
            IslamicCalendar cal = new IslamicCalendar();
            cal.setCalculationType(IslamicCalendar.CalculationType.ISLAMIC_UMALQURA);
            int day = cal.get(IslamicCalendar.DAY_OF_MONTH);
            int month = cal.get(IslamicCalendar.MONTH);
            int year = cal.get(IslamicCalendar.YEAR);
            return String.format(new Locale("ar"), "%d %s %d هـ", day, HIJRI_MONTHS[month], year);
        } catch (Throwable t) {
            return "";
        }
    }

    private static void render(Context context, AppWidgetManager manager, int id) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.sakina_widget);
        int offset = context.getSharedPreferences("sakina-widget", Context.MODE_PRIVATE).getInt("offset-" + id, 0);
        Calendar today = Calendar.getInstance();
        long day = (long) today.get(Calendar.YEAR) * 366 + today.get(Calendar.DAY_OF_YEAR);
        int index = (int) Math.floorMod(day + offset, (long) DHIKR.length);
        SakinaWidgetTypography.apply(context, manager, id, views, R.id.sakina_widget_dhikr, DHIKR[index]);
        views.setTextViewText(R.id.sakina_widget_hijri, SakinaWidgetData.hijriFull());
        Intent next = new Intent(context, SakinaWidget.class).setAction(NEXT)
            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id);
        views.setOnClickPendingIntent(R.id.sakina_widget_next,
            PendingIntent.getBroadcast(context, id, next, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        views.setOnClickPendingIntent(R.id.sakina_widget_root, SakinaWidgetData.openAppIntent(context, id));
        manager.updateAppWidget(id, views);
    }
}