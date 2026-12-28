import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import pages from "@/data/mushaf-pages.json";
import { loadMushafPage } from "@/lib/mushaf";
import { compareRecitation } from "@/lib/recitation-review";

afterEach(() => vi.unstubAllGlobals());
describe("Madinah mushaf page mapping", () => {
  it("covers all 6236 ayahs once across 604 pages", async () => {
    const quran = JSON.parse(readFileSync("public/quran.json", "utf8"));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => quran }));
    expect(pages).toHaveLength(604);
    const all = (
      await Promise.all(pages.map((p) => loadMushafPage(p.page, "Alafasy_64kbps")))
    ).flat();
    expect(all.map((a) => a.number)).toEqual(Array.from({ length: 6236 }, (_, i) => i + 1));
    expect((await loadMushafPage(1, "Alafasy_64kbps")).map((a) => [a.surah, a.ayah])).toEqual(
      Array.from({ length: 7 }, (_, i) => [1, i + 1]),
    );
    expect((await loadMushafPage(2, "Alafasy_64kbps")).map((a) => [a.surah, a.ayah])).toEqual(
      Array.from({ length: 5 }, (_, i) => [2, i + 1]),
    );
  });
  it("rejects invalid page numbers", async () => {
    await expect(loadMushafPage(605, "Alafasy_64kbps")).rejects.toThrow("رقم الصفحة غير صحيح");
  });
});
describe("Self-recitation text review", () => {
  it("ignores diacritics but preserves the word sequence", () => {
    expect(
      compareRecitation("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ", "بسم الله الرحمن الرحيم").matches,
    ).toBe(true);
  });
  it("detects a missing word and a replacement", () => {
    expect(compareRecitation("قل هو الله احد", "قل الله احد").differences).toBe(1);
    expect(compareRecitation("قل هو الله احد", "قل هو الله واحد").differences).toBe(1);
  });
  it("does not call an empty answer correct", () => {
    expect(compareRecitation("قل هو الله احد", "").matches).toBe(false);
  });
});
