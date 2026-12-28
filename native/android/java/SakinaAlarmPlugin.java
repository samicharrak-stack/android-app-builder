package app.sakina.prayer;

import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.content.ComponentName;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Bridge for full-screen adhan and dhikr alerts that appear even when the app is closed. */
@CapacitorPlugin(name = "SakinaAlarm")
public class SakinaAlarmPlugin extends Plugin {
    private static SakinaAlarmPlugin instance;

    @Override public void load() { instance = this; }

    static void emit(String kind, String prayer, String title, String body) {
        SakinaAlarmPlugin p = instance;
        if (p == null) return;
        JSObject data = new JSObject();
        data.put("kind", kind);
        data.put("prayer", prayer);
        data.put("title", title);
        data.put("body", body);
        p.notifyListeners("alarm", data);
    }

    static boolean canFullScreen(Context c) {
        if (Build.VERSION.SDK_INT < 34) return true;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        return nm != null && nm.canUseFullScreenIntent();
    }

    @PluginMethod public void schedule(PluginCall call) {
        Context c = getContext();
        JSArray items = call.getArray("items", new JSArray());
        String voice = call.getString("adhanVoice");
        if (voice != null) SakinaAdhanVoices.save(c, voice);
        SakinaAlarms.cancelAll(c);
        SakinaAlarms.store(c, items.toString(), Boolean.TRUE.equals(call.getBoolean("adhanSound", true)));
        JSObject r = new JSObject();
        r.put("count", SakinaAlarms.scheduleStored(c));
        r.put("exact", SakinaAlarms.canExact(c));
        r.put("fullScreen", canFullScreen(c));
        call.resolve(r);
    }

    @PluginMethod public void cancelAll(PluginCall call) {
        SakinaAlarms.cancelAll(getContext());
        call.resolve();
    }

    @PluginMethod public void setAdhanVoice(PluginCall call) {
        String voice = call.getString("id", "zahrani");
        SakinaAdhanVoices.save(getContext(), voice);
        call.resolve();
    }

    @PluginMethod public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("exact", SakinaAlarms.canExact(getContext()));
        r.put("fullScreen", canFullScreen(getContext()));
        r.put("overlay", canOverlay(getContext()));
        call.resolve(r);
    }

    /** Lets the alert screen open directly when the phone is unlocked (many ROMs only show a banner otherwise). */
    static boolean canOverlay(Context c) {
        return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c);
    }

    @PluginMethod public void openOverlaySettings(PluginCall call) {
        Context c = getContext();
        String pkg = c.getPackageName();
        Intent miui = new Intent("miui.intent.action.APP_PERM_EDITOR").putExtra("extra_pkgname", pkg);
        boolean xiaomi = Build.MANUFACTURER != null && Build.MANUFACTURER.toLowerCase().matches(".*(xiaomi|redmi|poco).*");
        launchFirst(c, xiaomi
            ? new Intent[]{ miui, new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + pkg)) }
            : new Intent[]{ new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + pkg)),
                new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg)) });
        call.resolve();
    }

    /** Paints the window, WebView and system bars to match the light/dark theme so no white or black strips show. */
    @PluginMethod public void setSystemTheme(PluginCall call) {
        boolean dark = Boolean.TRUE.equals(call.getBoolean("dark", false));
        SakinaAlarms.prefs(getContext()).edit().putBoolean("darkTheme", dark).apply();
        getActivity().runOnUiThread(() -> {
            MainActivity.paintSystemBars(getActivity(), dark);
            call.resolve();
        });
    }

    @PluginMethod public void openFullScreenSettings(PluginCall call) {
        try {
            Intent i = Build.VERSION.SDK_INT >= 34
                ? new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + getContext().getPackageName()))
                : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        } catch (Exception ignored) { }
        call.resolve();
    }

    /** Opens the exact native full-screen Adhan screen shown when the app is idle or closed. */
    @PluginMethod public void previewAdhan(PluginCall call) {
        Context c = getContext();
        String heading = call.getString("heading", "صلاة الفجر");
        String prayer = call.getString("prayer", "fajr");
        boolean sound = !Boolean.FALSE.equals(call.getBoolean("sound", true));
        Intent screen = new Intent(c, SakinaAlertActivity.class)
            .putExtra("id", 990001)
            .putExtra("kind", "prayer")
            .putExtra("prayer", prayer)
            .putExtra("heading", heading)
            .putExtra("title", heading)
            .putExtra("body", "معاينة شاشة الأذان")
            .putExtra("sound", sound)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        try {
            c.startActivity(screen);
            call.resolve();
        } catch (Exception e) {
            call.reject("Unable to launch preview screen", e);
        }
    }

    /** Stores the latest prayer schedule and khatma progress for all offline Android home screen widgets. */
    @PluginMethod public void updateWidgets(PluginCall call) {
        Context c = getContext();
        SakinaWidgetData.saveFromCall(c, call);
        SakinaWidgetData.refreshAllWidgets(c);
        call.resolve();
    }

    static boolean ignoresBattery(Context c) {
        PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        return pm == null || pm.isIgnoringBatteryOptimizations(c.getPackageName());
    }

    @PluginMethod public void batteryStatus(PluginCall call) {
        JSObject r = new JSObject();
        r.put("unrestricted", ignoresBattery(getContext()));
        r.put("manufacturer", Build.MANUFACTURER == null ? "" : Build.MANUFACTURER.toLowerCase());
        r.put("hasAutostart", autostartIntent(getContext()) != null);
        call.resolve(r);
    }

    @PluginMethod public void openBatterySettings(PluginCall call) {
        Context c = getContext();
        String pkg = c.getPackageName();
        launchFirst(c, new Intent[]{
            new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + pkg)),
            new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS),
            new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg)),
        });
        call.resolve();
    }

    /** Chinese ROMs block background start unless the app is allowed in their own "autostart" screen. */
    @PluginMethod public void openAutostartSettings(PluginCall call) {
        Context c = getContext();
        launchFirst(c, new Intent[]{
            autostartIntent(c),
            new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + c.getPackageName())),
        });
        call.resolve();
    }

    private static final String[][] AUTOSTART = {
        {"com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"},
        {"com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"},
        {"com.huawei.systemmanager", "com.huawei.systemmanager.optimize.process.ProtectActivity"},
        {"com.hihonor.systemmanager", "com.hihonor.systemmanager.startupmgr.ui.StartupNormalAppListActivity"},
        {"com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"},
        {"com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity"},
        {"com.oplus.safecenter", "com.oplus.safecenter.permission.startup.StartupAppListActivity"},
        {"com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity"},
        {"com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"},
        {"com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager"},
        {"com.letv.android.letvsafe", "com.letv.android.letvsafe.AutobootManageActivity"},
        {"com.asus.mobilemanager", "com.asus.mobilemanager.autostart.AutoStartActivity"},
        {"com.meizu.safe", "com.meizu.safe.permission.SmartBGActivity"},
        {"com.transsion.phonemanager", "com.itel.autobootmanager.activity.AutoBootMgrActivity"},
    };

    private static Intent autostartIntent(Context c) {
        for (String[] a : AUTOSTART) {
            Intent i = new Intent().setComponent(new ComponentName(a[0], a[1]));
            try {
                if (i.resolveActivity(c.getPackageManager()) != null) return i;
            } catch (Exception ignored) { }
        }
        return null;
    }

    private static void launchFirst(Context c, Intent[] tries) {
        for (Intent i : tries) {
            if (i == null) continue;
            try {
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                c.startActivity(i);
                return;
            } catch (Exception ignored) { }
        }
    }
}
