package app.sakina.prayer;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;
import android.widget.RemoteViews;

/** Calligraphic weekday with split Hijri & Gregorian dates. */
public class SakinaCalendarWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) render(context, manager, id);
    }

    @Override public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        render(context, manager, id);
    }

    private static void render(Context context, AppWidgetManager manager, int id) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.sakina_widget_calendar);
        views.setTextViewText(R.id.sakina_cal_weekday, SakinaWidgetData.weekdayAr());
        views.setTextViewText(R.id.sakina_cal_hijri_month, SakinaWidgetData.hijriMonthName());
        views.setTextViewText(R.id.sakina_cal_hijri_day, SakinaWidgetData.hijriDay());
        views.setTextViewText(R.id.sakina_cal_greg_month, SakinaWidgetData.gregMonthName());
        views.setTextViewText(R.id.sakina_cal_greg_day, SakinaWidgetData.gregDay());
        views.setOnClickPendingIntent(R.id.sakina_calendar_root, SakinaWidgetData.openAppIntent(context, 4000 + id));
        manager.updateAppWidget(id, views);
    }
}
