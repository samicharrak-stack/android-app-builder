import { browserStorage } from "@/lib/browser-storage";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Copy,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { answerLocally } from "@/lib/local-assistant";
import { assistantEndpoint } from "@/lib/assistant-endpoint";

const searchSchema = z.object({
  context: z.string().optional(),
  prompt: z.string().optional(),
  mode: z.enum(["chat", "explain", "dua"]).optional(),
});

export const Route = createFileRoute("/assistant")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "رفيق سكينة — المساعد الذكي" },
      { name: "description", content: "مساعد ذكي للتفسير الميسّر والأدعية وخطط الحفظ." },
      { property: "og:title", content: "رفيق سكينة" },
      { property: "og:description", content: "اسأل عن معاني الآيات والأدعية وخطط الحفظ." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AssistantPage,
});

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  source?: "ai" | "local";
};

type AssistantEngine = "ai" | "local";

import {
  getSpeechRecognitionCtor,
  speechErrorMessage,
  type SpeechRecognitionLike,
} from "@/lib/speech-recognition";

const HISTORY_KEY = "sakina:assistant:v1";
const ENGINE_KEY = "sakina:assistant:engine:v1";

const STARTER_PROMPTS = [
  {
    label: "دعاء للطمأنينة",
    text: "أعطني أدعية قصيرة للطمأنينة وزوال القلق.",
    mode: "dua" as const,
  },
  {
    label: "خطة حفظ جزء عمّ",
    text: "اقترح لي خطة يومية بسيطة لحفظ جزء عمّ في شهر.",
    mode: "chat" as const,
  },
  {
    label: "الثبات على الفجر",
    text: "أعطني نصائح عملية تساعدني على الاستيقاظ لصلاة الفجر.",
    mode: "chat" as const,
  },
  {
    label: "فضل سورة الكهف",
    text: "ما معنى وفوائد قراءة سورة الكهف يوم الجمعة؟",
    mode: "explain" as const,
  },
];

function loadHistory(): ChatMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(browserStorage.getItem(HISTORY_KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .filter(
        (m): m is ChatMessage =>
          Boolean(m) &&
          typeof m.id === "string" &&
          (m.role === "user" || m.role === "assistant") &&
          typeof m.content === "string",
      )
      .slice(-30);
  } catch {
    return [];
  }
}

