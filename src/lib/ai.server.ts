import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { GatewayError, streamChatCompletion } from "@lovable.dev/ai-gateway";

const MessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(2000),
});

const AssistantRequestSchema = z.object({
  messages: z.array(MessageSchema).min(1).max(16),
  mode: z.enum(["chat", "explain", "dua"]).optional(),
  context: z.string().trim().max(1200).optional(),
});

const BASE_SYSTEM_INSTRUCTION = `أنت «رفيق سكينة»، مساعد إسلامي عربي هادئ وأمين داخل تطبيق «سكينة».
مهمتك:
- شرح معاني الآيات الكريمة وتبسيط التدبّر بأسلوب لطيف وواضح وموثوق.
- اقتراح أدعية مأثورة أو أدعية عامة لطيفة للمواقف اليومية.
- مساعدة المستخدم في وضع خطط حفظ القرآن ومراجعته وترتيب الأذكار والعبادات.
- الرد باللغة العربية الفصحى البسيطة والدافئة (أو بنفس لغة المستخدم إن سأل بغير العربية).

ضوابط مهمة:
- كن موجزاً ومرتباً في فقرات قصيرة أو نقاط واضحة سهلة القراءة على الهاتف.
- في المسائل الفقهية الدقيقة أو الفتاوى الخاصة، نبّه بلطف إلى مراجعة أهل العلم والجهات الشرعية المختصة في بلد المستخدم.
- لا تختلق أحاديث أو نسباً غير مؤكدة، واذكر دائماً إن كان المعنى عاماً أو تقريبياً.
- لا تستخدم صيغ Markdown ثقيلة أو جداول معقدة.`;

type ChatMessage = z.infer<typeof MessageSchema>;

function jsonResponse(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function normalizeSecret(raw: string, name: string): string | undefined {
  let val = raw.trim();
  if (!val) return undefined;
  const prefix = `${name}=`;
  if (val.startsWith(prefix)) val = val.slice(prefix.length).trim();
  if (
    (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
    (val.startsWith("'") && val.endsWith("'") && val.length >= 2)
  ) {
    val = val.slice(1, -1).trim();
  }
  if (val.toLowerCase().startsWith("bearer ")) {
    val = val.slice(7).trim();
  }
  return val || undefined;
}

function readSecret(name: string, env?: unknown): string | undefined {
  if (env && typeof env === "object" && name in env) {
    const val = (env as Record<string, unknown>)[name];
    if (typeof val === "string") {
      const normalized = normalizeSecret(val, name);
      if (normalized) return normalized;
    }
  }
  if (typeof process !== "undefined" && process.env?.[name]) {
    const normalized = normalizeSecret(process.env[name] ?? "", name);
    if (normalized) return normalized;
  }
  return undefined;
}

function redactSecretText(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z_-]+/g, "[REDACTED]")
    .replace(/AQ\.[0-9A-Za-z_.-]+/g, "[REDACTED]")
    .replace(/xai-[0-9A-Za-z_-]+/g, "[REDACTED]")
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "[ID]")
    .slice(0, 260);
}

function extractSafeErrorDetail(raw: string): string {
  if (!raw.trim()) return "";
  try {
    const parsed = JSON.parse(raw) as {
      error?: string | { message?: string; status?: string; code?: string | number };
      code?: string;
      message?: string;
    };
    const msg =
      typeof parsed.error === "string"
        ? parsed.error
        : parsed.error?.message || parsed.message || "";
    const code =
      typeof parsed.error === "object" && parsed.error
        ? parsed.error.status || String(parsed.error.code ?? "")
        : parsed.code || "";
    const combined = [code, msg].filter(Boolean).join(" - ");
    if (combined) return redactSecretText(combined);
  } catch {
    // Non-JSON response body
  }
  return redactSecretText(raw.replace(/\s+/g, " ").trim().slice(0, 140));
}

type ProviderResult =
  | { ok: true; reply: string; provider: "gemini" | "grok" }
  | {
      ok: false;
      provider: "gemini" | "grok";
      status?: number;
      rateLimited?: boolean;
      quotaExceeded?: boolean;
      authError?: boolean;
    };

