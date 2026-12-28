import { useNumberFormat } from "@/lib/number-format";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Flame, RotateCcw, Vibrate } from "lucide-react";
import { toast } from "sonner";

import { useStored } from "@/lib/use-stored";
import { vibrate as buzz } from "@/lib/haptics";

const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

export const Route = createFileRoute("/tasbih")({
  head: () => ({
    meta: [
      { title: "السبحة الإلكترونية — سكينة" },
      { name: "description", content: "سبحة تحفظ عدّاداتك ومجموع تسبيحك." },
      { property: "og:title", content: "السبحة الإلكترونية — سكينة" },
      { property: "og:description", content: "سبّح واحفظ عدّاداتك." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Tasbih,
});

const PHRASES = [
  "سُبْحَانَ اللهِ",
  "الْحَمْدُ لِلَّهِ",
  "اللهُ أَكْبَرُ",
  "لَا إِلَهَ إِلَّا اللهُ",
  "أَسْتَغْفِرُ اللهَ",
  "اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ",
];

function Tasbih() {
  const { formatNumber: toAr } = useNumberFormat();
  const [sel, setSel] = useStored("tasbih-sel", 0);
  const [counts, setCounts] = useStored<number[]>(
    "tasbih",
    PHRASES.map(() => 0),
  );
  const [target, setTarget] = useStored("tasbih-target", 33);
  const [vibrate, setVibrate] = useStored("tasbih-vibrate", true);
  const [confirmReset, setConfirmReset] = useState(false);
  const [daily, setDaily] = useStored<Record<string, number>>("tasbih-daily", {});
  const [custom, setCustom] = useState("");
  const [pulse, setPulse] = useState(0);
  const today = daily[dayKey()] ?? 0;
  let streak = 0;
  const cursor = new Date();
  if (!today) cursor.setDate(cursor.getDate() - 1);
  while ((daily[dayKey(cursor)] ?? 0) > 0) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  const c = counts[sel] ?? 0;
  const total = counts.reduce((a, b) => a + b, 0);
  const tap = () => {
    setConfirmReset(false);
    setCounts((prev) => {
      const next = [...prev];
      next[sel] = (prev[sel] ?? 0) + 1;
      return next;
    });
    setDaily((prev) => {
      const k = dayKey();
      const next: Record<string, number> = { [k]: (prev[k] ?? 0) + 1 };
      // keep the last 60 days only
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - 60);
      for (const [key, n] of Object.entries(prev)) {
        const [y, m, d] = key.split("-").map(Number);
        if (key !== k && new Date(y!, m! - 1, d) >= cutoff) next[key] = n;
      }
      return next;
    });
    setPulse((p) => p + 1);
    const done = (c + 1) % target === 0;
    if (vibrate) buzz(done ? [120, 80, 120] : 25);
  };
  const progress = (c % target) / target;
  const R = 46,
    LEN = 2 * Math.PI * R;

  return (
    <main className="mx-auto flex max-w-md flex-col items-center px-4 py-6">
      <div className="flex w-full items-center justify-between">
        <h1 className="text-2xl font-bold">السبحة</h1>
        <button
          onClick={() => setVibrate(!vibrate)}
          aria-pressed={vibrate}
          data-active={vibrate}
          className="chip text-xs"
        >
          <Vibrate className="size-4" />
          {vibrate ? "الاهتزاز مفعّل" : "بدون اهتزاز"}
        </button>
      </div>
      <div className="-mx-4 mt-4 flex w-[calc(100%+2rem)] no-scrollbar gap-2 overflow-x-auto px-4 pb-1">
        {PHRASES.map((p, i) => (
          <button
            key={p}
            onClick={() => {
              setSel(i);
              setConfirmReset(false);
            }}
            data-active={sel === i}
            className="chip font-quran text-base"
          >
            {p}
          </button>
        ))}
      </div>
      <p className="font-quran mt-8 text-center text-3xl leading-relaxed text-primary">
        {PHRASES[sel]}
      </p>
      <button
        onClick={tap}
        aria-label="سبّح"
        className="relative mt-6 flex h-72 w-72 select-none flex-col items-center justify-center rounded-full bg-card shadow-press transition active:scale-95"
      >
        <svg className="absolute inset-0 -rotate-90" viewBox="0 0 100 100" aria-hidden>
          <circle cx="50" cy="50" r={R} fill="none" stroke="var(--muted)" strokeWidth="3.5" />
          <circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            stroke="var(--gold)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={LEN}
            strokeDashoffset={LEN * (1 - progress)}
            className="transition-all duration-200"
          />
        </svg>
        <span className="text-7xl font-bold tabular-nums">{toAr(c)}</span>
        <span className="mt-2 text-sm text-muted-foreground">
          الدورة {toAr(Math.floor(c / target) + 1)} · {toAr(c % target)}/{toAr(target)}
        </span>
        <span className="mt-3 text-xs text-primary">اضغط للتسبيح</span>
        <span
          key={pulse}
          aria-hidden
          className={`pointer-events-none absolute inset-0 rounded-full ${pulse ? "animate-tasbih-ripple" : ""}`}
        />
      </button>
      <div className="mt-8 flex gap-2">
        {[33, 100, 1000].map((t) => (
          <button
            key={t}
            onClick={() => setTarget(t)}
            data-active={target === t}
            className="chip min-w-16 justify-center"
          >
            {toAr(t)}
          </button>
        ))}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const n = Math.round(Number(custom));
            if (n >= 1 && n <= 100000) {
              setTarget(n);
              setCustom("");
              toast.success(`الهدف: ${toAr(n)}`);
            } else toast.error("أدخل رقماً بين ١ و١٠٠٠٠٠");
          }}
          className="flex"
        >
          <input
            value={custom}
            onChange={(e) =>
              setCustom(
                e.target.value
                  .replace(/[^0-9٠-٩]/g, "")
                  .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))),
              )
            }
            inputMode="numeric"
            placeholder="هدف آخر"
            aria-label="هدف مخصص"
            data-active={![33, 100, 1000].includes(target)}
            className="chip w-24 bg-transparent text-center outline-hidden placeholder:text-muted-foreground"
          />
        </form>
      </div>
      <div className="mt-6 grid w-full grid-cols-2 gap-2">
        <div className="rounded-2xl bg-card p-4 text-center shadow-soft">
          <p className="text-xs text-muted-foreground">تسبيح اليوم</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-primary">{toAr(today)}</p>
        </div>
        <div className="rounded-2xl bg-card p-4 text-center shadow-soft">
          <p className="text-xs text-muted-foreground">أيام متتالية</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-primary">
            <span className="inline-flex items-center gap-1">
              {toAr(streak)}
              <Flame className="size-5 text-gold" />
            </span>
          </p>
        </div>
      </div>
      <div className="mt-2 flex w-full items-center justify-between gap-2 rounded-2xl bg-card p-4 shadow-soft">
        <span className="text-sm text-muted-foreground">
          المجموع الكلي: <b className="text-lg text-foreground">{toAr(total)}</b>
        </span>
        {confirmReset ? (
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => {
                setCounts((prev) => {
                  const n = [...prev];
                  n[sel] = 0;
                  return n;
                });
                setConfirmReset(false);
                toast.success("تم تصفير العدّاد");
              }}
              className="rounded-full bg-destructive px-3 py-1.5 text-xs font-medium text-destructive-foreground"
            >
              تأكيد
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="chip px-2.5 py-1 text-xs"
            >
              إلغاء
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={c === 0}
            onClick={() => setConfirmReset(true)}
            className="chip text-xs disabled:opacity-40"
          >
            <RotateCcw className="size-4" />
            تصفير
          </button>
        )}
      </div>
    </main>
  );
}
