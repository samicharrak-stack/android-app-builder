import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";

export type AlarmItem = {
  id: number;
  at: number;
  kind: "prayer" | "dhikr";
  title: string;
  body: string;
  prayer: string;
  heading: string;
};
export type AlarmEvent = { kind: string; prayer: string; title: string; body: string };

/** Native Android plugin (native/android/java/SakinaAlarmPlugin.java): full-screen adhan/dhikr screens that show even when the app is closed. */
interface SakinaAlarmPlugin {
  schedule(o: {
    items: AlarmItem[];
    adhanSound: boolean;
    adhanVoice?: string;
  }): Promise<{ count: number; exact: boolean; fullScreen: boolean }>;
  setAdhanVoice(o: { id: string }): Promise<void>;
  cancelAll(): Promise<void>;
  status(): Promise<{ exact: boolean; fullScreen: boolean; overlay?: boolean }>;
  openOverlaySettings(): Promise<void>;
  setSystemTheme(o: { dark: boolean }): Promise<void>;
  openFullScreenSettings(): Promise<void>;
  batteryStatus(): Promise<{ unrestricted: boolean; manufacturer: string; hasAutostart: boolean }>;
  openBatterySettings(): Promise<void>;
  openAutostartSettings(): Promise<void>;
  previewAdhan(o?: { heading?: string; prayer?: string; sound?: boolean }): Promise<void>;
  updateWidgets(o: {
    city?: string;
    lat?: number;
    lng?: number;
    method?: string;
    offsetMin?: number;
    khatmaActive?: boolean;
    khatmaPage?: number;
    khatmaTargetDays?: number;
    prayers?: Array<{ key: string; name: string; time: string; at: number }>;
    tomorrowFajr?: number;
  }): Promise<void>;
  addListener(event: "alarm", cb: (e: AlarmEvent) => void): Promise<PluginListenerHandle>;
}

export const SakinaAlarm = registerPlugin<SakinaAlarmPlugin>("SakinaAlarm");

export const hasSakinaAlarm = () =>
  Capacitor.isNativePlatform() && Boolean(Capacitor.isPluginAvailable?.("SakinaAlarm"));
