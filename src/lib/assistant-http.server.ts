import { handleAssistantRequest } from "./ai.server";

export async function assistantHttp(request: Request): Promise<Response> {
  const origin = request.headers.get("origin");
  const nativeOrigins = new Set(["https://localhost", "http://localhost", "capacitor://localhost"]);
  const allowed = !origin || origin === new URL(request.url).origin || nativeOrigins.has(origin);
  if (!allowed)
    return new Response(JSON.stringify({ error: "مصدر الطلب غير مسموح." }), {
      status: 403,
      headers: { "content-type": "application/json" },
    });
  if (request.method === "OPTIONS") {
    const headers = new Headers({
      "access-control-allow-methods": "POST, OPTIONS",
      "access-control-allow-headers": "content-type",
      vary: "Origin",
    });
    if (origin) headers.set("access-control-allow-origin", origin);
    return new Response(null, { status: 204, headers });
  }
  const response = await handleAssistantRequest(request);
  response.headers.set("vary", "Origin");
  if (origin) response.headers.set("access-control-allow-origin", origin);
  return response;
}
