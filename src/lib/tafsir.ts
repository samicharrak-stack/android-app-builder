import { browserStorage } from "@/lib/browser-storage";
const CACHE_PREFIX = "sakina:tafsir:v1:";

export type TafsirMap = Record<number, string>;

const memCache = new Map<number, TafsirMap>();

/**
 * Fetches Al-Tafsir Al-Muyassar (التفسير الميسّر) for a full surah from AlQuran.cloud
 * and caches it in localStorage for offline reuse.
 */
export async function fetchSurahTafsir(surah: number): Promise<TafsirMap> {
  if (!Number.isInteger(surah) || surah < 1 || surah > 114) {
    throw new Error("رقم السورة غير صحيح");
  }
  const hit = memCache.get(surah);
  if (hit) return hit;

  if (typeof window !== "undefined") {
    try {
      const saved = browserStorage.getItem(`${CACHE_PREFIX}${surah}`);
      if (saved) {
        const parsed = JSON.parse(saved) as TafsirMap;
        memCache.set(surah, parsed);
        return parsed;
      }
    } catch {
      /* ignore */
    }
  }

  const res = await fetch(`https://api.alquran.cloud/v1/surah/${surah}/ar.muyassar`);
  if (!res.ok) {
    throw new Error("تعذّر تحميل التفسير. تأكد من الاتصال بالإنترنت.");
  }
  const json = (await res.json()) as {
    data?: { ayahs?: { numberInSurah: number; text: string }[] };
  };
  const ayahs = json.data?.ayahs;
  if (!Array.isArray(ayahs)) {
    throw new Error("تعذّر قراءة التفسير.");
  }

  const map: TafsirMap = {};
  for (const a of ayahs) {
    map[a.numberInSurah] = a.text;
  }
  memCache.set(surah, map);
  if (typeof window !== "undefined") {
    try {
      browserStorage.setItem(`${CACHE_PREFIX}${surah}`, JSON.stringify(map));
    } catch {
      /* quota exceeded — keep in memory */
    }
  }
  return map;
}