function classifyError(
  status: number | undefined,
  combined: string,
): { rateLimited: boolean; quotaExceeded: boolean; authError: boolean; reason: string } {
  const lower = combined.toLowerCase();
  const quotaExceeded =
    status === 402 ||
    lower.includes("used all available credits") ||
    lower.includes("spending limit") ||
    lower.includes("billing") ||
    lower.includes("quota exceeded");
  const rateLimited = !quotaExceeded && (status === 429 || combined.includes("RESOURCE_EXHAUSTED"));
  const authError =
    !quotaExceeded &&
    (status === 401 ||
      status === 403 ||
      combined.includes("API_KEY_INVALID") ||
      lower.includes("api key not valid") ||
      lower.includes("incorrect api key") ||
      lower.includes("invalid api key") ||
      lower.includes("unauthorized"));
  const modelError =
    !quotaExceeded &&
    !authError &&
    status === 400 &&
    lower.includes("model") &&
    (lower.includes("not found") ||
      lower.includes("does not exist") ||
      lower.includes("deprecated") ||
      lower.includes("retired") ||
      lower.includes("invalid"));
  const reason = quotaExceeded
    ? "quota_exceeded"
    : rateLimited
      ? "rate_limited"
      : authError
        ? "invalid_key"
        : modelError
          ? "invalid_model"
          : "upstream_error";
  return { rateLimited, quotaExceeded, authError, reason };
}

async function callGemini(
  apiKey: string,
  messages: ChatMessage[],
  systemInstruction: string,
): Promise<ProviderResult> {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });

  const contents = messages.map((m) => ({
    role: m.role === "user" ? "user" : "model",
    parts: [{ text: m.content }],
  }));

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await ai.models.generateContent({
        model: "gemini-helium",
        contents,
        config: { systemInstruction },
      });
      const reply = result.text?.trim();
      if (reply) return { ok: true, reply, provider: "gemini" };
      return { ok: false, provider: "gemini", status: 502 };
    } catch (err) {
      const status =
        err && typeof err === "object" && "status" in err && typeof err.status === "number"
          ? err.status
          : undefined;
      const rawMsg = err instanceof Error ? err.message : String(err);
      const bodyText =
        err && typeof err === "object" && "body" in err
          ? String((err as { body?: unknown }).body)
          : "";
      const { rateLimited, quotaExceeded, authError, reason } = classifyError(
        status,
        `${rawMsg} ${bodyText}`,
      );
      const safeDetail =
        reason === "upstream_error" || reason === "invalid_model"
          ? extractSafeErrorDetail(bodyText || rawMsg)
          : "";
      console.warn(
        `Gemini attempt ${attempt + 1} failed (${status ?? "network"}: ${reason})${safeDetail ? ` ${safeDetail}` : ""}`,
      );

      if (quotaExceeded || rateLimited || authError) {
        return {
          ok: false,
          provider: "gemini",
          ...(status ? { status } : {}),
          rateLimited,
          quotaExceeded,
          authError,
        };
      }
      if (attempt === 0 && (status === undefined || status >= 500)) {
        await new Promise((r) => setTimeout(r, 350));
        continue;
      }
      return { ok: false, provider: "gemini", ...(status ? { status } : {}) };
    }
  }
  return { ok: false, provider: "gemini", status: 502 };
}

async function callGrok(
  apiKey: string,
  messages: ChatMessage[],
  systemInstruction: string,
): Promise<ProviderResult> {
  const payload = {
    model: "grok-4.3",
    messages: [{ role: "system", content: systemInstruction }, ...messages],
    stream: false,
  };

  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25_000);
    try {
      const res = await fetch("https://api.x.ai/v1/chat/completions", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        const { rateLimited, quotaExceeded, authError, reason } = classifyError(res.status, text);
        const safeDetail =
          reason === "upstream_error" || reason === "invalid_model"
            ? extractSafeErrorDetail(text)
            : "";
        console.warn(
          `Grok attempt ${attempt + 1} failed (${res.status}: ${reason})${safeDetail ? ` ${safeDetail}` : ""}`,
        );
        if (quotaExceeded || rateLimited || authError) {
          return {
            ok: false,
            provider: "grok",
            status: res.status,
            rateLimited,
            quotaExceeded,
            authError,
          };
        }
        if (attempt === 0 && res.status >= 500) {
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }
        return { ok: false, provider: "grok", status: res.status };
      }

      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const reply = data.choices?.[0]?.message?.content?.trim();
      if (reply) return { ok: true, reply, provider: "grok" };
      return { ok: false, provider: "grok", status: 502 };
    } catch (err) {
      clearTimeout(timer);
      const rawMsg = err instanceof Error ? err.message : String(err);
      console.warn(`Grok network error (attempt ${attempt + 1}):`, redactSecretText(rawMsg));
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 350));
        continue;
      }
      return { ok: false, provider: "grok", status: 502 };
    }
  }
  return { ok: false, provider: "grok", status: 502 };
}

