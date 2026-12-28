import { z } from "zod";
import { COMPANION_URL } from "./assistant-endpoint";

const schema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(2000),
      }),
    )
    .min(1)
    .max(16),
  mode: z.enum(["chat", "explain", "dua"]).optional(),
  context: z.string().trim().max(1200).optional(),
});

export async function companionHttp(request: Request): Promise<Response> {
  const origin = request.headers.get("origin");
  const allowed =
    !origin ||
    origin === new URL(request.url).origin ||
    ["https://localhost", "http://localhost", "capacitor://localhost"].includes(origin);
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    vary: "Origin",
  });
  if (!allowed)
    return new Response(JSON.stringify({ error: "مصدر الطلب غير مسموح." }), {
      status: 403,
      headers,
    });
  if (origin) headers.set("access-control-allow-origin", origin);
  if (request.method === "OPTIONS") {
    headers.set("access-control-allow-methods", "POST, OPTIONS");
    headers.set("access-control-allow-headers", "content-type");
    return new Response(null, { status: 204, headers });
  }
  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > 32000)
    return new Response(JSON.stringify({ error: "المحادثة طويلة جدًا. اختصر السؤال." }), {
      status: 413,
      headers,
    });
  let input: z.infer<typeof schema>;
  try {
    input = schema.parse(JSON.parse(raw));
  } catch {
    return new Response(JSON.stringify({ error: "اكتب سؤالًا صالحًا للمساعد." }), {
      status: 400,
      headers,
    });
  }
  try {
    const remote = await fetch(`${COMPANION_URL}/api/assistant`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
      redirect: "error",
    });
    const result: unknown = await remote.json();
    const reply = z.object({ reply: z.string().min(1) }).safeParse(result);
    if (!remote.ok || !reply.success)
      return new Response(
        JSON.stringify({ error: "خدمة المساعد غير متاحة الآن. يمكنك استخدام البحث المحلي." }),
        { status: 503, headers },
      );
    return new Response(JSON.stringify(reply.data), { status: 200, headers });
  } catch {
    return new Response(
      JSON.stringify({ error: "تعذّر الاتصال بخدمة المساعد. جرّب البحث المحلي دون إنترنت." }),
      { status: 502, headers },
    );
  }
}
