package app.sakina.prayer;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;
import android.widget.RemoteViews;

/** Offline Khatma reading progress widget synced from the Sakina app. */
public class SakinaKhatmaWidget extends AppWidgetProvider {
    private static final int TOTAL_PAGES = 604;

    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) render(context, manager, id);
    }

    @Override public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        render(context, manager, id);
    }

    private static void render(Context context, AppWidgetManager manager, int id) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.sakina_widget_khatma);
        int page = Math.max(1, Math.min(TOTAL_PAGES, SakinaWidgetData.khatmaPage(context)));
        int remaining = Math.max(0, TOTAL_PAGES - page);
        int pct = Math.min(100, Math.max(1, Math.round(((float) page / TOTAL_PAGES) * 100f)));

        views.setTextViewText(R.id.sakina_khatma_meta, "صفحة " + page + " من " + TOTAL_PAGES);
        views.setTextViewText(R.id.sakina_khatma_remaining, String.valueOf(remaining));
        views.setProgressBar(R.id.sakina_khatma_progress, 100, pct, false);
        views.setOnClickPendingIntent(R.id.sakina_khatma_root, SakinaWidgetData.openAppIntent(context, 9000 + id));
        manager.updateAppWidget(id, views);
    }
}
