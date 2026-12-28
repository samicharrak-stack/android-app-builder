package app.sakina.prayer;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;
import android.widget.RemoteViews;

/** Wide sage prayer progress bar widget showing previous, upcoming, and next prayers. */
public class SakinaPrayerBarWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) render(context, manager, id);
    }

    @Override public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        render(context, manager, id);
    }

    private static void render(Context context, AppWidgetManager manager, int id) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.sakina_widget_prayer_bar);
        views.setTextViewText(R.id.sakina_pbar_hijri_top, SakinaWidgetData.weekdayAr() + " " + SakinaWidgetData.hijriDay());
        views.setTextViewText(R.id.sakina_pbar_hijri_month, SakinaWidgetData.hijriMonthName());

        SakinaWidgetData.PrayerSlot[] slots = SakinaWidgetData.loadPrayers(context);
        if (slots.length >= 3) {
            long now = System.currentTimeMillis();
            int nextIdx = SakinaWidgetData.nextPrayerIndex(slots, now);
            int prevIdx = Math.floorMod(nextIdx - 1, slots.length);
            int afterIdx = (nextIdx + 1) % slots.length;
            long nextAt = SakinaWidgetData.nextPrayerAt(context, slots, nextIdx, now);
            long prevAt = slots[prevIdx].at <= now ? slots[prevIdx].at : (slots[prevIdx].at - 86_400_000L);
            int progress = 50;
            if (nextAt > prevAt) {
                progress = (int) Math.max(5, Math.min(95, Math.round(((double) (now - prevAt) / (nextAt - prevAt)) * 100.0)));
            }
            views.setTextViewText(R.id.sakina_pbar_label, "صلاة " + slots[nextIdx].name + " بعد :");
            views.setTextViewText(R.id.sakina_pbar_remaining, SakinaWidgetData.formatRemainingArabic(nextAt - now));
            views.setProgressBar(R.id.sakina_pbar_progress, 100, progress, false);
            views.setTextViewText(R.id.sakina_pbar_t1, slots[prevIdx].time);
            views.setTextViewText(R.id.sakina_pbar_n1, slots[prevIdx].name);
            views.setTextViewText(R.id.sakina_pbar_t2, slots[nextIdx].time);
            views.setTextViewText(R.id.sakina_pbar_n2, slots[nextIdx].name);
            views.setTextViewText(R.id.sakina_pbar_t3, slots[afterIdx].time);
            views.setTextViewText(R.id.sakina_pbar_n3, slots[afterIdx].name);
        } else {
            views.setTextViewText(R.id.sakina_pbar_label, "مواقيت الصلاة");
            views.setTextViewText(R.id.sakina_pbar_remaining, "افتح التطبيق");
            views.setProgressBar(R.id.sakina_pbar_progress, 100, 0, false);
        }
        views.setOnClickPendingIntent(R.id.sakina_pbar_root, SakinaWidgetData.openAppIntent(context, 5000 + id));
        manager.updateAppWidget(id, views);
    }
}
