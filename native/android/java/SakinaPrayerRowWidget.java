package app.sakina.prayer;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;
import android.widget.RemoteViews;

/** Wide horizontal 5-prayer row widget highlighting the upcoming prayer. */
public class SakinaPrayerRowWidget extends AppWidgetProvider {
    private static final int[] COL_IDS = {
        R.id.sakina_prow_c0, R.id.sakina_prow_c1, R.id.sakina_prow_c2, R.id.sakina_prow_c3, R.id.sakina_prow_c4
    };
    private static final int[] NAME_IDS = {
        R.id.sakina_prow_n0, R.id.sakina_prow_n1, R.id.sakina_prow_n2, R.id.sakina_prow_n3, R.id.sakina_prow_n4
    };
    private static final int[] TIME_IDS = {
        R.id.sakina_prow_t0, R.id.sakina_prow_t1, R.id.sakina_prow_t2, R.id.sakina_prow_t3, R.id.sakina_prow_t4
    };

    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) render(context, manager, id);
    }

    @Override public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        render(context, manager, id);
    }

    private static void render(Context context, AppWidgetManager manager, int id) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.sakina_widget_prayer_row);
        views.setTextViewText(R.id.sakina_prow_city, SakinaWidgetData.city(context));
        views.setTextViewText(R.id.sakina_prow_weekday, SakinaWidgetData.weekdayAr());
        views.setTextViewText(R.id.sakina_prow_day, SakinaWidgetData.hijriDay());
        views.setTextViewText(R.id.sakina_prow_month, SakinaWidgetData.hijriMonthName());
        views.setTextViewText(R.id.sakina_prow_countdown, SakinaWidgetData.nextPrayerSummary(context));

        SakinaWidgetData.PrayerSlot[] slots = SakinaWidgetData.loadPrayers(context);
        long now = System.currentTimeMillis();
        int active = slots.length > 0 ? SakinaWidgetData.nextPrayerIndex(slots, now) : -1;
        int ink = context.getColor(R.color.sakina_widget_text);
        int muted = context.getColor(R.color.sakina_widget_muted);
        int accent = context.getColor(R.color.sakina_widget_accent);

        for (int i = 0; i < 5; i++) {
            if (i < slots.length) {
                views.setTextViewText(NAME_IDS[i], slots[i].name);
                views.setTextViewText(TIME_IDS[i], slots[i].time);
            }
            boolean isActive = i == active;
            views.setInt(COL_IDS[i], "setBackgroundResource", isActive ? R.drawable.sakina_widget_active_prayer : 0);
            views.setTextColor(NAME_IDS[i], isActive ? accent : muted);
            views.setTextColor(TIME_IDS[i], isActive ? accent : ink);
        }

        views.setOnClickPendingIntent(R.id.sakina_prow_root, SakinaWidgetData.openAppIntent(context, 6000 + id));
        manager.updateAppWidget(id, views);
    }
}
