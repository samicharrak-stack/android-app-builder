import { useNumberFormat } from "@/lib/number-format";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Bookmark, BookmarkCheck, BookOpenText, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { loadMushafPage } from "@/lib/mushaf";

import { useStored } from "@/lib/use-stored";
import { withoutRepeatedBasmala } from "@/lib/quran-text";
import { useReciter, ayahSource } from "@/lib/quran-audio";
import {
  makeBookmarkId,
  onReadingUpdated,
  readBookmarks,
  saveLastRead,
  toggleBookmark,
} from "@/lib/reading-bookmarks";
import { readKhatma, updateKhatmaPage } from "@/lib/khatma";
import { fetchSurahTafsir, type TafsirMap } from "@/lib/tafsir";
import { SelfRecitation } from "@/components/SelfRecitation";
import { QueryState } from "@/components/QueryState";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/quran/page/$page")({
  validateSearch: z.object({ mode: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "صفحات المصحف والتسميع — سكينة" },
      { name: "description", content: "اقرأ صفحات المصحف وراجع حفظك مع التفسير والختمة." },
      { property: "og:title", content: "صفحات المصحف — سكينة" },
      { property: "og:description", content: "صفحات القرآن والتسميع والمراجعة والتفسير." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Mushaf,
});

function Mushaf() {
  const { formatNumber: toAr } = useNumberFormat();
  const { page: param } = Route.useParams();
  const { mode } = Route.useSearch();
  const navigate = Route.useNavigate();
  const page = Number(param);
  const valid = Number.isInteger(page) && page >= 1 && page <= 604;
  const [reciter] = useReciter();
  const { data, isError, refetch } = useQuery({
    queryKey: ["mushaf", page, reciter],
    queryFn: () => loadMushafPage(page, reciter),
    enabled: valid,
    staleTime: Infinity,
  });
  const [jump, setJump] = useState(param);
  const [selected, setSelected] = useState<number | null>(null);
  const [fontSize, setFontSize] = useStored<number>("mushaf-font-size", 26);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);
  const [pageBookmarked, setPageBookmarked] = useState(false);
  const [khatmaPage, setKhatmaPage] = useState(1);
  const [tafsirAyah, setTafsirAyah] = useState<{
    surah: number;
    ayah: number;
    name: string;
  } | null>(null);
  const [tafsirText, setTafsirText] = useState("");
  const [tafsirLoading, setTafsirLoading] = useState(false);
  const tafsirCache = useRef<Map<number, TafsirMap>>(new Map());
  const audio = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    setKhatmaPage(readKhatma().currentPage);
  }, []);

  useEffect(() => {
    setJump(param);
    setSelected(null);
    setError("");
    setTafsirAyah(null);
    setTafsirText("");
    audio.current?.pause();
  }, [param, mode]);

  useEffect(() => {
    const sync = () => {
      const bmId = makeBookmarkId(data?.[0]?.surah ?? 1, undefined, page);
      setPageBookmarked(readBookmarks().some((b) => b.id === bmId));
    };
    sync();
    return onReadingUpdated(sync);
  }, [page, data]);

  useEffect(() => {
    if (!data?.length || !valid) return;
    const first = data[0]!;
    saveLastRead({ surah: first.surah, page, name: first.name });
  }, [data, page, valid]);

  const play = async (item: NonNullable<typeof data>[number]) => {
    try {
      setError("");
      setSelected(item.number);
      const source = await ayahSource(item.surah, item.ayah, item.audio, reciter, "mushaf");
      if (audio.current) {
        audio.current.src = source.src;
        await audio.current.play();
      }
    } catch {
      setPlaying(false);
      setError("تعذّر تشغيل التلاوة. تحقق من الاتصال.");
    }
  };

  const openTafsirForSelected = async () => {
    if (!data?.length) return;
    const item = data.find((a) => a.number === selected) ?? data[0]!;
    setTafsirAyah({ surah: item.surah, ayah: item.ayah, name: item.name });
    const cached = tafsirCache.current.get(item.surah);
    if (cached) {
      setTafsirText(cached[item.ayah] ?? "لا يوجد تفسير متاح.");
      return;
    }
    setTafsirLoading(true);
    setTafsirText("");
    try {
      const map = await fetchSurahTafsir(item.surah);
      tafsirCache.current.set(item.surah, map);
      setTafsirText(map[item.ayah] ?? "لا يوجد تفسير متاح.");
    } catch {
      setTafsirText("تعذّر تحميل التفسير. تأكد من الاتصال.");
    } finally {
      setTafsirLoading(false);
    }
  };

  return (
    <main className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <header className="flex items-center justify-between gap-2">
        <Link to="/quran" className="chip">
          → فهرس السور
        </Link>
        <h1 className="text-lg font-bold">المصحف الشريف</h1>
      </header>

      <div className="flex justify-center gap-2">
        <Link
          to="/quran/page/$page"
          params={{ page: param }}
          search={{}}
          data-active={mode !== "recite"}
          className="chip"
        >
          قراءة
        </Link>
        <Link
          to="/quran/page/$page"
          params={{ page: param }}
          search={{ mode: "recite" }}
          data-active={mode === "recite"}
          className="chip"
        >
          تسميع
        </Link>
      </div>

      <form
        className="flex items-center justify-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const n = Number(jump);
          if (Number.isInteger(n) && n >= 1 && n <= 604) {
            void navigate({
              to: "/quran/page/$page",
              params: { page: String(n) },
              search: mode ? { mode } : {},
            });
          }
        }}
      >
        <label htmlFor="mushaf-page" className="text-xs">
          صفحة
        </label>
        <input
          id="mushaf-page"
          type="number"
          min={1}
          max={604}
          value={jump}
          onChange={(e) => setJump(e.target.value)}
          className="w-20 rounded-xl border bg-card p-2 text-center"
        />
        <Button type="submit" variant="outline">
          انتقال
        </Button>
      </form>

      {data && valid && (
        <div className="flex flex-wrap justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const first = data[0]!;
              const added = toggleBookmark({
                id: makeBookmarkId(first.surah, undefined, page),
                surah: first.surah,
                page,
                name: first.name,
                textSnippet: withoutRepeatedBasmala(first.text, first.surah, first.ayah).slice(
                  0,
                  60,
                ),
              });
              setPageBookmarked(added);
              toast.success(added ? "حُفظت علامة الصفحة" : "أُزيلت العلامة");
            }}
          >
            <Bookmark className="size-4" />
            {pageBookmarked ? "صفحة محفوظة" : "حفظ الصفحة"}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const updated = updateKhatmaPage(page);
              setKhatmaPage(updated.currentPage);
              toast.success(`تقدّم الختمة: صفحة ${toAr(page)}`);
            }}
          >
            <BookmarkCheck className="size-4" />
            {khatmaPage === page ? "موضع الختمة" : "وصلت هنا"}
          </Button>

          {mode !== "recite" && (
            <>
              <Button variant="outline" size="sm" onClick={() => void openTafsirForSelected()}>
                <BookOpenText className="size-4" />
                التفسير
              </Button>
              <Link
                to="/assistant"
                search={{
                  mode: "explain",
                  context: `${(data.find((a) => a.number === selected) ?? data[0]!).name} - الآية ${(data.find((a) => a.number === selected) ?? data[0]!).ayah}: ${withoutRepeatedBasmala((data.find((a) => a.number === selected) ?? data[0]!).text, (data.find((a) => a.number === selected) ?? data[0]!).surah, (data.find((a) => a.number === selected) ?? data[0]!).ayah)}`,
                  prompt: `اشرح لي معنى هذه الآية من ${(data.find((a) => a.number === selected) ?? data[0]!).name}: «${withoutRepeatedBasmala((data.find((a) => a.number === selected) ?? data[0]!).text, (data.find((a) => a.number === selected) ?? data[0]!).surah, (data.find((a) => a.number === selected) ?? data[0]!).ayah)}»`,
                }}
                className="chip text-xs"
              >
                <Sparkles className="size-3.5" />
                تأمّل ذكي
              </Link>
              <div className="inline-flex items-center overflow-hidden rounded-full border border-border bg-card">
                <button
                  type="button"
                  aria-label="تصغير الخط"
                  onClick={() => setFontSize((s) => Math.max(18, s - 2))}
                  className="px-2.5 py-1 text-xs font-bold hover:bg-muted"
                >
                  أ-
                </button>
                <button
                  type="button"
                  aria-label="تكبير الخط"
                  onClick={() => setFontSize((s) => Math.min(40, s + 2))}
                  className="border-r border-border px-2.5 py-1 text-xs font-bold hover:bg-muted"
                >
                  أ+
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {!valid ? (
        <p role="alert">اختر صفحة من ١ إلى ٦٠٤.</p>
      ) : !data ? (
        <QueryState error={isError} retry={() => void refetch()} />
      ) : (
        <>
          {mode === "recite" ? (
            <div>
              <SelfRecitation
                key={`recite-${page}`}
                text={data.map((a) => withoutRepeatedBasmala(a.text, a.surah, a.ayah)).join(" ")}
                label={`تسميع متواصل · صفحة ${toAr(page)}`}
                onListen={() => {
                  const first = data[0];
                  if (first) void play(first);
                }}
              />
            </div>
          ) : (
            <article
              aria-label={`صفحة المصحف ${page}`}
              className="mushaf-paper rounded-2xl border-4 border-double border-gold/50 bg-card px-6 py-8 shadow-soft"
            >
              <div className="mb-6 flex justify-between border-b border-gold/30 pb-3 text-xs text-muted-foreground">
                <span>{data[0]?.name}</span>
                <span>مصحف المدينة · حفص</span>
              </div>
              <div
                style={{ fontSize: `${fontSize}px` }}
                className="font-quran text-center leading-[2.3]"
              >
                {data.map((a) => (
                  <span key={a.number}>
                    {a.ayah === 1 && (
                      <>
                        <span className="my-4 block rounded-xl border border-gold/40 bg-sand py-2 text-xl">
                          {a.name}
                        </span>
                        {a.surah !== 1 && a.surah !== 9 && (
                          <span className="mb-4 block text-2xl">
                            بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                          </span>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      aria-label={`استماع ${a.name} الآية ${a.ayah}`}
                      onClick={() => void play(a)}
                      className={`rounded-lg transition focus-visible:outline-2 focus-visible:outline-primary ${
                        selected === a.number ? "bg-mint text-primary" : ""
                      }`}
                    >
                      {withoutRepeatedBasmala(a.text, a.surah, a.ayah)}{" "}
                      <span className="whitespace-nowrap text-primary">۝{toAr(a.ayah)}</span>
                    </button>{" "}
                  </span>
                ))}
              </div>
              <p className="mt-8 text-center text-sm text-primary">﴿ {toAr(page)} ﴾</p>
            </article>
          )}
        </>
      )}

      {tafsirAyah && (
        <section className="rounded-2xl border border-primary/20 bg-card p-4 shadow-soft">
          <div className="mb-1 flex items-center justify-between">
            <p className="text-xs font-bold text-primary">
              التفسير الميسّر · {tafsirAyah.name} ({toAr(tafsirAyah.ayah)})
            </p>
            <button
              type="button"
              onClick={() => setTafsirAyah(null)}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              إغلاق
            </button>
          </div>
          {tafsirLoading ? (
            <p className="text-xs text-muted-foreground">جارٍ تحميل التفسير…</p>
          ) : (
            <p className="text-sm leading-7">{tafsirText}</p>
          )}
        </section>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {playing && (
        <Button variant="outline" onClick={() => audio.current?.pause()}>
          إيقاف التلاوة
        </Button>
      )}

      <nav aria-label="تقليب صفحات المصحف" className="flex justify-between">
        {page > 1 ? (
          <Link
            to="/quran/page/$page"
            params={{ page: String(page - 1) }}
            search={mode ? { mode } : {}}
            className="chip"
          >
            → الصفحة السابقة
          </Link>
        ) : (
          <span />
        )}
        {page < 604 ? (
          <Link
            to="/quran/page/$page"
            params={{ page: String(page + 1) }}
            search={mode ? { mode } : {}}
            className="chip"
          >
            الصفحة التالية ←
          </Link>
        ) : (
          <span />
        )}
      </nav>
      <audio
        ref={audio}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          const index = data?.findIndex((a) => a.number === selected) ?? -1;
          const next = index >= 0 ? data?.[index + 1] : undefined;
          if (next) void play(next);
          else setPlaying(false);
        }}
        onError={() => {
          setPlaying(false);
          setError("تعذّر تشغيل التلاوة.");
        }}
      />
    </main>
  );
}
