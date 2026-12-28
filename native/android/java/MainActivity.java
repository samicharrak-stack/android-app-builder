package app.sakina.prayer;

import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final int BRAND = Color.parseColor("#07565B");
    static final int LIGHT_BG = Color.parseColor("#FAF6EF");
    static final int DARK_BG = Color.parseColor("#051213");

    /** Same colours as the page background, with readable status/navigation icons for each theme. */
    static void paintSystemBars(android.app.Activity a, boolean dark) {
        try {
            int bg = dark ? DARK_BG : LIGHT_BG;
            android.view.Window w = a.getWindow();
            w.setBackgroundDrawable(new ColorDrawable(bg));
            w.setStatusBarColor(bg);
            w.setNavigationBarColor(bg);
            if (android.os.Build.VERSION.SDK_INT >= 29) { w.setStatusBarContrastEnforced(false); w.setNavigationBarContrastEnforced(false); }
            androidx.core.view.WindowInsetsControllerCompat c = androidx.core.view.WindowCompat.getInsetsController(w, w.getDecorView());
            c.setAppearanceLightStatusBars(!dark);
            c.setAppearanceLightNavigationBars(!dark);
            if (a instanceof BridgeActivity) {
                BridgeActivity b = (BridgeActivity) a;
                if (b.getBridge() != null && b.getBridge().getWebView() != null) b.getBridge().getWebView().setBackgroundColor(bg);
            }
        } catch (Exception ignored) { }
    }

    private boolean savedDark() { return SakinaAlarms.prefs(this).getBoolean("darkTheme", false); }

    @Override public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SakinaAlarmPlugin.class);
        registerPlugin(SakinaSpeechPlugin.class);
        // Brand colour instead of the white window while the app loads.
        getWindow().setBackgroundDrawable(new ColorDrawable(BRAND));
        super.onCreate(savedInstanceState);
        if (android.os.Build.VERSION.SDK_INT >= 29) getWindow().getDecorView().setForceDarkAllowed(false);
        fixWebView();
        paintSystemBars(this, savedDark());
    }

    @Override public void onResume() {
        super.onResume();
        fixWebView();
        paintSystemBars(this, savedDark());
    }

    /** MIUI and other ROMs scale the page with the system font size and allow pinch zoom; lock both. */
    private void fixWebView() {
        try {
            WebView web = getBridge() != null ? getBridge().getWebView() : null;
            if (web == null) return;
            web.setBackgroundColor(savedDark() ? DARK_BG : LIGHT_BG);
            WebSettings s = web.getSettings();
            s.setTextZoom(100);
            s.setSupportZoom(false);
            s.setBuiltInZoomControls(false);
            s.setDisplayZoomControls(false);
            s.setLoadWithOverviewMode(false);
            s.setUseWideViewPort(true);
            // Samsung/MIUI "force dark" repaints the page and washes out our colours.
            if (android.os.Build.VERSION.SDK_INT >= 33) s.setAlgorithmicDarkeningAllowed(false);
            else if (android.os.Build.VERSION.SDK_INT >= 29) s.setForceDark(WebSettings.FORCE_DARK_OFF);
            if (android.os.Build.VERSION.SDK_INT >= 29) web.setForceDarkAllowed(false);
            web.setLayerType(android.view.View.LAYER_TYPE_HARDWARE, null);
        } catch (Exception ignored) { }
    }
}
