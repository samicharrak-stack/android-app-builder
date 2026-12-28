import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createContinuousRecitation } from "@/lib/continuous-recitation";
import type { SpeechRecognitionLike } from "@/lib/speech-recognition";

class Recognition implements SpeechRecognitionLike {
  static instances: Recognition[] = [];
  lang = "";
  interimResults = false;
  continuous = false;
  onresult: SpeechRecognitionLike["onresult"] = null;
  onerror: SpeechRecognitionLike["onerror"] = null;
  onend: SpeechRecognitionLike["onend"] = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();
  constructor() {
    Recognition.instances.push(this);
  }
  words(text: string) {
    this.onresult?.({ results: [{ 0: { transcript: text } }] });
  }
}
beforeEach(() => {
  vi.useFakeTimers();
  Recognition.instances = [];
});
afterEach(() => {
  vi.useRealTimers();
});
const setup = () => {
  const callbacks = { transcript: vi.fn(), error: vi.fn(), ended: vi.fn() };
  const session = createContinuousRecitation(Recognition, callbacks);
  session.start();
  return { session, callbacks, first: Recognition.instances[0]! };
};
describe("continuous multi-ayah recitation", () => {
  it("keeps listening after one ayah and combines subsequent ayahs without duplicating partial speech", () => {
    const { session, callbacks, first } = setup();
    expect(first.continuous).toBe(true);
    first.words("قل هو");
    first.words("قل هو الله أحد");
    first.onend?.();
    expect(callbacks.ended).not.toHaveBeenCalled();
    vi.advanceTimersByTime(300);
    const next = Recognition.instances[1]!;
    expect(next.start).toHaveBeenCalledOnce();
    next.words("الله الصمد");
    expect(callbacks.transcript).toHaveBeenLastCalledWith("قل هو الله أحد الله الصمد");
    session.stop();
    next.onend?.();
    expect(callbacks.ended).toHaveBeenLastCalledWith("قل هو الله أحد الله الصمد");
    vi.runAllTimers();
    expect(Recognition.instances).toHaveLength(2);
  });
  it("continues after silence instead of treating it as a manual stop", () => {
    const { session, callbacks, first } = setup();
    first.onerror?.({ error: "no-speech" });
    first.onend?.();
    vi.advanceTimersByTime(300);
    expect(Recognition.instances).toHaveLength(2);
    expect(callbacks.error).not.toHaveBeenCalled();
    session.dispose();
  });
  it("cancels a queued restart when the user stops between ayahs", () => {
    const { session, callbacks, first } = setup();
    first.words("الله الصمد");
    first.onend?.();
    session.stop();
    vi.runAllTimers();
    expect(Recognition.instances).toHaveLength(1);
    expect(callbacks.ended).toHaveBeenCalledWith("الله الصمد");
  });
  it("does not reopen the microphone after a permission denial", () => {
    const { callbacks, first } = setup();
    first.onerror?.({ error: "not-allowed" });
    first.onend?.();
    vi.runAllTimers();
    expect(callbacks.error).toHaveBeenCalledOnce();
    expect(callbacks.ended).toHaveBeenCalledOnce();
    expect(Recognition.instances).toHaveLength(1);
  });
  it("aborts and ignores late results when leaving the page", () => {
    const { session, callbacks, first } = setup();
    const lateResult = first.onresult;
    session.dispose();
    lateResult?.({ results: [{ 0: { transcript: "late" } }] });
    vi.runAllTimers();
    expect(first.abort).toHaveBeenCalledOnce();
    expect(callbacks.transcript).not.toHaveBeenCalled();
    expect(Recognition.instances).toHaveLength(1);
  });
});
