import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReminderManager } from "@/components/ReminderManager";
import { onAdhan } from "@/lib/adhan-bus";

const native = vi.hoisted(() => ({
  listener: null as
    null | ((event: { kind: string; prayer: string; title: string; body: string }) => void),
}));
vi.mock("@/lib/reminders", () => ({
  isNative: () => true,
  readReminders: () => ({ enabled: true, adhanSound: true }),
  syncReminders: () => Promise.resolve({ count: 0, exact: true }),
}));
vi.mock("@/lib/sakina-alarm", () => ({
  hasSakinaAlarm: () => true,
  SakinaAlarm: {
    addListener: (_name: string, listener: typeof native.listener) => {
      native.listener = listener;
      return Promise.resolve({ remove: () => {} });
    },
  },
}));
vi.mock("@capacitor/local-notifications", () => ({
  LocalNotifications: { addListener: () => Promise.resolve({ remove: () => {} }) },
}));
afterEach(cleanup);

describe("Native Android adhan audio", () => {
  it("opens the in-app screen without automatically playing a second copy", () => {
    const listener = vi.fn();
    const off = onAdhan(listener);
    try {
      render(<ReminderManager />);
      act(() =>
        native.listener?.({ kind: "prayer", prayer: "fajr", title: "الفجر", body: "الصلاة" }),
      );
      expect(listener).toHaveBeenCalledWith("fajr", false);
    } finally {
      off();
    }
  });
});
