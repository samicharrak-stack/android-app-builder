import { beforeEach, describe, expect, it, vi } from "vitest";
const native = vi.hoisted(() => ({
  start: vi.fn(),
  stop: vi.fn(),
  cancel: vi.fn(),
  remove: vi.fn(),
  addListener: vi.fn(),
  callback: null as
    | null
    | ((data: { text?: string; error?: string; finished?: boolean; session?: string }) => void),
}));
vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => true, getPlatform: () => "android" },
  registerPlugin: () => native,
}));
import { getSpeechRecognitionCtor } from "@/lib/speech-recognition";
import { compareRecitation } from "@/lib/recitation-review";
beforeEach(() => {
  vi.clearAllMocks();
  native.callback = null;
  native.start.mockResolvedValue(undefined);
  native.stop.mockResolvedValue(undefined);
  native.cancel.mockResolvedValue(undefined);
  native.remove.mockResolvedValue(undefined);
  native.addListener.mockImplementation(async (_event, callback) => {
    native.callback = callback;
    return { remove: native.remove };
  });
});
describe("Android speech recitation", () => {
  it("uses native Arabic recognition even when WebView has no browser speech engine", async () => {
    const Ctor = getSpeechRecognitionCtor();
    expect(Ctor).not.toBeNull();
    const rec = new Ctor!();
    let transcript = "";
    rec.onresult = (event) => {
      transcript = event.results[0]?.[0]?.transcript ?? "";
    };
    rec.onend = vi.fn();
    rec.start();
    await vi.waitFor(() =>
      expect(native.start).toHaveBeenCalledWith({ language: "ar-SA", session: expect.any(String) }),
    );
    native.callback?.({
      text: "قل هو الله أحد",
      finished: true,
      session: native.start.mock.calls[0]?.[0].session,
    });
    expect(compareRecitation("قُلْ هُوَ اللَّهُ أَحَدٌ", transcript).matches).toBe(true);
    expect(rec.onend).toHaveBeenCalledOnce();
    expect(native.remove).toHaveBeenCalledOnce();
  });
  it("keeps the final recognition result when the user presses stop", async () => {
    const Ctor = getSpeechRecognitionCtor();
    const rec = new Ctor!();
    rec.onresult = vi.fn();
    rec.onend = vi.fn();
    rec.start();
    await vi.waitFor(() => expect(native.start).toHaveBeenCalledOnce());
    rec.stop();
    expect(native.stop).toHaveBeenCalledOnce();
    native.callback?.({
      text: "الله الصمد",
      finished: true,
      session: native.start.mock.calls[0]?.[0].session,
    });
    expect(rec.onresult).toHaveBeenCalledOnce();
    expect(rec.onend).toHaveBeenCalledOnce();
  });
  it("handles denied microphone permission and finishes the listening state", async () => {
    native.start.mockRejectedValue({ code: "not-allowed" });
    const Ctor = getSpeechRecognitionCtor();
    const rec = new Ctor!();
    rec.onerror = vi.fn();
    rec.onend = vi.fn();
    rec.start();
    await vi.waitFor(() => expect(rec.onerror).toHaveBeenCalledWith({ error: "not-allowed" }));
    expect(rec.onend).toHaveBeenCalledOnce();
    expect(native.remove).toHaveBeenCalledOnce();
  });
  it("cancels the microphone and ignores late results after leaving the screen", async () => {
    const Ctor = getSpeechRecognitionCtor();
    const rec = new Ctor!();
    rec.onresult = vi.fn();
    rec.start();
    await vi.waitFor(() => expect(native.start).toHaveBeenCalledOnce());
    rec.abort?.();
    native.callback?.({ text: "late", finished: true });
    expect(native.cancel).toHaveBeenCalledOnce();
    expect(rec.onresult).not.toHaveBeenCalled();
  });
  it("ignores events from a different recitation session", async () => {
    const Ctor = getSpeechRecognitionCtor();
    const rec = new Ctor!();
    rec.onresult = vi.fn();
    rec.onend = vi.fn();
    rec.start();
    await vi.waitFor(() => expect(native.start).toHaveBeenCalledOnce());
    native.callback?.({ text: "other verse", session: "another-session", finished: true });
    expect(rec.onresult).not.toHaveBeenCalled();
    expect(rec.onend).not.toHaveBeenCalled();
    rec.abort?.();
  });
  it("does not start the microphone if unmounted before listener registration completes", async () => {
    const Ctor = getSpeechRecognitionCtor();
    const rec = new Ctor!();
    rec.start();
    rec.abort?.();
    await vi.waitFor(() => expect(native.remove).toHaveBeenCalledOnce());
    expect(native.start).not.toHaveBeenCalled();
  });
});
