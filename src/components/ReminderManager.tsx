import { browserStorage } from "@/lib/browser-storage";
import { useEffect } from "react";
import { LocalNotifications } from "@capacitor/local-notifications";
import {
  computeTimings,
  getInitialCoords,
  prayerDate,
  prayerTimesForDate,
  readCalcMethod,
  readPrayerOffset,
} from "@/lib/islam";
import { onKhatmaUpdated, readKhatma } from "@/lib/khatma";
import { isNative, readReminders, syncReminders } from "@/lib/reminders";
import { showAdhan, showDhikr } from "@/lib/adhan-bus";
import type { PrayerKey } from "@/lib/reminder-plan";
import { SakinaAlarm, hasSakinaAlarm } from "@/lib/sakina-alarm";

function syncAndroidWidgets() {
  if (!hasSakinaAlarm()) return;
  try {
    const coords = getInitialCoords();
    const method = readCalcMethod();
    const timings = computeTimings(coords, new Date(), method);
    const khatma = readKhatma();
    void SakinaAlarm.updateWidgets({
      city: coords.city,
      lat: coords.lat,
      lng: coords.lng,
      method,
      offsetMin: readPrayerOffset(),
      khatmaActive: khatma.active,
      khatmaPage: khatma.currentPage,
      khatmaTargetDays: khatma.targetDays,
      prayers: timings.times.map((t) => ({ key: t.key, name: t.name, time: t.time, at: t.at })),
      tomorrowFajr: timings.tomorrowFajr,
    }).catch(() => {});
  } catch {
    /* ignore */
  }
}

function freshTap(id: number) {
  try {
    const key = "sakina-handled-tap";
    const stamp = `${id}-${new Date().toDateString()}`;
    if (browserStorage.getItem(key) === stamp) return false;
    browserStorage.setItem(key, stamp);
  } catch {
    /* ignore */
  }
  return true;
}

export function ReminderManager() {
  useEffect(() => {
    if (!isNative()) return;
    const refresh = () => {
      if (document.visibilityState === "visible") {
        void syncReminders(readReminders()).catch(console.error);
        syncAndroidWidgets();
      }
    };
    refresh();
    const offKhatma = onKhatmaUpdated(syncAndroidWidgets);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("sakina:prayer-settings", refresh);
    const safe = <T,>(p: Promise<T>) => {
      p.catch((e) => console.warn("Notifications unavailable", e));
      return p;
    };
    const handles = [
      ...(hasSakinaAlarm()
        ? [
            safe(
              SakinaAlarm.addListener("alarm", (e) => {
                // Native Android owns alarm audio. Never autoplay a second WebView copy.
                if (document.visibilityState !== "visible") return;
                if (e.kind === "prayer") showAdhan(e.prayer as PrayerKey, true, false);
                else showDhikr(e.title, e.body);
              }),
            ),
          ]
        : []),
      safe(
        LocalNotifications.addListener("localNotificationReceived", (n) => {
          if (n.extra?.kind === "prayer") showAdhan(n.extra.prayer as PrayerKey, false, false);
          else if (n.extra?.kind === "dhikr") showDhikr(n.title, n.body);
        }),
      ),
      safe(
        LocalNotifications.addListener("localNotificationActionPerformed", (a) => {
          if (a.notification.extra?.kind === "prayer" && freshTap(a.notification.id)) {
            showAdhan(
              a.notification.extra.prayer as PrayerKey,
              true,
              readReminders().adhanSound !== false,
            );
          } else if (a.notification.extra?.kind === "dhikr" && freshTap(a.notification.id)) {
            showDhikr(a.notification.title, a.notification.body);
          }
        }),
      ),
    ];
    return () => {
      offKhatma();
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("sakina:prayer-settings", refresh);
      handles.forEach((h) => void h.then((x) => x.remove()).catch(() => {}));
    };
  }, []);

  useEffect(() => {
    const tick = () => {
      try {
        const prefs = readReminders();
        if (!prefs.enabled || !prefs.location) return;
        const now = new Date();
        const times = prayerTimesForDate(
          prefs.location,
          prayerDate(prefs.location, now),
          prefs.method ?? readCalcMethod(),
        );
        for (const key of prefs.prayers) {
          const diff = now.getTime() - times[key].getTime();
          if (diff >= 0 && diff < 60_000)
            showAdhan(key, false, !isNative() && prefs.adhanSound !== false);
        }
      } catch (e) {
        console.warn("Prayer check failed", e);
      }
    };
    const id = window.setInterval(tick, 20_000);
    return () => window.clearInterval(id);
  }, []);
  return null;
}
