import { afterEach, describe, expect, it, vi } from "vitest";
import { companionHttp } from "@/lib/companion.server";
afterEach(() => vi.unstubAllGlobals());
const request = (messages: unknown, origin = "https://sakina.example") =>
  new Request("https://sakina.example/api/assistant", {
    method: "POST",
    headers: { origin },
    body: JSON.stringify({ messages }),
  });
describe("connected companion", () => {
  it("returns the remote reply inside the app", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ reply: "وعليكم السلام" })));
    vi.stubGlobal("fetch", fetcher);
    const response = await companionHttp(request([{ role: "user", content: "السلام عليكم" }]));
    expect(await response.json()).toEqual({ reply: "وعليكم السلام" });
    expect(fetcher.mock.calls[0]?.[0]).toBe(
      "https://recitation-ready-companion.lovable.app/api/assistant",
    );
  });
  it("rejects invalid input without contacting the remote service", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect((await companionHttp(request([]))).status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("rejects unrelated browser origins", async () => {
    expect((await companionHttp(request([], "https://unrelated.example"))).status).toBe(403);
  });
  it("reports service failure without inventing a reply", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect((await companionHttp(request([{ role: "user", content: "دعاء" }]))).status).toBe(502);
  });
});
