import { describe, expect, it } from "vitest";
import { nextPrayer, normalizeArabic } from "../lib/display-helpers";
describe("Arabic surah search", () => {
  it("matches unvowelled names with Quranic names", () => {
    expect(normalizeArabic("سُورَةُ ٱلْكَهْفِ").includes(normalizeArabic("الكهف"))).toBe(true);
    expect(normalizeArabic("سُورَةُ ٱلْإِخْلَاصِ").includes(normalizeArabic("الإخلاص"))).toBe(true);
    expect(normalizeArabic("سُورَةُ ٱلْكَهْفِ").includes(normalizeArabic("البقرة"))).toBe(false);
  });
});
describe("prayer countdown", () => {
  const times = [
    { name: "الفجر", time: "06:00" },
    { name: "العشاء", time: "19:00" },
  ];
  it("advances to the next prayer at the current prayer's time", () => {
    expect(nextPrayer(times, new Date(2026, 10, 24, 6, 0, 0))).toEqual({
      index: 1,
      remaining: 13 * 3600,
    });
  });
  it("counts down to next-day fajr after isha", () => {
    expect(nextPrayer(times, new Date(2026, 10, 24, 23, 59, 59))).toEqual({
      index: 0,
      remaining: 21601,
    });
  });
  it("handles unavailable times", () => {
    expect(nextPrayer([], new Date(2026, 10, 24))).toEqual({ index: 0, remaining: 0 });
  });
});
