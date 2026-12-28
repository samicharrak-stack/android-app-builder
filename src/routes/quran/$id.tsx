import { useNumberFormat } from "@/lib/number-format";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  BookmarkCheck,
  BookOpenText,
  ChevronLeft,
  ChevronRight,
  ImageDown,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { fetchSurah } from "@/lib/islam";
import { useStored } from "@/lib/use-stored";
import { withoutRepeatedBasmala } from "@/lib/quran-text";
import { RECITERS } from "@/lib/quran-data";
import { surahStartPage } from "@/lib/mushaf";
import { ayahSource, isAyahBundled, useReciter } from "@/lib/quran-audio";
import { shareAyahImageCard } from "@/lib/ayah-card";
import {
  makeBookmarkId,
  onReadingUpdated,
  readBookmarks,
  saveLastRead,
  toggleBookmark,
} from "@/lib/reading-bookmarks";
import { fetchSurahTafsir, type TafsirMap } from "@/lib/tafsir";
import { playRecitationChime } from "@/lib/tap-feedback";
import { Button } from "@/components/ui/button";
import { QueryState } from "@/components/QueryState";

export const Route = createFileRoute("/quran/$id")({
  head: () => ({
    meta: [
      { title: "قراءة السورة — سكينة" },
      { name: "description", content: "اقرأ السورة واستمع إليها مع التفسير والعلامات المرجعية." },
      { property: "og:title", content: "قراءة السورة — سكينة" },
      { property: "og:description", content: "قراءة واستماع وتفسير وحفظ موضع الورد." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Reader,
});

type Wird = { surah: number; name: string; ayah: number; total: number } | null;

function Reader() {
  const { formatNumber: toAr } = useNumberFormat();
  const { id } = Route.useParams();
  const n = Number(id);
  const [reciter, setReciter] = useReciter();
  const { data, isError, refetch } = useQuery({
    queryKey: ["surah", n, reciter],
    queryFn: () => fetchSurah(n, reciter),
    staleTime: Infinity,
  });
  const [wird, setWird] = useStored<Wird>("wird", null);
  const [fontSize, setFontSize] = useStored<number>("quran-font-size", 24);
  const [current, setCurrent] = useState<number | null>(null);
  const [paused, setPaused] = useState(true);
  const [playingOffline, setPlayingOffline] = useState(false);
  const [audioErr, setAudioErr] = useState("");
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(() => new Set());
  const [openTafsirAyah, setOpenTafsirAyah] = useState<number | null>(null);
  const [tafsir, setTafsir] = useState<TafsirMap | null>(null);
  const [tafsirLoading, setTafsirLoading] = useState(false);
  const [tafsirErr, setTafsirErr] = useState("");
  const audio = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const sync = () => setBookmarkedIds(new Set(readBookmarks().map((b) => b.id)));
    sync();
    return onReadingUpdated(sync);
  }, []);

  // Auto-save last read position whenever surah loads
  useEffect(() => {
    if (!data) return;
    saveLastRead({ surah: n, page: surahStartPage(n), name: data.name });
  }, [n, data]);

  // Reset playback and tafsir cleanly whenever user switches surah or reciter.
  useEffect(() => {
    const a = audio.current;
    if (a) {
      a.pause();
      a.removeAttribute("src");
      a.load();
    }
    setCurrent(null);
    setPaused(true);
    setAudioErr("");
  }, [n, reciter]);

  useEffect(() => {
    setOpenTafsirAyah(null);
    setTafsir(null);
    setTafsirErr("");
  }, [n]);

  // Keep screen awake while reading on supported phones.
  useEffect(() => {
    type Lock = { release: () => Promise<void> };
    const wl = (navigator as unknown as { wakeLock?: { request: (t: "screen") => Promise<Lock> } })
      .wakeLock;
    if (!wl) return;
    let lock: Lock | null = null;
    const acquire = () => {
      if (document.visibilityState === "visible")
        wl.request("screen")
          .then((l) => {
            lock = l;
          })
          .catch(() => {});
    };
    acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      document.removeEventListener("visibilitychange", acquire);
      void lock?.release().catch(() => {});
    };
  }, []);

  const stop = () => {
    const a = audio.current;
    if (a) {
      a.pause();
      a.currentTime = 0;
    }
    setCurrent(null);
    setPaused(true);
  };

  const play = (i: number, userInitiated = true) => {
    if (!data) return;
    const ayah = data.ayahs[i];
    const a = audio.current;
    if (!a || !ayah) return;
    setAudioErr("");

    if (!navigator.onLine && !isAyahBundled(n, ayah.numberInSurah, reciter)) {
      setAudioErr("لا يوجد اتصال. جزء عمّ والفاتحة ومختارات البنا متاحة دون إنترنت.");
      setCurrent(null);
      return;
    }
    if (userInitiated) playRecitationChime();
    setCurrent(i);
    void ayahSource(n, ayah.numberInSurah, ayah.audio, reciter, "surah")
      .then(({ src, offline }) => {
        setPlayingOffline(offline);
        a.src = src;
        return a.play();
      })
      .catch(() => {
        setCurrent(null);
        setPaused(true);
        setAudioErr("تعذّر تشغيل التلاوة. تأكد من الاتصال أو حمّل السورة أولاً.");
      });
  };

  const togglePlay = () => {
    const a = audio.current;
    if (current === null) play(0);
    else if (a?.paused) {
      playRecitationChime();
      void a.play().catch(() => setCurrent(null));
    } else a?.pause();
  };

  const toggleTafsir = async (ayahNum: number) => {
    if (openTafsirAyah === ayahNum) {
      setOpenTafsirAyah(null);
      return;
    }
    setOpenTafsirAyah(ayahNum);
    if (tafsir) return;
    setTafsirLoading(true);
    setTafsirErr("");
    try {
      const map = await fetchSurahTafsir(n);
      setTafsir(map);
    } catch {
      setTafsirErr("تعذّر تحميل التفسير الميسّر. تأكد من الاتصال.");
    } finally {
      setTafsirLoading(false);
    }
  };

  const savedAyah = wird?.surah === n ? wird.ayah : null;

  return (
    <main className={`mx-auto max-w-md px-4 py-6 ${current !== null ? "pb-24" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <Link to="/quran" className="chip">
          → السور
        </Link>
        {data && (
          <Button
            onClick={togglePlay}
            className="rounded-full px-5 shadow-press transition active:scale-95"
          >
            {current === null ? (
              <>
                <Play className="size-4" />
                استمع للسورة
              </>
            ) : paused ? (
              <>
                <Play className="size-4" />
                متابعة
              </>
            ) : (
              <>
                <Pause className="size-4" />
                إيقاف مؤقت
              </>
            )}
          </Button>
        )}
      </div>

      <div className="bg-splash mt-4 rounded-3xl p-6 text-center text-primary-foreground shadow-soft">
        <h1 className="font-quran text-4xl">{data?.name ?? "…"}</h1>
        {data && <p className="mt-1 text-xs opacity-85">{toAr(data.ayahs.length)} آية</p>}
      </div>

      {data && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Link
            to="/quran/page/$page"
            params={{ page: String(surahStartPage(n)) }}
            className="chip text-xs"
          >
            صفحات المصحف
          </Link>
          <Link
            to="/quran/page/$page"
            params={{ page: String(surahStartPage(n)) }}
            search={{ mode: "recite" }}
            className="chip text-xs"
          >
            تسميع
          </Link>
          <select
            aria-label="اختيار القارئ"
            value={reciter}
            onChange={(e) => setReciter(e.target.value)}
            className="chip max-w-[200px] truncate text-xs outline-none"
          >
            {RECITERS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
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
              onClick={() => setFontSize((s) => Math.min(36, s + 2))}
              className="border-r border-border px-2.5 py-1 text-xs font-bold hover:bg-muted"
            >
              أ+
            </button>
          </div>
        </div>
      )}

      {audioErr && (
        <p
          role="alert"
          className="mt-3 rounded-2xl bg-destructive/10 px-4 py-2.5 text-center text-xs font-medium text-destructive"
        >
          {audioErr}
        </p>
      )}

      {n !== 1 && n !== 9 && data && (
        <p className="font-quran mt-6 text-center text-2xl">
          بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
        </p>
      )}

      {!data && <QueryState error={isError} retry={() => void refetch()} />}

      <div className="mt-4 space-y-2.5">
        {data?.ayahs.map((a, i) => {
          const isSaved = savedAyah === a.numberInSurah;
          const bmId = makeBookmarkId(n, a.numberInSurah);
          const isMarked = bookmarkedIds.has(bmId);
          const cleanText = withoutRepeatedBasmala(a.text, n, a.numberInSurah);
          const tafsirOpen = openTafsirAyah === a.numberInSurah;

          return (
            <div
              key={a.number}
              className={`rounded-2xl p-4 shadow-soft transition ${
                current === i ? "bg-mint ring-2 ring-primary/40" : isSaved ? "bg-sand" : "bg-card"
              }`}
            >
              <p
                onClick={() => play(i)}
                style={{ fontSize: `${fontSize}px` }}
                className="font-quran cursor-pointer leading-[2.25]"
              >
                {cleanText} <span className="text-primary">﴿{toAr(a.numberInSurah)}﴾</span>
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setWird({
                        surah: n,
                        name: data.name,
                        ayah: a.numberInSurah,
                        total: data.ayahs.length,
                      });
                      saveLastRead({
                        surah: n,
                        ayah: a.numberInSurah,
                        page: surahStartPage(n),
                        name: data.name,
                      });
                      toast.success(`تم حفظ الموضع عند الآية ${toAr(a.numberInSurah)}`);
                    }}
                    data-active={isSaved}
                    className="chip h-auto py-1.5 text-xs"
                  >
                    <BookmarkCheck className="size-3.5" />
                    {isSaved ? "موضعك الحالي" : "توقفت هنا"}
                  </Button>

                  <Button
                    variant="ghost"
                    onClick={() => {
                      const added = toggleBookmark({
                        id: bmId,
                        surah: n,
                        ayah: a.numberInSurah,
                        page: surahStartPage(n),
                        name: data.name,
                        textSnippet: cleanText.slice(0, 70),
                      });
                      toast.success(added ? "أُضيفت علامة مرجعية" : "أُزيلت العلامة");
                    }}
                    data-active={isMarked}
                    className="chip h-auto py-1.5 text-xs"
                  >
                    <Bookmark className="size-3.5" />
                    {isMarked ? "محفوظة" : "علامة"}
                  </Button>

                  <Button
                    variant="ghost"
                    onClick={() => void toggleTafsir(a.numberInSurah)}
                    data-active={tafsirOpen}
                    className="chip h-auto py-1.5 text-xs"
                  >
                    <BookOpenText className="size-3.5" />
                    التفسير
                  </Button>

                  <Link
                    to="/assistant"
                    search={{
                      mode: "explain",
                      context: `${data.name} - الآية ${a.numberInSurah}: ${cleanText}`,
                      prompt: `اشرح لي معنى هذه الآية من ${data.name}: «${cleanText}»`,
                    }}
                    className="chip h-auto py-1.5 text-xs"
                  >
                    <Sparkles className="size-3.5" />
                    تأمّل
                  </Link>

                  <Button
                    variant="ghost"
                    onClick={() => {
                      void shareAyahImageCard({
                        text: cleanText,
                        surahName: data.name,
                        ayahNumber: a.numberInSurah,
                      })
                        .then((outcome) => {
                          if (outcome !== "cancelled")
                            toast.success(
                              outcome === "shared" ? "تمت مشاركة البطاقة" : "بدأ تنزيل بطاقة الآية",
                            );
                        })
                        .catch(() => toast.error("تعذّر إنشاء البطاقة حالياً"));
                    }}
                    className="chip h-auto py-1.5 text-xs"
                  >
                    <ImageDown className="size-3.5" />
                    صورة
                  </Button>
                </div>

                <button
                  type="button"
                  onClick={() => play(i)}
                  aria-label={`استماع للآية ${a.numberInSurah}`}
                  className="flex size-8 items-center justify-center rounded-full bg-secondary text-primary transition active:scale-90"
                >
                  {current === i && !paused ? (
                    <Pause className="size-3.5" />
                  ) : (
                    <Play className="size-3.5" />
                  )}
                </button>
              </div>

              {tafsirOpen && (
                <div className="mt-3 rounded-xl border border-primary/15 bg-background/80 p-3 text-sm leading-7 text-foreground">
                  <p className="mb-1 text-xs font-semibold text-primary">التفسير الميسّر</p>
                  {tafsirLoading ? (
                    <p className="text-xs text-muted-foreground">جارٍ تحميل التفسير…</p>
                  ) : tafsirErr ? (
                    <p className="text-xs text-destructive">{tafsirErr}</p>
                  ) : (
                    <p>{tafsir?.[a.numberInSurah] ?? "لا يوجد تفسير متاح لهذه الآية."}</p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {data && (
        <div className="mt-6 flex items-center justify-between gap-2">
          {n > 1 ? (
            <Link to="/quran/$id" params={{ id: String(n - 1) }} className="chip text-xs">
              <ChevronRight className="size-4" />
              السورة السابقة
            </Link>
          ) : (
            <span />
          )}
          {n < 114 ? (
            <Link to="/quran/$id" params={{ id: String(n + 1) }} className="chip text-xs">
              السورة التالية
              <ChevronLeft className="size-4" />
            </Link>
          ) : (
            <span />
          )}
        </div>
      )}

      {current !== null && data && (
        <section
          aria-label="مشغّل التلاوة"
          className="recitation-dock fixed inset-x-0 z-40 px-3 animate-in fade-in slide-in-from-bottom-2 motion-reduce:animate-none"
        >
          <div className="glass-bar mx-auto flex min-h-16 max-w-md items-center justify-between gap-2 rounded-2xl px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-xs font-bold">
                {data.name} · الآية {toAr(current + 1)}
              </p>
              <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                {playingOffline && <WifiOff className="size-3 text-primary" />}
                {playingOffline ? "دون إنترنت" : "بث مباشر"}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                disabled={current <= 0}
                onClick={() => play(current - 1)}
                title="الآية السابقة"
                aria-label="الآية السابقة"
                className="size-8 rounded-full text-foreground disabled:opacity-35"
              >
                <SkipForward className="size-4" />
              </Button>
              <Button
                size="icon"
                onClick={togglePlay}
                title={paused ? "تشغيل" : "إيقاف مؤقت"}
                aria-label={paused ? "تشغيل" : "إيقاف مؤقت"}
                className="size-9 rounded-full"
              >
                {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                disabled={current + 1 >= data.ayahs.length}
                onClick={() => play(current + 1)}
                title="الآية التالية"
                aria-label="الآية التالية"
                className="size-8 rounded-full text-foreground disabled:opacity-35"
              >
                <SkipBack className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={stop}
                title="إيقاف"
                aria-label="إيقاف"
                className="size-8 rounded-full text-muted-foreground"
              >
                <Square className="size-3.5" />
              </Button>
            </div>
          </div>
        </section>
      )}

      <audio
        ref={audio}
        onPlay={() => setPaused(false)}
        onPause={() => setPaused(true)}
        onEnded={() => {
          if (data && current !== null && current + 1 < data.ayahs.length) play(current + 1, false);
          else {
            setCurrent(null);
            setPaused(true);
          }
        }}
      />
    </main>
  );
}
