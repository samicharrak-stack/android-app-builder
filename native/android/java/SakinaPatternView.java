package app.sakina.prayer;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import android.view.View;

/** Themed gradient + faint star lattice + scattered stars, drawn on canvas so it looks the same on every Android version. */
public class SakinaPatternView extends View {
    /** Same six backgrounds as the in-app screens (src/lib/overlay-bg.ts). {top, middle, bottom, glow} */
    static final String[] NAMES = {"ليل الحرم", "الفجر", "صحراء", "سماء مرصعة", "زمرّد", "ورد"};
    static final int[][] THEMES = {
        {0xFF051A1B, 0xFF0B3A3A, 0xFF155E57, 0x552F7D71},
        {0xFF1C2450, 0xFF5A3F78, 0xFFC9786A, 0x66F2B27A},
        {0xFF3B2414, 0xFF6B3F1F, 0xFFA8672F, 0x55F6D79A},
        {0xFF050A24, 0xFF12204D, 0xFF2A2F6B, 0x335A6BD8},
        {0xFF04332A, 0xFF0B5A46, 0xFF107A5C, 0x553FB08C},
        {0xFF2B0F26, 0xFF6E2B4E, 0xFF3A1530, 0x55D98AA0},
    };
    private final Paint bg = new Paint(), glow = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint line = new Paint(Paint.ANTI_ALIAS_FLAG), dot = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path star = new Path();
    private int theme;

    public SakinaPatternView(Context c, int theme) {
        super(c);
        this.theme = Math.max(0, Math.min(THEMES.length - 1, theme));
        line.setStyle(Paint.Style.STROKE);
        line.setColor(0x1CE7C67A);
        line.setStrokeWidth(getResources().getDisplayMetrics().density);
        dot.setColor(0x99FFFFFF);
    }

    void setTheme(int t) { theme = Math.floorMod(t, THEMES.length); shaders(getWidth(), getHeight()); invalidate(); }

    private void shaders(int w, int h) {
        if (w == 0 || h == 0) return;
        int[] t = THEMES[theme];
        bg.setShader(new LinearGradient(0, 0, w * 0.4f, h, new int[]{t[0], t[1], t[2]}, null, Shader.TileMode.CLAMP));
        glow.setShader(new RadialGradient(w * 0.5f, h * 0.28f, Math.max(w, h) * 0.6f, t[3], t[3] & 0x00FFFFFF, Shader.TileMode.CLAMP));
    }

    @Override protected void onSizeChanged(int w, int h, int ow, int oh) { shaders(w, h); }

    @Override protected void onDraw(Canvas canvas) {
        int w = getWidth(), h = getHeight();
        canvas.drawRect(0, 0, w, h, bg);
        canvas.drawRect(0, 0, w, h, glow);
        // Soft mihrab framing, matching the offline in-app adhan screen.
        Paint arch = new Paint(Paint.ANTI_ALIAS_FLAG);
        arch.setStyle(Paint.Style.STROKE);
        arch.setStrokeWidth(getResources().getDisplayMetrics().density);
        arch.setColor(0x40E7C67A);
        Path mihrab = new Path();
        mihrab.moveTo(w * 0.12f, h);
        mihrab.lineTo(w * 0.12f, h * 0.4f);
        mihrab.cubicTo(w * 0.12f, h * 0.22f, w * 0.35f, h * 0.17f, w * 0.5f, h * 0.12f);
        mihrab.cubicTo(w * 0.65f, h * 0.17f, w * 0.88f, h * 0.22f, w * 0.88f, h * 0.4f);
        mihrab.lineTo(w * 0.88f, h);
        canvas.drawPath(mihrab, arch);
        float d = getResources().getDisplayMetrics().density, cell = d * 64f, r = cell * 0.34f;
        for (float y = 0; y < h + cell; y += cell) {
            boolean odd = ((int) (y / cell)) % 2 == 1;
            for (float x = odd ? cell / 2 : 0; x < w + cell; x += cell) drawStar(canvas, x, y, r);
        }
        java.util.Random rnd = new java.util.Random(7 + theme);
        for (int i = 0; i < 40; i++) canvas.drawCircle(rnd.nextFloat() * w, rnd.nextFloat() * h * 0.6f, d * (0.6f + rnd.nextFloat()), dot);
    }

    private void drawStar(Canvas canvas, float cx, float cy, float r) {
        star.reset();
        for (int i = 0; i < 16; i++) {
            double a = Math.PI / 8 * i - Math.PI / 2;
            float rr = i % 2 == 0 ? r : r * 0.62f;
            float px = cx + (float) (Math.cos(a) * rr), py = cy + (float) (Math.sin(a) * rr);
            if (i == 0) star.moveTo(px, py); else star.lineTo(px, py);
        }
        star.close();
        canvas.drawPath(star, line);
    }
}
