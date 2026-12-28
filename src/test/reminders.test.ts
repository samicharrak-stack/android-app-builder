import { describe, expect, it } from "vitest";
import { defaultReminders as base, makeReminderPlan } from "@/lib/reminder-plan";
import { withoutRepeatedBasmala } from "@/lib/quran-text";

const defaultReminders = { ...base, periodic: { enabled: false, everyHours: 2, from: 8, to: 22 } };
describe("Optional reminders", () => {
  const now = new Date(2026, 10, 21, 0, 0);
  it("schedules nothing when disabled", () => {
    expect(
      makeReminderPlan(
        { ...defaultReminders, location: { lat: 21.4225, lng: 39.8262, city: "مكة" } },
        now,
      ),
    ).toEqual([]);
  });
  it("schedules only the selected prayer", () => {
    const plan = makeReminderPlan(
      {
        ...defaultReminders,
        enabled: true,
        prayers: ["fajr"],
        location: { lat: 21.4225, lng: 39.8262, city: "مكة" },
      },
      now,
      2,
    );
    expect(plan).toHaveLength(2);
    expect(plan.every((p) => p.title === "حان الآن موعد أذان الفجر")).toBe(true);
  });
  it("uses the chosen adhkar time every day", () => {
    const plan = makeReminderPlan(
      {
        ...defaultReminders,
        enabled: true,
        prayers: [],
        adhkar: [{ key: "sleep", enabled: true, time: "21:45" }],
      },
      now,
      2,
    );
    expect(plan).toHaveLength(2);
    expect(plan[0]?.at.getHours()).toBe(21);
    expect(plan[0]?.at.getMinutes()).toBe(45);
    expect(plan[1]?.at.getDate()).toBe(22);
  });
  it("does not schedule past times or unselected adhkar", () => {
    const plan = makeReminderPlan(
      {
        ...defaultReminders,
        enabled: true,
        prayers: [],
        adhkar: [
          { key: "morning", enabled: true, time: "07:00" },
          { key: "sleep", enabled: false, time: "22:00" },
        ],
      },
      new Date(2026, 10, 21, 8),
      1,
    );
    expect(plan).toEqual([]);
  });
  it("sends a short dhikr every 2 hours from 8:00 to 22:00, for one week", () => {
    const plan = makeReminderPlan({ ...base, enabled: true, prayers: [] }, now, 30);
    expect(plan).toHaveLength(7 * 8);
    expect(plan.map((p) => p.at.getHours()).slice(0, 8)).toEqual([8, 10, 12, 14, 16, 18, 20, 22]);
    expect(plan.every((p) => p.kind === "dhikr")).toBe(true);
  });
  it("marks prayer notifications so they play the adhan", () => {
    const plan = makeReminderPlan(
      {
        ...defaultReminders,
        enabled: true,
        prayers: ["isha"],
        location: { lat: 21.4225, lng: 39.8262, city: "مكة" },
      },
      now,
      1,
    );
    expect(plan[0]?.kind).toBe("prayer");
    expect(plan[0]?.prayer).toBe("isha");
  });
  it("keeps distinct notification identifiers", () => {
    const plan = makeReminderPlan(
      {
        ...defaultReminders,
        enabled: true,
        location: { lat: 21.4225, lng: 39.8262, city: "مكة" },
        adhkar: defaultReminders.adhkar.map((d) => ({ ...d, enabled: true })),
      },
      now,
    );
    expect(plan).toHaveLength(270);
    expect(new Set(plan.map((p) => p.id)).size).toBe(270);
  });
});
describe("Basmala", () => {
  it("does not remove the first four words of At-Tawbah", () => {
    const text = "بَرَاءَةٌ مِنَ اللَّهِ وَرَسُولِهِ إِلَى الَّذِينَ";
    expect(withoutRepeatedBasmala(text, 9, 1)).toBe(text);
  });
  it("removes only a matching repeated basmala", () => {
    expect(withoutRepeatedBasmala("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ الم", 2, 1)).toBe("الم");
    expect(withoutRepeatedBasmala("الم", 2, 1)).toBe("الم");
  });
  it("preserves Al-Fatiha basmala", () => {
    const text = "بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ";
    expect(withoutRepeatedBasmala(text, 1, 1)).toBe(text);
  });
});
