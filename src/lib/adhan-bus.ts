import type { PrayerKey } from "./reminder-plan";

type Listener = (prayer: PrayerKey | null, autoplay: boolean) => void;
const listeners = new Set<Listener>();
let lastKey = "";

/** Opens the full-screen adhan once per prayer per day; `force` reopens it (e.g. tapping a test/notification). */
export function showAdhan(prayer: PrayerKey | null, force = false, autoplay = true) {
  const key = `${prayer}-${new Date().toDateString()}`;
  if (!force && key === lastKey) return;
  lastKey = key;
  listeners.forEach((l) => l(prayer, autoplay));
}

export function onAdhan(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

type DhikrListener = (title: string, body: string) => void;
const dhikrListeners = new Set<DhikrListener>();

export function showDhikr(title: string, body: string) {
  dhikrListeners.forEach((l) => l(title, body));
}

export function onDhikr(l: DhikrListener) {
  dhikrListeners.add(l);
  return () => {
    dhikrListeners.delete(l);
  };
}
