import { browserStorage } from "@/lib/browser-storage";
import { Capacitor } from "@capacitor/core";
import { mediaUrl } from "./media-url";
import { SakinaAlarm, hasSakinaAlarm } from "./sakina-alarm";
export type AdhanVoiceId = "zahrani" | "alafasy-calm" | "alafasy-dubai" | "ozcan";

export type AdhanVoice = {
  id: AdhanVoiceId;
  label: string;
  subtitle: string;
  url: string;
  offline: boolean;
  attribution: string;
};

export const ADHAN_VOICES: AdhanVoice[] = [
  {
    id: "zahrani",
    label: "منصور الزهراني",
    subtitle: "صوت خاشع ومريح",
    url: mediaUrl("/adhans/zahrani.mp3"),
    offline: Capacitor.isNativePlatform(),
    attribution: "AlAdhan Audio CDN · Mansour Al-Zahrani",
  },
  {
    id: "alafasy-calm",
    label: "مشاري العفاسي · خاشع",
    subtitle: "هادئ ولطيف",
    url: mediaUrl("/adhans/alafasy-calm.mp3"),
    offline: Capacitor.isNativePlatform(),
    attribution: "AlAdhan Audio CDN · Mishary Alafasy",
  },
  {
    id: "alafasy-dubai",
    label: "مشاري العفاسي · دبي",
    subtitle: "صوت نقي ومؤثر",
    url: mediaUrl("/adhans/alafasy-dubai.mp3"),
    offline: Capacitor.isNativePlatform(),
    attribution: "AlAdhan Audio CDN · Mishary Alafasy (Dubai)",
  },
  {
    id: "ozcan",
    label: "مصطفى أوزجان",
    subtitle: "مقام تركي هادئ",
    url: mediaUrl("/adhans/ozcan.mp3"),
    offline: Capacitor.isNativePlatform(),
    attribution: "AlAdhan Audio CDN · Hafiz Mustafa Özcan",
  },
];

export const DEFAULT_ADHAN_VOICE: AdhanVoiceId = "zahrani";
const VOICE_KEY = "sakina:adhan-voice";

export function readAdhanVoice(): AdhanVoiceId {
  if (typeof window === "undefined") return DEFAULT_ADHAN_VOICE;
  try {
    const saved = browserStorage.getItem(VOICE_KEY);
    if (ADHAN_VOICES.some((v) => v.id === saved)) return saved as AdhanVoiceId;
  } catch {
    /* ignore */
  }
  return DEFAULT_ADHAN_VOICE;
}

export function saveAdhanVoice(id: AdhanVoiceId) {
  if (!ADHAN_VOICES.some((voice) => voice.id === id)) return;
  try {
    browserStorage.setItem(VOICE_KEY, id);
    const raw = browserStorage.getItem("sakina-reminders");
    if (raw) {
      const prefs = JSON.parse(raw) as Record<string, unknown>;
      browserStorage.setItem("sakina-reminders", JSON.stringify({ ...prefs, adhanVoice: id }));
    }
  } catch {
    /* ignore */
  }
  if (hasSakinaAlarm()) void SakinaAlarm.setAdhanVoice({ id }).catch(() => {});
}

export function getAdhanVoice(id: AdhanVoiceId = readAdhanVoice()): AdhanVoice {
  return ADHAN_VOICES.find((v) => v.id === id) ?? ADHAN_VOICES[0]!;
}