export async function handleAssistantRequest(request: Request, env?: unknown): Promise<Response> {
  if (request.method !== "POST") {
    return jsonResponse({ error: "طريقة الطلب غير مدعومة." }, 405);
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > 32_000) {
    return jsonResponse({ error: "الرسالة طويلة جداً." }, 413);
  }

  let parsedBody: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 32_000) {
      return jsonResponse({ error: "الرسالة طويلة جداً." }, 413);
    }
    parsedBody = JSON.parse(raw);
  } catch {
    return jsonResponse({ error: "تعذّر قراءة الطلب." }, 400);
  }

  const validated = AssistantRequestSchema.safeParse(parsedBody);
  if (!validated.success) {
    return jsonResponse({ error: "البيانات المرسلة غير صالحة." }, 400);
  }

  const geminiKey = readSecret("GEMINI_API_KEY", env);
  const xaiKey = readSecret("XAI_API_KEY", env);

  const { messages, mode, context } = validated.data;

  let systemInstruction = BASE_SYSTEM_INSTRUCTION;
  if (mode === "explain") {
    systemInstruction +=
      "\nركز في ردك على: معنى الآية الإجمالي، شرح أهم الكلمات، وفائدة تدبّرية عملية واحدة أو اثنتين.";
  } else if (mode === "dua") {
    systemInstruction +=
      "\nقدّم أدعية هادئة وصادقة قصيرة مناسبة لطلب المستخدم، وميّز بوضوح بين المأثور والعام إن ذكرت مأثوراً.";
  }
  if (context) {
    systemInstruction += `\n\nالسياق الحالي من المصحف:\n${context}`;
  }

  // Preserve the source's Gemini model. Gateway exposes it on Chat Completions,
  // not Interactions. Existing own-account Gemini/Grok keys remain supported.
  if (!geminiKey && !xaiKey) {
    try {
      const stream = await streamChatCompletion({
        model: "google/gemini-helium",
        messages: [{ role: "system", content: systemInstruction }, ...messages],
      });
      let reply = "";
      let completed = false;
      for await (const event of stream) {
        if ("choices" in event) {
          for (const choice of event.choices) {
            if (choice.finish_reason === "content_filter") {
              return jsonResponse({ error: "تعذّر الرد على هذا الطلب. جرّب سؤالاً آخر." }, 422);
            }
            reply += choice.delta.content ?? "";
            if (choice.finish_reason === "stop") completed = true;
          }
        }
      }
      if (!completed || !reply.trim()) {
        return jsonResponse({ error: "لم يكتمل الرد. حاول مجدداً." }, 502);
      }
      return jsonResponse({ reply: reply.trim(), provider: "gemini" }, 200);
    } catch (error) {
      if (error instanceof GatewayError) {
        console.warn("Assistant gateway failure", error.code, error.httpStatus, error.ids);
        if (error.httpStatus === 402)
          return jsonResponse(
            { error: "نفد رصيد خدمة المساعد. يمكن استخدام البحث المحلي المجاني." },
            402,
          );
        if (error.httpStatus === 429)
          return jsonResponse(
            { error: "الخدمة مشغولة مؤقتاً. حاول لاحقاً أو استخدم البحث المحلي." },
            429,
          );
      } else {
        console.warn("Assistant failed before completing a response");
      }
      return jsonResponse(
        { error: "تعذّر الاتصال بالمساعد حالياً. يمكنك استخدام البحث المحلي المجاني." },
        503,
      );
    }
  }

  const failures: Array<Extract<ProviderResult, { ok: false }>> = [];

  if (geminiKey) {
    const res = await callGemini(geminiKey, messages, systemInstruction);
    if (res.ok) return jsonResponse({ reply: res.reply, provider: res.provider }, 200);
    failures.push(res);
  }

  if (xaiKey) {
    const res = await callGrok(xaiKey, messages, systemInstruction);
    if (res.ok) return jsonResponse({ reply: res.reply, provider: res.provider }, 200);
    failures.push(res);
  }

  const anyQuota = failures.some((f) => f.quotaExceeded);
  const anyRateLimit = failures.some((f) => f.rateLimited);
  const anyAuth = failures.some((f) => f.authError);

  if (anyQuota && anyAuth) {
    return jsonResponse(
      {
        error:
          "مفتاح أحد المزوّدين غير صالح وانتهى رصيد المزوّد الآخر. يرجى تحديث المفتاح في إعدادات الأسرار أو شحن الرصيد.",
      },
      503,
    );
  }
  if (anyQuota) {
    return jsonResponse(
      {
        error:
          "تم استنفاد رصيد الخدمة أو بلوغ الحد الشهري. يرجى مراجعة الرصيد أو إضافة مفتاح Gemini فعّال في إعدادات الأسرار.",
      },
      402,
    );
  }
  if (anyRateLimit) {
    return jsonResponse(
      { error: "تم بلوغ حد الاستخدام مؤقتاً لدى جميع المزوّدين. انتظر قليلاً ثم أعد المحاولة." },
      429,
    );
  }
  if (anyAuth) {
    return jsonResponse(
      { error: "تعذّر التحقق من مفاتيح الخدمة. يرجى مراجعة إعدادات الأسرار." },
      503,
    );
  }
  return jsonResponse({ error: "حدث خلل مؤقت أثناء الاتصال بالمساعد. حاول مجدداً." }, 502);
}
