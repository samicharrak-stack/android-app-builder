package app.sakina.prayer;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.KeyguardManager;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ScrollView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.ImageView;
import java.text.DateFormat;
import java.util.Date;
import java.util.Locale;

/** Native full-screen adhan / dhikr screen shown over the lock screen, even when the app is closed. */
public class SakinaAlertActivity extends Activity {
    private static final int GOLD = 0xFFE7C67A, TEXT = 0xFFF2FAF7, MUTED = 0xB3F2FAF7;
    private MediaPlayer player;
    private TextView playButton;
    private int audioAttempt = 0;
    private final Handler handler = new Handler(Looper.getMainLooper());

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
            KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
            if (km != null) km.requestDismissKeyguard(this, null);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON | WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setStatusBarColor(0xFF051A1B);
        getWindow().setNavigationBarColor(0xFF125350);
        render(getIntent());
        goImmersive();
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        stopAdhan();
        render(intent);
        goImmersive();
    }

    /** True full screen: draw under the notch and hide status/navigation bars (swipe to reveal). */
    private void goImmersive() {
        try {
            if (Build.VERSION.SDK_INT >= 28) {
                WindowManager.LayoutParams lp = getWindow().getAttributes();
                lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
                getWindow().setAttributes(lp);
            }
            androidx.core.view.WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
            androidx.core.view.WindowInsetsControllerCompat c =
                androidx.core.view.WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
            c.setSystemBarsBehavior(androidx.core.view.WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            c.hide(androidx.core.view.WindowInsetsCompat.Type.systemBars());
        } catch (Throwable ignored) { }
    }

    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) goImmersive();
    }

    private float dp(float v) { return v * getResources().getDisplayMetrics().density; }

    /** Shrinks type and spacing on short screens so nothing is clipped. */
    private float scale = 1f;

    private Typeface font(boolean serif, boolean bold) {
        String name = serif ? "amiri_bold" : (bold ? "plex_arabic_semibold" : "plex_arabic_regular");
        try {
            int id = getResources().getIdentifier(name, "font", getPackageName());
            if (id != 0) { Typeface f = androidx.core.content.res.ResourcesCompat.getFont(this, id); if (f != null) return f; }
        } catch (Throwable ignored) { }
        return Typeface.create(serif ? Typeface.SERIF : Typeface.SANS_SERIF, bold ? Typeface.BOLD : Typeface.NORMAL);
    }

    private TextView text(String s, float sp, int color, boolean bold, boolean serif) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sp * scale);
        t.setTextColor(color);
        t.setGravity(Gravity.CENTER);
        t.setTypeface(font(serif, bold));
        t.setLineSpacing(0, 1.2f);
        return t;
    }

    private TextView button(String s, boolean primary) {
        TextView b = text(s, 16, primary ? 0xFF2A1F05 : TEXT, true, false);
        GradientDrawable d = new GradientDrawable();
        d.setCornerRadius(dp(999));
        if (primary) d.setColor(GOLD); else { d.setColor(0x14FFFFFF); d.setStroke((int) dp(1), 0x40F2FAF7); }
        b.setBackground(d);
        b.setPadding(0, (int) dp(14 * scale), 0, (int) dp(14 * scale));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.topMargin = (int) dp(10);
        b.setLayoutParams(lp);
        return b;
    }

    private void render(Intent intent) {
        String kind = intent.getStringExtra("kind");
        boolean adhan = "prayer".equals(kind);
        String title = intent.getStringExtra("title");
        String body = intent.getStringExtra("body");

        float hDp = getResources().getDisplayMetrics().heightPixels / getResources().getDisplayMetrics().density;
        scale = Math.max(0.78f, Math.min(1f, hDp / 760f));
        FrameLayout root = new FrameLayout(this);
        final int themeIdx = Math.floorMod(SakinaAlarms.prefs(this).getInt("overlayBg", 0), SakinaPatternView.NAMES.length);
        final SakinaPatternView pattern = new SakinaPatternView(this, themeIdx);
        ImageView photograph = new ImageView(this);
        photograph.setImageResource(R.drawable.sakina_alert_scene);
        photograph.setScaleType(ImageView.ScaleType.CENTER_CROP);
        root.addView(photograph, new FrameLayout.LayoutParams(-1, -1));
        View veil = new View(this);
        veil.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[]{0xD9051A1B, 0xAB051A1B, 0xF0051A1B}));
        root.addView(veil, new FrameLayout.LayoutParams(-1, -1));
        pattern.setAlpha(0.15f);
        root.addView(pattern);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setGravity(Gravity.CENTER);
        col.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        int pad = (int) dp(24 * scale);
        col.setPadding(pad, pad, pad, pad);
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setVerticalScrollBarEnabled(false);
        scroll.addView(col, new FrameLayout.LayoutParams(-1, -1));
        root.addView(scroll, new FrameLayout.LayoutParams(-1, -1));

        TextView themeBtn = text(SakinaPatternView.NAMES[themeIdx % SakinaPatternView.NAMES.length], 12, TEXT, false, false);
        GradientDrawable tb = new GradientDrawable(); tb.setCornerRadius(dp(999)); tb.setColor(0x1FFFFFFF);
        themeBtn.setBackground(tb);
        themeBtn.setPadding((int) dp(14), (int) dp(8), (int) dp(14), (int) dp(8));
        themeBtn.setOnClickListener(v -> {
            int n = (SakinaAlarms.prefs(this).getInt("overlayBg", 0) + 1) % SakinaPatternView.NAMES.length;
            SakinaAlarms.prefs(this).edit().putInt("overlayBg", n).apply();
            pattern.setTheme(n);
            themeBtn.setText(SakinaPatternView.NAMES[n]);
        });
        LinearLayout.LayoutParams tl = new LinearLayout.LayoutParams(-2, -2);
        tl.gravity = Gravity.CENTER_HORIZONTAL; tl.bottomMargin = (int) dp(18 * scale);
        col.addView(themeBtn, tl);

        SakinaEmblemView emblem = new SakinaEmblemView(this);
        LinearLayout.LayoutParams el = new LinearLayout.LayoutParams((int) dp(110 * scale), (int) dp(132 * scale));
        el.gravity = Gravity.CENTER_HORIZONTAL; el.bottomMargin = (int) dp(22 * scale);
        col.addView(emblem, el);

        String time = DateFormat.getTimeInstance(DateFormat.SHORT, new Locale("ar")).format(new Date());
        if (adhan) {
            TextView eyebrow = text("حان الآن موعد", 13, GOLD, true, false);
            eyebrow.setLetterSpacing(0.15f);
            col.addView(eyebrow);
            String heading = intent.getStringExtra("heading");
            col.addView(text(heading != null && !heading.isEmpty() ? heading : "الأذان", 46, TEXT, true, true));
            TextView clock = text(time, 34, TEXT, false, false);
            clock.setPadding(0, (int) dp(4), 0, 0);
            col.addView(clock);
            TextView ornament = text("—  ✦  —", 12, 0x99E7C67A, false, false);
            ornament.setPadding(0, (int) dp(18), 0, (int) dp(18));
            col.addView(ornament);
            col.addView(text("اللهُ أكبرُ اللهُ أكبر", 26, TEXT, false, true));
            col.addView(text("حيّ على الصلاة · حيّ على الفلاح", 14, MUTED, false, false));
        } else {
            col.addView(text(title != null && !title.isEmpty() ? title : "ذكر", 16, GOLD, true, false));
            TextView dhikr = text(body != null ? body : "", 28, TEXT, false, true);
            dhikr.setPadding(0, (int) dp(18), 0, (int) dp(8));
            col.addView(dhikr);
            col.addView(text("﴿أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ﴾", 14, MUTED, false, true));
        }

        LinearLayout actions = new LinearLayout(this);
        actions.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams al = new LinearLayout.LayoutParams(-1, -2);
        al.topMargin = (int) dp(30 * scale);
        col.addView(actions, al);

        boolean sound = intent.hasExtra("sound")
            ? intent.getBooleanExtra("sound", true)
            : SakinaAlarms.prefs(this).getBoolean("adhanSound", true);
        if (adhan) {
            TextView voiceButton = button("المؤذن · " + SakinaAdhanVoices.NAMES[SakinaAdhanVoices.index(this)], false);
            voiceButton.setOnClickListener(v -> new AlertDialog.Builder(this)
                .setTitle("اختيار صوت الأذان")
                .setSingleChoiceItems(SakinaAdhanVoices.NAMES, SakinaAdhanVoices.index(this), (dialog, selected) -> {
                    stopAdhan();
                    SakinaAdhanVoices.save(this, SakinaAdhanVoices.IDS[selected]);
                    voiceButton.setText("المؤذن · " + SakinaAdhanVoices.NAMES[selected]);
                    dialog.dismiss();
                    playAdhan();
                }).setNegativeButton("إغلاق", null).show());
            actions.addView(voiceButton);
            playButton = button(sound ? "إيقاف الأذان" : "تشغيل الأذان", true);
            playButton.setOnClickListener(v -> { if (player != null) stopAdhan(); else playAdhan(); });
            actions.addView(playButton);
        } else {
            TextView done = button("تم", true);
            done.setOnClickListener(v -> finish());
            actions.addView(done);
        }
        TextView open = button(adhan ? "فتح التطبيق" : "فتح الأذكار", false);
        open.setOnClickListener(v -> {
            Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
            if (launch != null) startActivity(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            finish();
        });
        actions.addView(open);
        setContentView(root);

        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(intent.getIntExtra("id", 0));
        handler.removeCallbacksAndMessages(null);
        if (adhan && sound) playAdhan();
        if (!adhan) {
            vibrate();
            handler.postDelayed(this::finish, 60_000);
        }
    }

    private void vibrate() {
        Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
        if (v == null) return;
        if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createWaveform(new long[]{0, 120, 90, 120}, -1));
        else v.vibrate(new long[]{0, 120, 90, 120}, -1);
    }

    private void playAdhan() {
        playAdhan(false);
    }

    private void playAdhan(boolean fallback) {
        stopAdhan();
        final int attempt = ++audioAttempt;
        int voiceIndex = fallback ? 0 : SakinaAdhanVoices.index(this);
        boolean canFallback = !fallback && voiceIndex > 0;
        int res = getResources().getIdentifier(SakinaAdhanVoices.RAW_NAMES[voiceIndex], "raw", getPackageName());
        if (res == 0) {
            if (playButton != null) playButton.setText("تعذّر تحميل الأذان · حاول مجدداً");
            return;
        }
        try {
            player = new MediaPlayer();
            player.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build());
            {
                android.content.res.AssetFileDescriptor fd = getResources().openRawResourceFd(res);
                player.setDataSource(fd.getFileDescriptor(), fd.getStartOffset(), fd.getLength());
                fd.close();
            }
            player.setVolume(1f, 1f);
            player.setOnCompletionListener(mp -> stopAdhan());
            player.setOnErrorListener((mp, what, extra) -> {
                if (attempt != audioAttempt) return true;
                stopAdhan();
                if (canFallback) {
                    if (playButton != null) playButton.setText("تعذّر الصوت المختار · تشغيل أحمد النفيس");
                    playAdhan(true);
                } else if (playButton != null) playButton.setText("تعذّر تشغيل الأذان · حاول مجدداً");
                return true;
            });
            player.setOnPreparedListener(mp -> {
                if (attempt != audioAttempt || player != mp) return;
                mp.start();
                if (playButton != null) playButton.setText(fallback ? "إيقاف أذان أحمد النفيس · تعذّر الصوت المختار" : "إيقاف الأذان");
            });
            if (playButton != null) playButton.setText("جارٍ تحميل الأذان…");
            player.prepareAsync();
        } catch (Exception e) {
            stopAdhan();
            if (canFallback) playAdhan(true);
            else if (playButton != null) playButton.setText("تعذّر تشغيل الأذان · حاول مجدداً");
        }
    }

    private void stopAdhan() {
        audioAttempt++;
        if (player != null) {
            try { player.stop(); } catch (Exception ignored) { }
            player.release();
            player = null;
        }
        if (playButton != null) playButton.setText("تشغيل الأذان");
    }

    /** Volume keys silence the adhan, like an alarm clock. */
    @Override public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (player != null && (keyCode == KeyEvent.KEYCODE_VOLUME_DOWN || keyCode == KeyEvent.KEYCODE_VOLUME_UP)) {
            stopAdhan();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    @Override protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        stopAdhan();
        super.onDestroy();
    }
}
