package app.sakina.prayer;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.view.View;

/** Mihrab arch with crescent and star, drawn on canvas (no emoji/font glyphs that old phones show as boxes). */
public class SakinaEmblemView extends View {
    private final Paint stroke = new Paint(Paint.ANTI_ALIAS_FLAG), fill = new Paint(Paint.ANTI_ALIAS_FLAG), soft = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path p = new Path();

    public SakinaEmblemView(Context c) {
        super(c);
        float d = c.getResources().getDisplayMetrics().density;
        stroke.setStyle(Paint.Style.STROKE); stroke.setStrokeWidth(1.5f * d); stroke.setColor(0x99E7C67A);
        fill.setColor(0xFFE7C67A);
        soft.setColor(0x14FFFFFF);
    }

    @Override protected void onDraw(Canvas c) {
        float w = getWidth(), h = getHeight(), s = Math.min(w, h * 0.8f) / 2f, cx = w / 2f;
        float top = (h - s * 2.4f) / 2f;
        arch(cx, top, s, s * 2.4f); c.drawPath(p, soft); c.drawPath(p, stroke);
        arch(cx, top + s * 0.18f, s * 0.82f, s * 2.4f - s * 0.18f);
        stroke.setAlpha(60); c.drawPath(p, stroke); stroke.setAlpha(153);
        float my = top + s * 1.35f, mr = s * 0.42f;
        p.reset();
        p.addCircle(cx, my, mr, Path.Direction.CW);
        Path cut = new Path(); cut.addCircle(cx + mr * 0.42f, my - mr * 0.22f, mr * 0.84f, Path.Direction.CW);
        p.op(cut, Path.Op.DIFFERENCE);
        c.drawPath(p, fill);
        float sx = cx + mr * 0.55f, sy = my - mr * 0.15f, sr = mr * 0.3f;
        p.reset();
        for (int i = 0; i < 10; i++) {
            double a = Math.PI / 5 * i - Math.PI / 2; float rr = i % 2 == 0 ? sr : sr * 0.42f;
            float x = sx + (float) (Math.cos(a) * rr), y = sy + (float) (Math.sin(a) * rr);
            if (i == 0) p.moveTo(x, y); else p.lineTo(x, y);
        }
        p.close(); c.drawPath(p, fill);
    }

    private void arch(float cx, float top, float half, float height) {
        p.reset();
        float r = half * 0.35f;
        p.moveTo(cx - half, top + height);
        p.lineTo(cx - half, top + half);
        p.arcTo(new RectF(cx - half, top, cx + half, top + half * 2), 180, 180);
        p.lineTo(cx + half, top + height - r);
        p.quadTo(cx + half, top + height, cx + half - r, top + height);
        p.lineTo(cx - half + r, top + height);
        p.quadTo(cx - half, top + height, cx - half, top + height - r);
        p.close();
    }
}
