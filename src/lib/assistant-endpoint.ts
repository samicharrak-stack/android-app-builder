import { Capacitor } from "@capacitor/core";

export const COMPANION_URL = "https://recitation-ready-companion.lovable.app";

export function resolveAssistantEndpoint(native: boolean, configured?: string): string {
  if (!native) return "/api/assistant";
  if (!configured?.trim()) return `${COMPANION_URL}/api/assistant`;
  const url = new URL(configured.trim());
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/api/assistant"
  ) {
    throw new Error("Mobile assistant requires a public HTTPS /api/assistant endpoint");
  }
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1")
    throw new Error("Local mobile origin has no AI server");
  return url.href;
}

export function assistantEndpoint(): string {
  return resolveAssistantEndpoint(
    Capacitor.isNativePlatform(),
    import.meta.env["VITE_ASSISTANT_API_URL"],
  );
}
