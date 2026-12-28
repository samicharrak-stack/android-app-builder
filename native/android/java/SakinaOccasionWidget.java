package app.sakina.prayer;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;
import android.widget.RemoteViews;
import java.util.Calendar;

/** Daily Sunnah occasion widget (Jumu'ah, fasting days, White Days) with next prayer countdown. */
public class SakinaOccasionWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) render(context, manager, id);
    }

    @Override public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        render(context, manager, id);
    }

    private static void render(Context context, AppWidgetManager manager, int id) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.sakina_widget_occasion);
        int dow = Calendar.getInstance().get(Calendar.DAY_OF_WEEK);
        int hDay = SakinaWidgetData.hijriDayInt();

        String title;
        String sub;
        if (dow == Calendar.FRIDAY) {
            title = "جمعة مباركة";
            sub = "اقرأ سورة الكهف وأكثر من الصلاة على النبي ﷺ";
        } else if (hDay == 13 || hDay == 14 || hDay == 15) {
            title = "الأيام البيض";
            sub = "سنة صيام ١٣ و١٤ و١٥ من الشهر الهجري";
        } else if (dow == Calendar.MONDAY || dow == Calendar.THURSDAY) {
            title = "يوم صيام مستحب";
            sub = "تُعرض الأعمال على الله يومي الاثنين والخميس";
        } else {
            title = "اذكر الله";
            sub = "ألا بذكر الله تطمئن القلوب";
        }

        views.setTextViewText(R.id.sakina_occ_title, title);
        views.setTextViewText(R.id.sakina_occ_sub, sub);

        SakinaWidgetData.PrayerSlot[] slots = SakinaWidgetData.loadPrayers(context);
        if (slots.length > 0) {
            long now = System.currentTimeMillis();
            int idx = SakinaWidgetData.nextPrayerIndex(slots, now);
            long target = SakinaWidgetData.nextPrayerAt(context, slots, idx, now);
            views.setTextViewText(R.id.sakina_occ_prayer, "صلاة " + slots[idx].name + " بعد :");
            views.setTextViewText(R.id.sakina_occ_countdown, SakinaWidgetData.formatRemainingArabic(target - now));
        } else {
            views.setTextViewText(R.id.sakina_occ_prayer, "مواقيت الصلاة");
            views.setTextViewText(R.id.sakina_occ_countdown, "افتح التطبيق");
        }
        views.setOnClickPendingIntent(R.id.sakina_occ_root, SakinaWidgetData.openAppIntent(context, 8000 + id));
        manager.updateAppWidget(id, views);
    }
}
