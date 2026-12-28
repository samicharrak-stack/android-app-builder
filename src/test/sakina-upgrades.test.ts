import { afterEach, describe, expect, it } from "vitest";
import { ARAB_COUNTRIES, CITIES } from "@/lib/cities";
import { compareRecitation } from "@/lib/recitation-review";
import { defaultReminders, makeReminderPlan } from "@/lib/reminder-plan";
import { dailyWirdPages, khatmaPercent } from "@/lib/khatma";
import { isAyahBundled } from "@/lib/quran-audio";
import { prayerTimesForDate, savePrayerOffset } from "@/lib/islam";

describe("Sakina upgrades", () => {
  afterEach(() => {
    savePrayerOffset(0);
  });

  it("contains all 22 Arab League countries offline with multiple cities", () => {
    expect(ARAB_COUNTRIES).toHaveLength(22);
    expect(CITIES.length).toBeGreaterThan(200);
    expect(CITIES.some((c) => c.id === "casablanca" && c.method === "Morocco")).toBe(true);
    expect(CITIES.filter((c) => c.country === "الجزائر").length).toBeGreaterThanOrEqual(40);
    expect(CITIES.filter((c) => c.country === "مصر").length).toBeGreaterThanOrEqual(20);
  });

  it("computes word-level diff for Arabic recitation comparison", () => {
    const exact = compareRecitation("قُلْ هُوَ اللَّهُ أَحَدٌ", "قل هو الله احد");
    expect(exact.matches).toBe(true);
    expect(exact.diff.every((d) => d.status === "match")).toBe(true);

    const partial = compareRecitation("قل هو الله احد", "قل الله احد");
    expect(partial.matches).toBe(false);
    expect(partial.differences).toBe(1);
    expect(partial.diff.some((d) => d.word === "هو" && d.status === "missing")).toBe(true);
  });

  it("schedules Sunnah reminders when enabled", () => {
    const start = new Date("2026-01-01T06:00:00");
    const plan = makeReminderPlan(
      {
        ...defaultReminders,
        enabled: true,
        prayers: [],
        periodic: { enabled: false, everyHours: 2, from: 8, to: 22 },
        sunnah: { kahf: true, fasting: true, whiteDays: true },
      },
      start,
      30,
    );
    expect(plan.some((item) => item.title === "سورة الكهف")).toBe(true);
    expect(plan.some((item) => item.title === "صيام الاثنين")).toBe(true);
    expect(plan.some((item) => item.title === "صيام الخميس")).toBe(true);
    expect(plan.some((item) => item.title === "الأيام البيض")).toBe(true);
  });

  it("calculates khatma daily pages and percentage accurately", () => {
    expect(dailyWirdPages(30)).toBe(21);
    expect(dailyWirdPages(60)).toBe(11);
    expect(khatmaPercent(302)).toBe(50);
  });

  it("flags only verified bundled ayahs as offline to prevent audio 404s", () => {
    expect(isAyahBundled(55, 1, "Mahmoud_Ali_Al_Banna_32kbps")).toBe(true);
    expect(isAyahBundled(56, 70, "Mahmoud_Ali_Al_Banna_32kbps")).toBe(true);
    expect(isAyahBundled(56, 96, "Mahmoud_Ali_Al_Banna_32kbps")).toBe(true);
    expect(isAyahBundled(67, 1, "Mahmoud_Ali_Al_Banna_32kbps")).toBe(true);
    expect(isAyahBundled(114, 1, "Mahmoud_Ali_Al_Banna_32kbps")).toBe(true);
    expect(isAyahBundled(2, 1, "Mahmoud_Ali_Al_Banna_32kbps")).toBe(false);
    expect(isAyahBundled(114, 1, "Alafasy_64kbps")).toBe(false);
  });

  it("applies manual prayer minute offset consistently via shared calculation path", () => {
    const makkah = { lat: 21.422487, lng: 39.826206 };
    const day = new Date(2026, 2, 15, 12, 0, 0);
    savePrayerOffset(0);
    const base = prayerTimesForDate(makkah, day, "UmmAlQura");
    savePrayerOffset(5);
    const shifted = prayerTimesForDate(makkah, day, "UmmAlQura");
    expect(shifted.fajr.getTime() - base.fajr.getTime()).toBe(5 * 60 * 1000);
    expect(shifted.maghrib.getTime() - base.maghrib.getTime()).toBe(5 * 60 * 1000);
  });
});
