import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdhanOverlay } from "@/components/AdhanOverlay";
import { showAdhan } from "@/lib/adhan-bus";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Adhan overlay", () => {
  it("starts the first voice synchronously inside the play click", async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    render(<AdhanOverlay />);
    act(() => showAdhan(null, true, false));
    fireEvent.click(screen.getByRole("button", { name: "تشغيل الأذان" }));
    expect(play).toHaveBeenCalledTimes(1);
    expect((play.mock.instances[0] as HTMLMediaElement).src).toContain("zahrani.mp3");
    await act(async () => {});
  });
  it("stops the short excerpt at thirty seconds", async () => {
    const played: HTMLMediaElement[] = [];
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (
      this: HTMLMediaElement,
    ) {
      played.push(this);
      return Promise.resolve();
    });
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    render(<AdhanOverlay />);
    act(() => showAdhan(null, true, false));
    fireEvent.click(screen.getByRole("button", { name: "مقطع قصير · ٣٠ ثانية" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "تشغيل الأذان" })));
    const media = played[0];
    expect(media).toBeDefined();
    act(() => {
      media!.currentTime = 30;
      fireEvent.timeUpdate(media!);
    });
    expect(pause).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "تشغيل الأذان" })).toBeInTheDocument();
  });

  it("keeps the full recording playing past thirty seconds and applies volume changes", async () => {
    const played: HTMLMediaElement[] = [];
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (
      this: HTMLMediaElement,
    ) {
      played.push(this);
      return Promise.resolve();
    });
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    render(<AdhanOverlay />);
    act(() => showAdhan(null, true, false));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "تشغيل الأذان" })));
    const media = played[0];
    expect(media).toBeDefined();
    act(() => {
      media!.currentTime = 31;
      fireEvent.timeUpdate(media!);
    });
    expect(screen.getByRole("button", { name: "إيقاف الأذان" })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("slider", { name: /مستوى الصوت/ }), {
      target: { value: "35" },
    });
    expect(media!.volume).toBe(0.35);
  });

  it("opens for a prayer and closes without requiring audio playback", () => {
    render(<AdhanOverlay />);

    act(() => showAdhan("fajr", true, false));
    expect(screen.getByRole("dialog", { name: "أذان الفجر" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "إغلاق شاشة الأذان" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("keeps playback stopped when a pending play finishes after closing", async () => {
    let resolvePlay: () => void = () => {};
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolvePlay = resolve;
        }),
    );
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    render(<AdhanOverlay />);
    act(() => showAdhan("fajr", true, false));
    fireEvent.click(screen.getByRole("button", { name: "تشغيل الأذان" }));
    fireEvent.click(screen.getByRole("button", { name: "إغلاق شاشة الأذان" }));
    await act(async () => {
      resolvePlay();
    });
    act(() => showAdhan("dhuhr", true, false));
    expect(pause).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "تشغيل الأذان" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "إيقاف الأذان" })).not.toBeInTheDocument();
  });

  it("offers retry when playback is rejected", async () => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockRejectedValue(new Error("blocked"));
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    render(<AdhanOverlay />);
    await act(async () => showAdhan("asr", true, true));
    expect(screen.getByRole("status")).toHaveTextContent("تعذّر تشغيل الأذان تلقائياً");
    expect(screen.getByRole("button", { name: "تشغيل الأذان" })).toBeInTheDocument();
  });
});
