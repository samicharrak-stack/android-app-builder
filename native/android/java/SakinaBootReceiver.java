package app.sakina.prayer;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Re-arms the stored adhan and dhikr alarms after a reboot or app update. */
public class SakinaBootReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        String a = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)
            || "android.intent.action.LOCKED_BOOT_COMPLETED".equals(a)) {
            SakinaAlarms.scheduleStored(context);
            SakinaWidgetData.refreshAllWidgets(context);
        }
    }
}
