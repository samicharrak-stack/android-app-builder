package app.sakina.prayer;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;
import android.widget.RemoteViews;

/** Circular Hijri date widget with next prayer countdown pill. */
public class SakinaHijriWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) render(context, manager, id);
    }

    @Override public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        render(context, manager, id);
    }

    private static void render(Context context, AppWidgetManager manager, int id) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.sakina_widget_hijri);
        views.setTextViewText(R.id.sakina_hijri_weekday, SakinaWidgetData.weekdayAr());
        views.setTextViewText(R.id.sakina_hijri_day, SakinaWidgetData.hijriDay());
        views.setTextViewText(R.id.sakina_hijri_month, SakinaWidgetData.hijriMonthName());
        views.setTextViewText(R.id.sakina_hijri_countdown, SakinaWidgetData.nextPrayerSummary(context));
        views.setOnClickPendingIntent(R.id.sakina_hijri_root, SakinaWidgetData.openAppIntent(context, 1000 + id));
        manager.updateAppWidget(id, views);
    }
}
