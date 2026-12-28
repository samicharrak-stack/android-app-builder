import { beforeEach, describe, expect, it } from "vitest";
import { ADHAN_VOICES, DEFAULT_ADHAN_VOICE, readAdhanVoice } from "@/lib/adhan-sounds";
import { defaultReminders } from "@/lib/reminder-plan";
import { readReminders, REMINDER_KEY } from "@/lib/reminders";

beforeEach(() => localStorage.clear());
describe("Removed first muezzin", () => {
  it("offers only the four remaining voices", () => {
    expect(ADHAN_VOICES.map((v) => v.id)).toEqual([
      "zahrani",
      "alafasy-calm",
      "alafasy-dubai",
      "ozcan",
    ]);
  });
  it("replaces a previously saved removed voice in playback and reminders", () => {
    localStorage.setItem("sakina:adhan-voice", "nafees");
    localStorage.setItem(
      REMINDER_KEY,
      JSON.stringify({ ...defaultReminders, adhanVoice: "nafees" }),
    );
    expect(DEFAULT_ADHAN_VOICE).toBe("zahrani");
    expect(readAdhanVoice()).toBe("zahrani");
    expect(readReminders().adhanVoice).toBe("zahrani");
  });
});
