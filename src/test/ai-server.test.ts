import { beforeEach, describe, expect, it, vi } from "vitest";
import { streamChatCompletion } from "@lovable.dev/ai-gateway";
import { handleAssistantRequest } from "@/lib/ai.server";
import { assistantHttp } from "@/lib/assistant-http.server";

vi.mock("@lovable.dev/ai-gateway", async (original) => ({
  ...(await original<typeof import("@lovable.dev/ai-gateway")>()),
  streamChatCompletion: vi.fn(),
}));
const streamMock = vi.mocked(streamChatCompletion);
function request(body: unknown, origin?: string) {
  return new Request("https://sakina.example/api/assistant", {
    method: "POST",
    headers: { "content-type": "application/json", ...(origin ? { origin } : {}) },
    body: JSON.stringify(body),
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubEnv("XAI_API_KEY", "");
});

describe("AI request rules", () => {
  it("rejects invalid messages before inference", async () => {
    expect((await handleAssistantRequest(request({ messages: [] }))).status).toBe(400);
    expect(streamMock).not.toHaveBeenCalled();
  });
  it("rejects oversized requests before inference", async () => {
    expect(
      (
        await handleAssistantRequest(
          request({ messages: [{ role: "user", content: "x".repeat(33000) }] }),
        )
      ).status,
    ).toBe(413);
    expect(streamMock).not.toHaveBeenCalled();
  });
  it("rejects unrelated browser origins", async () => {
    expect((await assistantHttp(request({}, "https://unrelated.example"))).status).toBe(403);
    expect(streamMock).not.toHaveBeenCalled();
  });
  it("allows Android's HTTPS localhost preflight without inference", async () => {
    const response = await assistantHttp(
      new Request("https://sakina.example/api/assistant", {
        method: "OPTIONS",
        headers: { origin: "https://localhost" },
      }),
    );
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe("https://localhost");
    expect(streamMock).not.toHaveBeenCalled();
  });
});
