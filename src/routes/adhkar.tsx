import { useNumberFormat } from "@/lib/number-format";
import { vibrate } from "@/lib/haptics";
import { Check } from "lucide-react";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ADHKAR } from "@/lib/islam";
import { useStored } from "@/lib/use-stored";
import { playDoneChime } from "@/lib/tap-feedback";

export const Route = createFileRoute("/adhkar")({
  head: () => ({
    meta: [
      { title: "الأذكار — سكينة" },
      { name: "description", content: "أذكار الصباح والمساء والنوم وبعد الصلاة مع عدّاد لكل ذكر." },
      { property: "og:title", content: "الأذكار — سكينة" },
      { property: "og:description", content: "أذكار يومية مع عدّاد محفوظ." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Adhkar,
});

type K = keyof typeof ADHKAR;

function todayKey() {
  const d = new Date();
  return `adhkar-${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function Adhkar() {
  const { formatNumber: toAr } = useNumberFormat();
  const [cat, setCat] = useState<K>("morning");
  const [storageKey, setStorageKey] = useState("adhkar-today");
  const [counts, setCounts] = useStored<Record<string, number>>(storageKey, {});

  useEffect(() => {
    setCat(new Date().getHours() < 15 ? "morning" : "evening");
    setStorageKey(todayKey());
  }, []);

  const list = ADHKAR[cat].items;
  const done = list.filter((d, i) => (counts[`${cat}-${i}`] ?? 0) >= d.count).length;

  return (
    <main className="mx-auto max-w-md px-4 py-6">
      <h1 className="text-2xl font-bold">الأذكار</h1>
      <div className="mt-4 no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {(Object.keys(ADHKAR) as K[]).map((k) => (
          <button key={k} onClick={() => setCat(k)} data-active={cat === k} className="chip">
            {ADHKAR[k].title}
          </button>
        ))}
      </div>
      <div className="mt-4 h-2.5 rounded-full bg-muted">
        <div
          className="bg-gold-gradient h-2.5 rounded-full transition-all"
          style={{ width: `${(done / list.length) * 100}%` }}
        />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        أنجزت {toAr(done)} من {toAr(list.length)}
      </p>
      <div className="mt-4 space-y-3">
        {list.map((d, i) => {
          const key = `${cat}-${i}`,
            c = counts[key] ?? 0,
            finished = c >= d.count;
          return (
            <button
              key={key}
              disabled={finished}
              onClick={() => {
                setCounts((prev) => ({ ...prev, [key]: (prev[key] ?? 0) + 1 }));
                if (c + 1 >= d.count) playDoneChime();
                else vibrate(15);
              }}
              className={`tile w-full text-right ${finished ? "bg-mint opacity-80" : "bg-card"}`}
            >
              <p className="font-quran text-xl leading-loose">{d.text}</p>
              <div className="mt-3 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">التكرار: {toAr(d.count)}</span>
                <span
                  className={`rounded-full px-3 py-1 font-semibold ${finished ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}
                >
                  {finished ? (
                    <Check className="size-4" aria-label="تم" />
                  ) : (
                    `${toAr(c)} / ${toAr(d.count)}`
                  )}
                </span>
              </div>
            </button>
          );
        })}
      </div>
      <button onClick={() => setCounts({})} className="chip mx-auto mt-6 flex">
        ↻ إعادة البدء
      </button>
    </main>
  );
}
