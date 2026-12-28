import { describe, expect, it } from "vitest";
import { widgetDayIndex, widgetPrayerSlots } from "@/lib/widget-preview";

describe("Android widget preview consistency", () => {
  it("matches Android daily content rotation", () => {
    expect(widgetDayIndex(new Date(2026, 11, 27), 14)).toBe((2026 * 366 + 361) % 14);
  });
  it("shows previous, upcoming and following prayer, not always the first three", () => {
    expect(widgetPrayerSlots(["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"], 3)).toEqual([
      "Asr",
      "Maghrib",
      "Isha",
    ]);
  });
  it("wraps the prayer sequence across midnight", () => {
    expect(widgetPrayerSlots(["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"], 0)).toEqual([
      "Isha",
      "Fajr",
      "Dhuhr",
    ]);
  });
});
