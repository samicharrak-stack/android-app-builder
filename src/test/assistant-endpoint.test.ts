import { describe, expect, it } from "vitest";
import { resolveAssistantEndpoint } from "@/lib/assistant-endpoint";

describe("Android AI endpoint", () => {
  it("keeps web requests on the same server", () =>
    expect(resolveAssistantEndpoint(false)).toBe("/api/assistant"));
  it("sends Android requests to the configured HTTPS server", () =>
    expect(resolveAssistantEndpoint(true, "https://sakina.example/api/assistant")).toBe(
      "https://sakina.example/api/assistant",
    ));
  it("uses the supplied companion by default and refuses localhost", () => {
    expect(resolveAssistantEndpoint(true)).toBe(
      "https://recitation-ready-companion.lovable.app/api/assistant",
    );
    expect(() => resolveAssistantEndpoint(true, "https://localhost/api/assistant")).toThrow();
  });
  it("refuses insecure or credential-bearing URLs", () => {
    for (const url of [
      "http://sakina.example/api/assistant",
      "https://user:pass@sakina.example/api/assistant",
      "https://sakina.example/",
      "https://sakina.example/api/assistant?key=secret",
    ])
      expect(() => resolveAssistantEndpoint(true, url)).toThrow();
  });
});
