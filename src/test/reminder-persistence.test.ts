import { afterEach, describe, expect, it } from "vitest";
import { persistReminders, readReminders, REMINDER_KEY } from "@/lib/reminders";
import { browserStorage } from "@/lib/browser-storage";
import { defaultReminders } from "@/lib/reminder-plan";

afterEach(() => browserStorage.setItem(REMINDER_KEY, JSON.stringify(defaultReminders)));
describe("Permission-safe reminder choices", () => {
  it("retains enabled notifications and selected prayers before opening phone permissions", () => {
    persistReminders({ ...defaultReminders, enabled: true, prayers: ["fajr", "isha"] });
    expect(readReminders().enabled).toBe(true);
    expect(readReminders().prayers).toEqual(["fajr", "isha"]);
  });
});
