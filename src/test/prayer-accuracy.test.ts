import { beforeEach, describe, expect, it } from "vitest";
import {
  computeTimings,
  prayerDate,
  prayerTimesForDate,
  readCalcMethod,
  selectCityPreset,
} from "@/lib/islam";
import { nextPrayer } from "@/lib/display-helpers";
import { CITIES } from "@/lib/cities";
import { defaultReminders, makeReminderPlan } from "@/lib/reminder-plan";
import { readReminders, REMINDER_KEY } from "@/lib/reminders";

const makkah = { lat: 21.4225, lng: 39.8262, city: "مكة" };
beforeEach(() => localStorage.clear());
describe("Prayer accuracy", () => {
  it("matches AlAdhan method 4 for Makkah on 25 December 2026 regardless of device zone", () => {
    // Independently retrieved fixture: api.aladhan.com/v1/timings/25-12-2026, method=4.
    const result = computeTimings(makkah, new Date("2026-12-25T12:00:00Z"), "UmmAlQura");
    expect(result.times.map((p) => p.time)).toEqual(["05:34", "12:21", "15:25", "17:46", "19:16"]);
    expect(result.timeZone).toBe("Asia/Riyadh");
  });
  it("uses the city calendar day when UTC is still yesterday", () => {
    expect(prayerDate(makkah, new Date("2026-12-24T22:30:00Z")).getDate()).toBe(25);
  });
  it("uses the same prayer instants on screen and in reminder scheduling", () => {
    const now = new Date("2026-12-24T22:30:00Z");
    const screen = computeTimings(makkah, now, "UmmAlQura");
    const plan = makeReminderPlan(
      {
        ...defaultReminders,
        enabled: true,
        location: makkah,
        method: "UmmAlQura",
        periodic: { enabled: false, everyHours: 2, from: 8, to: 22 },
      },
      now,
      1,
    );
    expect(plan.map((p) => p.at.getTime())).toEqual(screen.times.map((p) => p.at));
  });
  it("counts down to the actual next-day fajr, not today's reused time", () => {
    const times = [
      { name: "الفجر", time: "05:00", at: 1000 },
      { name: "العشاء", time: "19:00", at: 2000 },
    ];
    expect(nextPrayer(times, new Date(3000), 66000)).toEqual({ index: 0, remaining: 63 });
  });
  it("uses a 120-minute isha interval for Umm Al Qura in Ramadan", () => {
    const day = new Date(2026, 1, 25, 12);
    const times = prayerTimesForDate(makkah, day, "UmmAlQura");
    expect((times.isha.getTime() - times.maghrib.getTime()) / 60000).toBe(120);
  });
  it("updates stale reminder locations and methods after selecting another city", () => {
    localStorage.setItem(
      REMINDER_KEY,
      JSON.stringify({ ...defaultReminders, location: makkah, method: "UmmAlQura" }),
    );
    const city = CITIES.find((c) => c.id === "casablanca");
    if (!city) throw new Error("City fixture missing");
    selectCityPreset(city);
    expect(readCalcMethod()).toBe("Morocco");
    expect(readReminders().location?.city).toBe("الدار البيضاء");
    expect(readReminders().method).toBe("Morocco");
  });
  it("keeps the selected country's method despite an old manual override", () => {
    const city = CITIES.find((c) => c.id === "casablanca");
    if (!city) throw new Error("City fixture missing");
    selectCityPreset(city);
    localStorage.setItem("sakina:calc-method", "Egyptian");
    expect(readCalcMethod()).toBe("Morocco");
    expect(readReminders().method).toBe("Morocco");
  });
});
