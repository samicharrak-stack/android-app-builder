import { beforeEach, describe, expect, it, vi } from "vitest";
import { ADHAN_CHANNEL, IOS_MAX_SCHEDULED, syncReminders } from "@/lib/reminders";
import { defaultReminders } from "@/lib/reminder-plan";

const native = vi.hoisted(() => ({
  platform: "android",
  schedule: vi.fn(),
  checkExact: vi.fn(),
  createChannel: vi.fn(),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: () => true,
    isPluginAvailable: () => false,
    getPlatform: () => native.platform,
  },
  registerPlugin: () => ({}),
}));

vi.mock("@capacitor/local-notifications", () => ({
  LocalNotifications: {
    getPending: vi.fn().mockResolvedValue({ notifications: [] }),
    cancel: vi.fn().mockResolvedValue(undefined),
    checkPermissions: vi.fn().mockResolvedValue({ display: "granted" }),
    deleteChannel: vi.fn().mockResolvedValue(undefined),
    createChannel: native.createChannel,
    checkExactNotificationSetting: native.checkExact,
    schedule: native.schedule,
  },
}));

describe("Native reminder scheduling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    native.platform = "android";
    native.schedule.mockResolvedValue({ notifications: [] });
    native.createChannel.mockResolvedValue(undefined);
    native.checkExact.mockResolvedValue({ exact_alarm: "denied" });
  });

  it("uses the repaired adhan channel and avoids an exact-alarm settings loop", async () => {
    const result = await syncReminders({
      ...defaultReminders,
      enabled: true,
      prayers: ["fajr"],
      location: { lat: 21.4225, lng: 39.8262, city: "مكة" },
      periodic: { enabled: false, everyHours: 2, from: 8, to: 22 },
    });

    expect(result.count).toBeGreaterThan(0);
    expect(result.exact).toBe(false);
    expect(native.createChannel).toHaveBeenCalledWith(
      expect.objectContaining({ id: ADHAN_CHANNEL, sound: "adhan.mp3" }),
    );
    expect(native.schedule).toHaveBeenCalledWith({
      notifications: expect.arrayContaining([
        expect.objectContaining({
          channelId: ADHAN_CHANNEL,
          sound: "adhan.mp3",
          isExactNotification: false,
        }),
      ]),
    });
  });

  it("caps iOS notifications at 64, uses adhan.caf, and skips Android-only calls", async () => {
    native.platform = "ios";
    const result = await syncReminders({
      ...defaultReminders,
      enabled: true,
      prayers: ["fajr", "dhuhr", "asr", "maghrib", "isha"],
      location: { lat: 21.4225, lng: 39.8262, city: "مكة" },
      periodic: { enabled: true, everyHours: 2, from: 8, to: 22 },
    });

    expect(result.count).toBe(IOS_MAX_SCHEDULED);
    expect(result.exact).toBe(true);
    expect(native.createChannel).not.toHaveBeenCalled();
    expect(native.checkExact).not.toHaveBeenCalled();
    expect(native.schedule).toHaveBeenCalledWith({
      notifications: expect.arrayContaining([
        expect.objectContaining({ sound: "adhan.caf", isExactNotification: true }),
      ]),
    });
    const call = native.schedule.mock.calls[0]?.[0] as { notifications: unknown[] } | undefined;
    expect(call?.notifications).toHaveLength(IOS_MAX_SCHEDULED);
  });
});
