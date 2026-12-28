import { browserStorage } from "@/lib/browser-storage";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { readCalcMethod, readSavedCoords } from "./islam";
import {
  defaultReminders,
  makeReminderPlan,
  prayerNames,
  type ReminderPrefs,
} from "./reminder-plan";
import { SakinaAlarm, hasSakinaAlarm } from "./sakina-alarm";
import { ADHAN_VOICES, DEFAULT_ADHAN_VOICE } from "./adhan-sounds";

export const REMINDER_KEY = "sakina-reminders";
export const ADHAN_CHANNEL = "sakina-adhan-v3";
export const ADHAN_SILENT_CHANNEL = "sakina-prayer-v2";
export const DHIKR_CHANNEL = "sakina-dhikr-v3";
/** iOS UNUserNotificationCenter keeps at most 64 pending local notifications per app. */
export const IOS_MAX_SCHEDULED = 64;

export type ReminderSyncResult = { count: number; exact: boolean; fullScreen?: boolean };

export function readReminders(): ReminderPrefs {
  if (typeof window === "undefined") return defaultReminders;
  try {
    const raw = browserStorage.getItem(REMINDER_KEY);
    if (!raw) return { ...defaultReminders, method: readCalcMethod() };
    const value = JSON.parse(raw) as ReminderPrefs;
    if (
      typeof value.enabled !== "boolean" ||
      !Array.isArray(value.prayers) ||
      !Array.isArray(value.adhkar)
    ) {
      return { ...defaultReminders, method: readCalcMethod() };
    }
    return {
      ...defaultReminders,
      ...value,
      adhanVoice: ADHAN_VOICES.find((v) => v.id === value.adhanVoice)?.id ?? DEFAULT_ADHAN_VOICE,
      location: readSavedCoords() ?? value.location,
      method: readCalcMethod(),
    };
  } catch {
    return defaultReminders;
  }
}

export const isNative = () => Capacitor.isNativePlatform();
export const isIOS = () => (Capacitor.getPlatform?.() ?? "web") === "ios";
let scheduling = Promise.resolve<ReminderSyncResult>({ count: 0, exact: true });

export function syncReminders(prefs: ReminderPrefs): Promise<ReminderSyncResult> {
  scheduling = scheduling
    .catch(() => ({ count: 0, exact: true }))
    .then(async () => {
      if (!isNative()) return { count: 0, exact: true };
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length) {
        await LocalNotifications.cancel({ notifications: pending.notifications });
      }
      const nativeAlarm = hasSakinaAlarm();
      if (nativeAlarm) await SakinaAlarm.cancelAll().catch(() => {});
      if (!prefs.enabled || (await LocalNotifications.checkPermissions()).display !== "granted") {
        return { count: 0, exact: true };
      }
      const ios = isIOS();
      if (!ios) {
        // Android channels keep their original sound. A new id repairs silent channels
        // created by older installs before adhan.mp3 was copied into res/raw.
        await LocalNotifications.deleteChannel({ id: "sakina-adhan-v2" }).catch(() => {});
        await LocalNotifications.createChannel({
          id: ADHAN_CHANNEL,
          name: "الأذان",
          description: "أذان كامل عند دخول وقت الصلاة",
          importance: 5,
          visibility: 1,
          sound: "adhan.mp3",
          vibration: true,
        });
        await LocalNotifications.createChannel({
          id: ADHAN_SILENT_CHANNEL,
          name: "تنبيه الصلاة",
          importance: 4,
          visibility: 1,
        });
        await LocalNotifications.createChannel({
          id: DHIKR_CHANNEL,
          name: "الأذكار",
          description: "أذكار تظهر على الشاشة",
          importance: 5,
          vibration: true,
          visibility: 1,
        });
      }
      const plan = makeReminderPlan(
        { ...prefs, method: prefs.method ?? readCalcMethod() },
        new Date(),
      );
      const adhan = prefs.adhanSound !== false;
      if (nativeAlarm) {
        // Native alarms open a full-screen adhan / dhikr screen, even with the app closed.
        return SakinaAlarm.schedule({
          adhanSound: adhan,
          adhanVoice:
            ADHAN_VOICES.find((v) => v.id === prefs.adhanVoice)?.id ?? DEFAULT_ADHAN_VOICE,
          items: plan.map((item) => ({
            id: item.id,
            at: item.at.getTime(),
            kind: item.kind,
            title: item.title,
            body: item.body,
            prayer: item.prayer ?? "",
            heading: item.prayer ? `صلاة ${prayerNames[item.prayer]}` : item.title,
          })),
        });
      }
      const items = ios ? plan.slice(0, IOS_MAX_SCHEDULED) : plan;
      const adhanSoundFile = ios ? "adhan.caf" : "adhan.mp3";
      let exact = true;
      if (items.length) {
        // Avoid opening Android settings on every app resume; the reminders page
        // explains the fallback and offers an explicit permission button.
        const exactAllowed = ios
          ? true
          : (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === "granted";
        const result = await LocalNotifications.schedule({
          notifications: items.map((item) => ({
            id: item.id,
            title: item.title,
            body: item.body,
            largeBody: item.body,
            channelId:
              item.kind === "prayer"
                ? adhan
                  ? ADHAN_CHANNEL
                  : ADHAN_SILENT_CHANNEL
                : DHIKR_CHANNEL,
            ...(item.kind === "prayer" && adhan ? { sound: adhanSoundFile } : {}),
            extra: { kind: item.kind, prayer: item.prayer ?? null },
            schedule: { at: item.at, allowWhileIdle: true },
            isExactNotification: exactAllowed,
          })),
        });
        exact = exactAllowed && !result.warning;
      }
      return { count: items.length, exact };
    });
  return scheduling;
}

export function persistReminders(prefs: ReminderPrefs) {
  const merged = { ...prefs, method: prefs.method ?? readCalcMethod() };
  // Persist first: opening Android's exact-alarm settings can restart the app.
  try {
    browserStorage.setItem(REMINDER_KEY, JSON.stringify(merged));
  } catch {
    /* ignore */
  }
  return merged;
}

export async function saveReminders(prefs: ReminderPrefs) {
  return syncReminders(persistReminders(prefs));
}
