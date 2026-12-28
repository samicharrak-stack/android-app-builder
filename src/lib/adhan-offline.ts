import { Capacitor } from "@capacitor/core";
import { ADHAN_VOICES, getAdhanVoice, type AdhanVoiceId } from "./adhan-sounds";

const CACHE = "sakina-adhan-downloads-v1";
const blobs = new Map<string, string>();
export async function downloadedAdhanCount(): Promise<number> {
  if (Capacitor.isNativePlatform()) return ADHAN_VOICES.length;
  if (typeof caches === "undefined") return 0;
  const cache = await caches.open(CACHE);
  const stored = await Promise.all(ADHAN_VOICES.map((v) => cache.match(v.url)));
  return stored.filter(Boolean).length;
}
export async function downloadAllAdhans(progress: (count: number) => void): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    progress(ADHAN_VOICES.length);
    return;
  }
  if (typeof caches === "undefined") throw new Error("التخزين دون إنترنت غير متاح في هذا المتصفح.");
  const cache = await caches.open(CACHE);
  let count = 0;
  for (const voice of ADHAN_VOICES) {
    if (!(await cache.match(voice.url))) {
      const response = await fetch(voice.url);
      if (!response.ok || !(response.headers.get("content-type") ?? "").startsWith("audio/"))
        throw new Error(`تعذّر تنزيل أذان ${voice.label}. أعد المحاولة لإكمال الباقي.`);
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength < 1000) throw new Error("ملف الأذان غير مكتمل. أعد المحاولة.");
      await cache.put(
        voice.url,
        new Response(bytes, { headers: { "content-type": "audio/mpeg" } }),
      );
    }
    progress(++count);
  }
}
export async function offlineAdhanSource(id: AdhanVoiceId): Promise<string> {
  const voice = getAdhanVoice(id);
  if (Capacitor.isNativePlatform() || typeof caches === "undefined") return voice.url;
  const existing = blobs.get(voice.url);
  if (existing) return existing;
  const stored = await (await caches.open(CACHE)).match(voice.url);
  if (!stored) return voice.url;
  const url = URL.createObjectURL(await stored.blob());
  blobs.set(voice.url, url);
  return url;
}
