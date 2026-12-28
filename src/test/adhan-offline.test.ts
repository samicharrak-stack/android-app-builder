import { afterEach, describe, expect, it, vi } from "vitest";
import { ADHAN_VOICES } from "@/lib/adhan-sounds";
import { downloadAllAdhans, downloadedAdhanCount, offlineAdhanSource } from "@/lib/adhan-offline";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
function storage() {
  const entries = new Map<string, Response>();
  const cache = {
    match: vi.fn(async (url: string) => entries.get(url)?.clone()),
    put: vi.fn(async (url: string, response: Response) => {
      entries.set(url, response);
    }),
  };
  vi.stubGlobal("caches", { open: vi.fn(async () => cache) });
  return { entries, cache };
}
describe("four remaining adhan voices offline", () => {
  it("downloads every voice once and resumes without redownloading saved voices", async () => {
    const { entries } = storage();
    const fetcher = vi.fn(
      async () => new Response(new Uint8Array(2000), { headers: { "content-type": "audio/mpeg" } }),
    );
    vi.stubGlobal("fetch", fetcher);
    const progress = vi.fn();
    await downloadAllAdhans(progress);
    expect(entries.size).toBe(4);
    expect(fetcher).toHaveBeenCalledTimes(4);
    expect(progress.mock.calls.map((call) => call[0])).toEqual([1, 2, 3, 4]);
    expect(await downloadedAdhanCount()).toBe(4);
    await downloadAllAdhans(vi.fn());
    expect(fetcher).toHaveBeenCalledTimes(4);
  });
  it("plays a cached voice without making any network request", async () => {
    const { entries } = storage();
    const voice = ADHAN_VOICES.find((v) => v.id === "zahrani")!;
    entries.set(voice.url, new Response(new Uint8Array(2000)));
    vi.stubGlobal("fetch", vi.fn());
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn(() => "blob:cached-zahrani"),
    });
    expect(await offlineAdhanSource("zahrani")).toBe("blob:cached-zahrani");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("does not mark a failed download as saved", async () => {
    const { entries } = storage();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("missing", { status: 404 })),
    );
    await expect(downloadAllAdhans(vi.fn())).rejects.toThrow();
    expect(entries.size).toBe(0);
  });
});
