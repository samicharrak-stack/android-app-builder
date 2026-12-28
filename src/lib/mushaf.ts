import pages from "@/data/mushaf-pages.json";
import { loadQuran, firstAyahNumber, ayahAudioUrl } from "./quran-data";

export function surahStartPage(surah: number) {
  return pages.find((p) => p.sura === surah)?.page ?? 1;
}

export async function loadMushafPage(page: number, reciter: string) {
  if (!Number.isInteger(page) || page < 1 || page > 604) throw new Error("رقم الصفحة غير صحيح");
  const quran = await loadQuran();
  const start = pages[page - 1];
  const next = pages[page];
  if (!start) throw new Error("الصفحة غير متاحة");
  const from = firstAyahNumber(quran, start.sura) + start.aya - 1;
  const until = next ? firstAyahNumber(quran, next.sura) + next.aya - 1 : 6237;
  return quran.flatMap((s) => {
    const first = firstAyahNumber(quran, s.n);
    return s.a.flatMap((text, i) => {
      const number = first + i;
      return number >= from && number < until
        ? [
            {
              number,
              surah: s.n,
              name: s.name,
              ayah: i + 1,
              text,
              audio: ayahAudioUrl(s.n, i + 1, reciter),
            },
          ]
        : [];
    });
  });
}
