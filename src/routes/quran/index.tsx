import { useNumberFormat } from "@/lib/number-format";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Bookmark, BookOpen, Trash2 } from "lucide-react";
import { fetchSurahs } from "@/lib/islam";
import { normalizeArabic, toLatinDigits } from "@/lib/display-helpers";
import { isBundled, useReciter } from "@/lib/quran-audio";
import {
  onReadingUpdated,
  readBookmarks,
  readLastRead,
  removeBookmark,
  type LastReadPosition,
  type QuranBookmark,
} from "@/lib/reading-bookmarks";
import {
  DEFAULT_KHATMA,
  dailyWirdPages,
  khatmaPercent,
  onKhatmaUpdated,
  readKhatma,
  saveKhatma,
  startKhatma,
  TOTAL_QURAN_PAGES,
  type KhatmaPlan,
} from "@/lib/khatma";
import { QueryState } from "@/components/QueryState";

export const Route = createFileRoute("/quran/")({
  head: () => ({
    meta: [
      { title: "القرآن الكريم — سكينة" },
      { name: "description", content: "اقرأ القرآن الكريم كاملاً واستمع إلى تلاوة السور." },
      { property: "og:title", content: "القرآن الكريم — سكينة" },
      { property: "og:description", content: "المصحف كاملاً مع التلاوة والتفسير والختمة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: QuranList,
});

const cleanSearch = (s: string) => normalizeArabic(toLatinDigits(s)).replace(/^سوره\s*/, "");

function QuranList() {
  const { formatNumber: toAr } = useNumberFormat();
  const { data, isError, refetch } = useQuery({
    queryKey: ["surahs"],
    queryFn: fetchSurahs,
    staleTime: Infinity,
  });
  const [reciter] = useReciter();
  const [q, setQ] = useState("");
  const [onlyDownloaded, setOnlyDownloaded] = useState(false);
  const [lastRead, setLastRead] = useState<LastReadPosition | null>(null);
  const [bookmarks, setBookmarks] = useState<QuranBookmark[]>([]);
  const [khatma, setKhatma] = useState<KhatmaPlan>(DEFAULT_KHATMA);

  useEffect(() => {
    const syncReading = () => {
      setLastRead(readLastRead());
      setBookmarks(readBookmarks());
    };
    const syncKhatma = () => setKhatma(readKhatma());
    syncReading();
    syncKhatma();
    const offR = onReadingUpdated(syncReading);
    const offK = onKhatmaUpdated(syncKhatma);
    return () => {
      offR();
      offK();
    };
  }, []);

  const term = cleanSearch(q);
  const list = (data ?? []).filter((s) => {
    if (onlyDownloaded && !isBundled(s.number, reciter)) return false;
    if (!term) return true;
    return (
      cleanSearch(s.name).includes(term) ||
      String(s.number) === term ||
      s.englishName.toLowerCase().includes(term)
    );
  });

  const percent = khatmaPercent(khatma.currentPage);
  const dailyPages = dailyWirdPages(khatma.targetDays);

  return (
    <main className="mx-auto max-w-md px-4 py-6">
      <h1 className="text-2xl font-bold">القرآن الكريم</h1>
      <Link
        to="/quran/page/$page"
        params={{ page: String(lastRead?.page ?? 1) }}
        className="mt-4 flex items-center justify-between rounded-2xl bg-primary p-4 text-primary-foreground shadow-soft"
      >
        <span className="flex items-center gap-2 font-semibold">
          <BookOpen className="size-4" />
          {lastRead ? `متابعة · ${lastRead.name}` : "افتح صفحات المصحف"}
        </span>
        <span className="text-xs opacity-90">
          {lastRead ? `صفحة ${toAr(lastRead.page)} ←` : `${toAr(604)} صفحة ←`}
        </span>
      </Link>

      {/* Khatma & daily wird tracker */}
      <section className="mt-3 rounded-2xl border border-border bg-card p-4 shadow-soft">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold">الختمة والورد اليومي</h2>
            <p className="text-xs text-muted-foreground">
              {khatma.active
                ? `صفحة ${toAr(khatma.currentPage)} من ${toAr(TOTAL_QURAN_PAGES)} · ${toAr(dailyPages)} صفحة يومياً`
                : "اختر مدة الختمة لمتابعة وردك اليومي"}
            </p>
          </div>
          {khatma.active && (
            <button
              type="button"
              onClick={() => saveKhatma({ ...khatma, active: false })}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              إيقاف
            </button>
          )}
        </div>

        {khatma.active && (
          <div className="mt-3">
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-2 rounded-full bg-primary transition-all"
                style={{ width: `${percent}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
              <span>{toAr(percent)}٪ من الختمة</span>
              <Link
                to="/quran/page/$page"
                params={{ page: String(khatma.currentPage) }}
                className="font-semibold text-primary"
              >
                فتح صفحة {toAr(khatma.currentPage)} ←
              </Link>
            </div>
          </div>
        )}

        <div className="mt-3 grid grid-cols-3 gap-2">
          {([15, 30, 60] as const).map((days) => (
            <button
              key={days}
              type="button"
              data-active={khatma.active && khatma.targetDays === days}
              onClick={() =>
                setKhatma(
                  startKhatma(days, khatma.active ? khatma.currentPage : (lastRead?.page ?? 1)),
                )
              }
              className="chip justify-center text-xs"
            >
              {toAr(days)} يوماً
            </button>
          ))}
        </div>
      </section>

      {/* Bookmarks */}
      {bookmarks.length > 0 && (
        <section className="mt-3 rounded-2xl border border-border bg-card p-4 shadow-soft">
          <h2 className="flex items-center gap-1.5 text-sm font-bold">
            <Bookmark className="size-4 text-primary" />
            العلامات المرجعية ({toAr(bookmarks.length)})
          </h2>
          <ul className="mt-2.5 space-y-2">
            {bookmarks.slice(0, 5).map((bm) => (
              <li
                key={bm.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-background/70 px-3 py-2"
              >
                <Link
                  to={bm.ayah ? "/quran/$id" : "/quran/page/$page"}
                  params={bm.ayah ? { id: String(bm.surah) } : { page: String(bm.page) }}
                  className="min-w-0 flex-1"
                >
                  <p className="truncate text-xs font-semibold text-foreground">
                    {bm.name} {bm.ayah ? `· الآية ${toAr(bm.ayah)}` : `· صفحة ${toAr(bm.page)}`}
                  </p>
                  {bm.textSnippet && (
                    <p className="font-quran truncate text-xs text-muted-foreground">
                      {bm.textSnippet}
                    </p>
                  )}
                </Link>
                <button
                  type="button"
                  aria-label="حذف العلامة"
                  onClick={() => removeBookmark(bm.id)}
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={() => setOnlyDownloaded(false)}
          data-active={!onlyDownloaded}
          className="chip text-xs"
        >
          كل السور ({toAr(data?.length ?? 114)})
        </button>
        <button
          type="button"
          onClick={() => setOnlyDownloaded(true)}
          data-active={onlyDownloaded}
          className="chip text-xs"
        >
          دون إنترنت
        </button>
      </div>

      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="ابحث باسم السورة أو رقمها…"
        className="mt-3 w-full rounded-2xl border bg-card px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-ring"
      />

      {!data && <QueryState error={isError} retry={() => void refetch()} />}
      {data && !list.length && (
        <p className="mt-8 text-center text-sm text-muted-foreground">
          {onlyDownloaded
            ? "التلاوات المتاحة دون إنترنت حالياً بصوت العفاسي أو البنا فقط."
            : "لا توجد سورة بهذا الاسم."}
        </p>
      )}

      <ul className="mt-4 space-y-2">
        {list.map((s) => (
          <li key={s.number} className="tile flex items-center gap-2 bg-card p-3">
            <Link
              to="/quran/$id"
              params={{ id: String(s.number) }}
              className="flex min-w-0 flex-1 items-center gap-3"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-sm font-semibold text-primary">
                {toAr(s.number)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-quran truncate text-lg">{s.name}</p>
                <p className="text-xs text-muted-foreground">
                  {s.revelationType === "Meccan" ? "مكية" : "مدنية"} · {toAr(s.numberOfAyahs)} آية{" "}
                  {isBundled(s.number, reciter) ? "· دون إنترنت" : ""}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
