import { browserStorage } from "@/lib/browser-storage";
import { mediaUrl } from "./media-url";
import { useEffect, useState } from "react";
import { DEFAULT_RECITER, RECITERS } from "./quran-data";

/**
 * Recitation playback. Only verified complete surahs inside public/audio are flagged offline;
 * everything else streams online.
 */
// v2: the default reciter changed to Al-Banna, so earlier saved choices are reset once.
const RECITER_KEY = "sakina:reciter:v2";
const JUZ_AMMA = Array.from({ length: 37 }, (_, i) => 78 + i);

/** Verified complete surahs shipped under public/audio. */
export const BUNDLED: Record<string, number[]> = {
  Mahmoud_Ali_Al_Banna_32kbps: [1, 18, 32, 36, 55, 56, 67, ...JUZ_AMMA],
};

/** Partial offline surah ranges (avoids 404 errors on trailing ayahs). */
const BUNDLED_PARTIAL: Record<string, Record<number, number>> = {};

const listeners = new Set<() => void>();

export function readReciter(): string {
  if (typeof window === "undefined") return DEFAULT_RECITER;
  try {
    const saved = browserStorage.getItem(RECITER_KEY);
    if (saved && RECITERS.some((r) => r.id === saved)) return saved;
  } catch {
    /* ignore */
  }
  return DEFAULT_RECITER;
}

export function setReciter(id: string) {
  if (!RECITERS.some((r) => r.id === id)) return;
  try {
    browserStorage.setItem(RECITER_KEY, id);
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

/** True when this surah's complete recitation is bundled in the app for the given reciter. */
export function isBundled(surah: number, reciterId = readReciter()): boolean {
  return BUNDLED[reciterId]?.includes(surah) ?? false;
}

/** True when a specific ayah MP3 is bundled offline for the given reciter. */
export function isAyahBundled(
  surah: number,
  ayahInSurah: number,
  reciterId = readReciter(),
): boolean {
  if (isBundled(surah, reciterId)) return true;
  const maxLocal = BUNDLED_PARTIAL[reciterId]?.[surah];
  return typeof maxLocal === "number" && ayahInSurah >= 1 && ayahInSurah <= maxLocal;
}

const pad3 = (n: number) => String(n).padStart(3, "0");

/** Resolve playable source: bundled file when verified offline, otherwise online stream. */
export async function ayahSource(
  surah: number,
  ayahInSurah: number,
  url: string,
  reciterId = readReciter(),
  _slot = "main",
): Promise<{ src: string; offline: boolean }> {
  if (isAyahBundled(surah, ayahInSurah, reciterId)) {
    return {
      src: mediaUrl(`/audio/${reciterId}/${pad3(surah)}${pad3(ayahInSurah)}.mp3`),
      offline: true,
    };
  }
  return { src: url, offline: false };
}

export function useReciter() {
  const [reciter, setState] = useState<string>(DEFAULT_RECITER);
  useEffect(() => {
    const sync = () => setState(readReciter());
    sync();
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
    };
  }, []);
  return [reciter, setReciter] as const;
}