function saveHistory(messages: ChatMessage[]) {
  if (typeof window === "undefined") return;
  try {
    browserStorage.setItem(HISTORY_KEY, JSON.stringify(messages.slice(-30)));
  } catch {
    /* ignore */
  }
}

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function AssistantPage() {
  const search = Route.useSearch();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [engine, setEngine] = useState<AssistantEngine>("ai");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastQuery, setLastQuery] = useState<{
    text: string;
    mode?: "chat" | "explain" | "dua";
    context?: string;
  } | null>(null);
  const [listening, setListening] = useState(false);
  const autoSentRef = useRef(false);
  const endRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    setMessages(loadHistory());
    try {
      const savedEngine = browserStorage.getItem(ENGINE_KEY);
      if (savedEngine === "local" || savedEngine === "ai") setEngine(savedEngine);
    } catch {
      /* ignore */
    }
  }, []);

  const switchEngine = useCallback((next: AssistantEngine) => {
    setEngine(next);
    setError("");
    try {
      browserStorage.setItem(ENGINE_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const runLocalLookup = useCallback(
    async (rawText: string, opts?: { mode?: "chat" | "explain" | "dua"; context?: string }) => {
      const text = rawText.trim();
      if (!text) return;
      setLoading(true);
      setError("");
      try {
        const reply = await answerLocally(text, opts);
        const replyMsg: ChatMessage = {
          id: makeId(),
          role: "assistant",
          content: reply,
          source: "local",
        };
        setMessages((prev) => {
          const updated = [...prev, replyMsg];
          saveHistory(updated);
          return updated;
        });
      } catch {
        setError("تعذّر البحث في المحتوى المحلي.");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const sendMessage = useCallback(
    async (
      rawText: string,
      opts?: { mode?: "chat" | "explain" | "dua"; context?: string; forceEngine?: AssistantEngine },
    ) => {
      const text = rawText.trim();
      if (!text || loading) return;

      const activeEngine = opts?.forceEngine ?? engine;
      const userMsg: ChatMessage = { id: makeId(), role: "user", content: text };
      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      saveHistory(nextHistory);
      setInput("");
      setError("");
      setLastQuery({
        text,
        ...(opts?.mode ? { mode: opts.mode } : {}),
        ...(opts?.context ? { context: opts.context } : {}),
      });

      if (activeEngine === "local") {
        await runLocalLookup(text, opts);
        return;
      }

      setLoading(true);
      try {
        const res = await fetch(assistantEndpoint(), {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            messages: nextHistory
              .slice(-12)
              .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) })),
            ...(opts?.mode ? { mode: opts.mode } : {}),
            ...(opts?.context ? { context: opts.context } : {}),
          }),
        });

        const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
        if (!res.ok || !data.reply) {
          setError(data.error ?? "تعذّر الحصول على رد الآن. حاول مجدداً.");
          return;
        }

        const replyMsg: ChatMessage = {
          id: makeId(),
          role: "assistant",
          content: data.reply,
          source: "ai",
        };
        setMessages((prev) => {
          const updated = [...prev, replyMsg];
          saveHistory(updated);
          return updated;
        });
      } catch {
        setError(
          "تعذّر الاتصال بالمساعد. تحقق من الإنترنت ومن إعداد عنوان الخدمة في إصدار الهاتف.",
        );
      } finally {
        setLoading(false);
      }
    },
    [engine, loading, messages, runLocalLookup],
  );

  // If opened directly from an ayah in the Quran reader, send that explain prompt once.
  useEffect(() => {
    if (autoSentRef.current) return;
    if (search.prompt && search.prompt.trim()) {
      autoSentRef.current = true;
      void sendMessage(search.prompt, {
        ...(search.mode ? { mode: search.mode } : { mode: "explain" }),
        ...(search.context ? { context: search.context } : {}),
      });
    }
  }, [search.prompt, search.mode, search.context, sendMessage]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        try {
          if (recognitionRef.current.abort) recognitionRef.current.abort();
          else recognitionRef.current.stop();
        } catch {
          /* ignore */
        }
      }
    };
  }, []);

  const toggleVoiceInput = () => {
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        /* ignore */
      }
      setListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      toast.error("المتصفح لا يدعم الإدخال الصوتي.");
      return;
    }

    const rec = new Ctor();
    rec.lang = "ar-SA";
    rec.interimResults = true;
    rec.continuous = false;

    rec.onresult = (event) => {
      let text = "";
      for (let i = 0; i < event.results.length; i++) {
        text += `${event.results[i]?.[0]?.transcript ?? ""} `;
      }
      setInput(text.trim());
    };
    rec.onerror = (event) => {
      setListening(false);
      toast.error(speechErrorMessage(event.error));
    };
    rec.onend = () => setListening(false);

    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
      toast.error("تعذّر تشغيل الميكروفون.");
    }
  };

  const clearChat = () => {
    setMessages([]);
    setError("");
    setLastQuery(null);
    saveHistory([]);
  };

  const copyReply = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("تم نسخ الرد");
    } catch {
      toast.error("تعذّر النسخ");
    }
  };

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-8.5rem)] max-w-md flex-col px-4 py-5">
      <header className="flex items-center justify-between gap-2 pb-3">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            aria-label="رجوع للرئيسية"
            className="flex size-10 items-center justify-center rounded-full bg-card text-foreground shadow-soft transition active:scale-95"
          >
            <ArrowRight className="size-5" />
          </Link>
          <div>
            <h1 className="flex items-center gap-1.5 text-lg font-bold">
              {engine === "local" ? (
                <BookOpen className="size-4 text-primary" />
              ) : (
                <Sparkles className="size-4 text-primary" />
              )}
              رفيق سكينة
            </h1>
            <p className="text-[11px] text-muted-foreground">
              {engine === "local"
                ? "بحث محلي مجاني من المصحف والأذكار · يعمل بدون إنترنت"
                : "تفسير ميسّر وأدعية وخطط حفظ · للفتاوى راجع أهل العلم"}
            </p>
          </div>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={clearChat}
            aria-label="مسح المحادثة"
            className="flex size-9 items-center justify-center rounded-full bg-card text-muted-foreground shadow-soft transition hover:text-destructive active:scale-95"
          >
            <Trash2 className="size-4" />
          </button>
        )}
      </header>

      <div
        role="tablist"
        aria-label="وضع المساعد"
        className="mb-3 grid grid-cols-2 gap-1 rounded-2xl border border-border bg-card p-1 shadow-soft"
      >
        <button
          type="button"
          role="tab"
          aria-selected={engine === "ai"}
          disabled={loading}
          onClick={() => switchEngine("ai")}
          className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
            engine === "ai"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Sparkles className="size-3.5" />
          المساعد الذكي
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={engine === "local"}
          disabled={loading}
          onClick={() => switchEngine("local")}
          className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
            engine === "local"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <BookOpen className="size-3.5" />
          محلي مجاني
        </button>
      </div>

      <section className="flex-1 space-y-3 overflow-y-auto pb-4">
        {messages.length === 0 && (
          <div className="space-y-4 pt-2">
            <div className="rounded-3xl bg-mint p-5 text-center shadow-soft">
              <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                {engine === "local" ? (
                  <BookOpen className="size-6" />
                ) : (
                  <Sparkles className="size-6" />
                )}
              </span>
              <h2 className="mt-3 text-base font-bold">
                {engine === "local" ? "ابحث في محتوى سكينة مجاناً" : "مرحبًا بك في رفيق سكينة"}
              </h2>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">
                {engine === "local"
                  ? "بحث مباشر داخل القرآن والأذكار والأدعية المأثورة وخطط الحفظ بدون أي مفتاح أو إنترنت."
                  : "ردود داخل المحادثة من خدمة رفيق سكينة التي اخترتها. تُرسل أسئلتك وسياق المحادثة إلى الموقع المتصل؛ يتطلب الإنترنت. اختر «محلي مجاني» للبحث دون إرسالها."}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {STARTER_PROMPTS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => void sendMessage(item.text, { mode: item.mode })}
                  className="rounded-2xl border border-border bg-card p-3.5 text-right text-xs font-semibold leading-5 text-foreground shadow-soft transition hover:border-primary/40 active:scale-[0.98]"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === "user" ? "items-start" : "items-end"}`}
          >
            <div
              className={`max-w-[90%] rounded-3xl px-4 py-3 text-sm leading-7 shadow-soft ${
                msg.role === "user"
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-card text-foreground"
              }`}
            >
              {msg.content.split(/\n{2,}/).map((para, idx) => (
                <p
                  key={idx}
                  className={idx > 0 ? "mt-2 whitespace-pre-wrap" : "whitespace-pre-wrap"}
                >
                  {para}
                </p>
              ))}
            </div>
            {msg.role === "assistant" && (
              <div className="mt-1 flex items-center gap-3 px-2 text-[11px] text-muted-foreground">
                {msg.source === "local" && <span>بحث محلي مجاني (بدون إنترنت)</span>}
                <button
                  type="button"
                  onClick={() => void copyReply(msg.content)}
                  className="inline-flex items-center gap-1 hover:text-primary"
                >
                  <Copy className="size-3" />
                  نسخ
                </button>
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex justify-end">
            <div className="inline-flex items-center gap-2 rounded-3xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground shadow-soft">
              <Loader2 className="size-4 animate-spin text-primary" />
              {engine === "local" ? "جارٍ البحث في المحتوى المحلي…" : "جارٍ إعداد الرد…"}
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="space-y-2 rounded-2xl bg-destructive/10 px-4 py-3 text-center text-xs font-medium text-destructive"
          >
            <p>{error}</p>
            {engine === "ai" && lastQuery && (
              <button
                type="button"
                onClick={() => {
                  switchEngine("local");
                  void runLocalLookup(lastQuery.text, lastQuery);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-card px-3 py-1.5 text-[11px] font-semibold text-foreground shadow-soft transition active:scale-95"
              >
                <BookOpen className="size-3.5 text-primary" />
                ابحث في المحتوى المحلي المجاني
              </button>
            )}
          </div>
        )}
        <div ref={endRef} />
      </section>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input, search.context ? { context: search.context } : undefined);
        }}
        className="sticky bottom-[calc(var(--bottom-nav-height)+1.25rem)] flex items-center gap-2 rounded-3xl border border-border bg-card p-2 shadow-soft"
      >
        <button
          type="button"
          onClick={toggleVoiceInput}
          aria-label={listening ? "إيقاف الاستماع" : "تحدث بسؤالك"}
          aria-pressed={listening}
          className={`flex size-10 shrink-0 items-center justify-center rounded-full transition active:scale-95 ${
            listening ? "bg-primary text-primary-foreground" : "bg-secondary text-primary"
          }`}
        >
          {listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
        </button>

        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="اكتب سؤالك هنا…"
          aria-label="سؤالك للمساعد"
          maxLength={2000}
          className="min-w-0 flex-1 bg-transparent px-2 text-sm outline-none placeholder:text-muted-foreground"
        />

        <Button
          type="submit"
          size="icon"
          disabled={loading || !input.trim()}
          aria-label="إرسال"
          className="size-10 shrink-0 rounded-full"
        >
          <Send className="size-4" />
        </Button>
      </form>
    </main>
  );
}
