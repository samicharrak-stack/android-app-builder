package app.sakina.prayer;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Bundle;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextDirectionHeuristics;
import android.text.TextPaint;
import android.widget.RemoteViews;
import androidx.core.content.res.ResourcesCompat;

/** Draw the bundled Arabic font ourselves: some launchers ignore RemoteViews fontFamily. */
final class SakinaWidgetTypography {
    static void apply(Context context, AppWidgetManager manager, int id, RemoteViews views, int imageId, String text) {
        Bundle options = manager.getAppWidgetOptions(id);
        // Clamp to a small bitmap budget, including oversized launcher requests.
        float density = Math.min(context.getResources().getDisplayMetrics().density, 3f);
        int width = Math.max(120, Math.min(600, options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 240) - 32));
        int height = Math.max(48, Math.min(360, options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 170) - 78));
        // Stay below RemoteViews' shared bitmap budget even on tablet launchers.
        density = Math.min(density, (float) Math.sqrt(180000.0 / (width * height)));
        int w = Math.max(1, Math.round(width * density)), h = Math.max(1, Math.round(height * density));
        TextPaint paint = new TextPaint(TextPaint.ANTI_ALIAS_FLAG);
        Typeface font;
        try { font = ResourcesCompat.getFont(context, R.font.amiri_bold); }
        catch (RuntimeException e) { font = Typeface.create(Typeface.SERIF, Typeface.BOLD); }
        paint.setTypeface(font); paint.setColor(context.getColor(R.color.sakina_widget_text));
        StaticLayout layout = null;
        for (int size = 26; size >= 12; size--) {
            paint.setTextSize(size * density);
            layout = StaticLayout.Builder.obtain(text, 0, text.length(), paint, w)
                .setAlignment(Layout.Alignment.ALIGN_CENTER).setTextDirection(TextDirectionHeuristics.RTL)
                .setIncludePad(true).setLineSpacing(2 * density, 1.1f).build();
            if (layout.getHeight() <= h) break;
        }
        Bitmap bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        if (layout != null) {
            // Even the smallest host remains readable: scale only if the full text still does not fit.
            float scale = Math.min(1f, (float) h / layout.getHeight());
            canvas.translate((w - w * scale) / 2f, Math.max(0, (h - layout.getHeight() * scale) / 2f));
            canvas.scale(scale, scale); layout.draw(canvas);
        }
        views.setViewVisibility(imageId, android.view.View.VISIBLE);
        views.setViewVisibility(imageId == R.id.sakina_ayah_text ? R.id.sakina_ayah_preview : R.id.sakina_widget_preview, android.view.View.GONE);
        views.setImageViewBitmap(imageId, bitmap);
        views.setContentDescription(imageId, text);
    }
}
