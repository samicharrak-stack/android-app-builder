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
import java.util.Calendar;

/** Offline verse-of-the-day widget; tap "آية أخرى" to rotate. */
public class SakinaAyahWidget extends AppWidgetProvider {
    private static final String NEXT = "app.sakina.prayer.AYAH_NEXT";
    private static final String[][] AYAT = {
        {"أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ", "الرعد · 28"},
        {"فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا", "الشرح · 5-6"},
        {"فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ", "البقرة · 152"},
        {"وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ", "الطلاق · 3"},
        {"لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا", "البقرة · 286"},
        {"وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ", "البقرة · 186"},
        {"إِنَّ اللَّهَ مَعَ الصَّابِرِينَ", "البقرة · 153"},
        {"وَلَسَوْفَ يُعْطِيكَ رَبُّكَ فَتَرْضَىٰ", "الضحى · 5"},
        {"ادْعُونِي أَسْتَجِبْ لَكُمْ", "غافر · 60"},
        {"وَقُل رَّبِّ زِدْنِي عِلْمًا", "طه · 114"},
        {"لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ", "الزمر · 53"},
        {"رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ", "البقرة · 201"},
        {"وَاصْبِرْ فَإِنَّ اللَّهَ لَا يُضِيعُ أَجْرَ الْمُحْسِنِينَ", "هود · 115"},
        {"حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ", "آل عمران · 173"}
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
        for (int owned : manager.getAppWidgetIds(new ComponentName(context, SakinaAyahWidget.class))) {
            if (id == owned) {
                SharedPreferences prefs = context.getSharedPreferences("sakina-ayah-widget", Context.MODE_PRIVATE);
                String key = "offset-" + id;
                prefs.edit().putInt(key, (prefs.getInt(key, 0) + 1) % AYAT.length).apply();
                render(context, manager, id);
                return;
            }
        }
    }

    @Override public void onDeleted(Context context, int[] ids) {
        SharedPreferences.Editor editor = context.getSharedPreferences("sakina-ayah-widget", Context.MODE_PRIVATE).edit();
        for (int id : ids) editor.remove("offset-" + id);
        editor.apply();
    }

    private static void render(Context context, AppWidgetManager manager, int id) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.sakina_widget_ayah);
        int offset = context.getSharedPreferences("sakina-ayah-widget", Context.MODE_PRIVATE).getInt("offset-" + id, 0);
        Calendar today = Calendar.getInstance();
        long day = (long) today.get(Calendar.YEAR) * 366 + today.get(Calendar.DAY_OF_YEAR);
        String[] ayah = AYAT[(int) Math.floorMod(day + offset, (long) AYAT.length)];
        SakinaWidgetTypography.apply(context, manager, id, views, R.id.sakina_ayah_text, "﴿" + ayah[0] + "﴾");
        views.setTextViewText(R.id.sakina_ayah_ref, ayah[1]);
        Intent next = new Intent(context, SakinaAyahWidget.class).setAction(NEXT)
            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id);
        views.setOnClickPendingIntent(R.id.sakina_ayah_next,
            PendingIntent.getBroadcast(context, 2000 + id, next, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (launch != null) {
            views.setOnClickPendingIntent(R.id.sakina_ayah_root,
                PendingIntent.getActivity(context, 3000 + id, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
        manager.updateAppWidget(id, views);
    }
}
