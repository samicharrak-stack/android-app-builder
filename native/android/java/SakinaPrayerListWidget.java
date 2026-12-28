package app.sakina.prayer;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;
import android.widget.RemoteViews;

/** Compact vertical 5-prayer list widget with dark countdown pill. */
public class SakinaPrayerListWidget extends AppWidgetProvider {
    private static final int[] ROW_IDS = {
        R.id.sakina_plist_r0, R.id.sakina_plist_r1, R.id.sakina_plist_r2, R.id.sakina_plist_r3, R.id.sakina_plist_r4
    };
    private static final int[] NAME_IDS = {
        R.id.sakina_plist_n0, R.id.sakina_plist_n1, R.id.sakina_plist_n2, R.id.sakina_plist_n3, R.id.sakina_plist_n4
    };
    private static final int[] TIME_IDS = {
        R.id.sakina_plist_t0, R.id.sakina_plist_t1, R.id.sakina_plist_t2, R.id.sakina_plist_t3, R.id.sakina_plist_t4
    };

    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) render(context, manager, id);
    }

    @Override public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        render(context, manager, id);
    }

    private static void render(Context context, AppWidgetManager manager, int id) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.sakina_widget_prayer_list);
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
            views.setInt(ROW_IDS[i], "setBackgroundResource", isActive ? R.drawable.sakina_widget_active_prayer : 0);
            views.setTextColor(NAME_IDS[i], isActive ? accent : muted);
            views.setTextColor(TIME_IDS[i], isActive ? accent : ink);
        }

        if (slots.length > 0) {
            long target = SakinaWidgetData.nextPrayerAt(context, slots, active, now);
            views.setTextViewText(R.id.sakina_plist_pill, "الصلاة بعد : " + SakinaWidgetData.formatClockCountdown(target - now));
        } else {
            views.setTextViewText(R.id.sakina_plist_pill, "افتح سكينة");
        }
        views.setOnClickPendingIntent(R.id.sakina_plist_root, SakinaWidgetData.openAppIntent(context, 7000 + id));
        manager.updateAppWidget(id, views);
    }
}
