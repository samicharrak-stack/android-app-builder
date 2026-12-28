package app.sakina.prayer;

import android.content.Context;

/** Only our fixed audio catalogue can be selected by the WebView or alert activity. */
final class SakinaAdhanVoices {
    static final String[] IDS = {"zahrani", "alafasy-calm", "alafasy-dubai", "ozcan"};
    static final String[] NAMES = {"منصور الزهراني", "مشاري العفاسي · خاشع", "مشاري العفاسي · دبي", "مصطفى أوزجان"};
    static final String[] RAW_NAMES = {"adhan_zahrani", "adhan_alafasy_calm", "adhan_alafasy_dubai", "adhan_ozcan"};
    static int index(Context context) {
        String saved = SakinaAlarms.prefs(context).getString("adhanVoice", "zahrani");
        for (int i = 0; i < IDS.length; i++) if (IDS[i].equals(saved)) return i;
        return 0;
    }
    static void save(Context context, String id) {
        for (String allowed : IDS) if (allowed.equals(id)) {
            SakinaAlarms.prefs(context).edit().putString("adhanVoice", id).apply();
            return;
        }
    }
}