import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setupNativeShell } from "@/lib/native-shell";
import { nativeInteractionBusy, withNativeInteraction } from "@/lib/native-interaction";

const native = vi.hoisted(() => ({
  callbacks: {} as Record<string, (event: { isActive: boolean }) => void>,
  exit: vi.fn(),
}));
vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => true },
  SystemBars: { setStyle: () => Promise.resolve() },
  SystemBarsStyle: { Dark: "DARK", Light: "LIGHT" },
}));
vi.mock("@capacitor/app", () => ({
  App: {
    exitApp: native.exit,
    addListener: (name: string, callback: (event: { isActive: boolean }) => void) => {
      native.callbacks[name] = callback;
      return Promise.resolve({ remove: () => {} });
    },
  },
}));
vi.mock("@/lib/sakina-alarm", () => ({ hasSakinaAlarm: () => false, SakinaAlarm: {} }));

const router = () => ({
  history: { back: vi.fn(), canGoBack: () => true },
  state: { location: { pathname: "/reminders" } },
  navigate: vi.fn(),
});
const back = () => native.callbacks["backButton"]?.({ isActive: true });
let testTime = Date.now();

beforeEach(() => {
  vi.useFakeTimers();
  // Every test starts after the previous simulated settling window.
  testTime += 10_000;
  vi.setSystemTime(testTime);
  vi.clearAllMocks();
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
});
afterEach(() => {
  document.body.innerHTML = "";
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Android back and permission transitions", () => {
  it("keeps the reminders page during a permission request and its settling period", async () => {
    const r = router();
    setupNativeShell(r);
    let finish: (() => void) | undefined;
    const request = withNativeInteraction(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    back();
    expect(r.history.back).not.toHaveBeenCalled();
    finish?.();
    await request;
    back();
    expect(r.history.back).not.toHaveBeenCalled();
    vi.advanceTimersByTime(801);
    back();
    expect(r.history.back).toHaveBeenCalledOnce();
  });
  it("ignores a synthetic back event when returning from phone settings", () => {
    const r = router();
    setupNativeShell(r);
    native.callbacks["appStateChange"]?.({ isActive: false });
    native.callbacks["appStateChange"]?.({ isActive: true });
    back();
    expect(r.history.back).not.toHaveBeenCalled();
    vi.advanceTimersByTime(801);
    back();
    expect(r.history.back).toHaveBeenCalledOnce();
  });
  it("dismisses a dialog instead of navigating away", () => {
    const r = router();
    setupNativeShell(r);
    document.body.innerHTML = '<div role="dialog"></div>';
    const close = vi.fn();
    window.addEventListener("sakina:back", close);
    try {
      back();
      expect(close).toHaveBeenCalledOnce();
      expect(r.history.back).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener("sakina:back", close);
    }
  });
  it("returns to home on a direct page launch instead of trusting external history", () => {
    const r = router();
    r.history.canGoBack = () => false;
    setupNativeShell(r);
    back();
    expect(r.navigate).toHaveBeenCalledWith({ to: "/" });
    expect(r.history.back).not.toHaveBeenCalled();
  });
  it("unlocks after a rejected permission request", async () => {
    await expect(withNativeInteraction(() => Promise.reject(new Error("denied")))).rejects.toThrow(
      "denied",
    );
    expect(nativeInteractionBusy()).toBe(true);
    vi.advanceTimersByTime(801);
    expect(nativeInteractionBusy()).toBe(false);
  });
});
