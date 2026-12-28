import { useNumberFormat } from "@/lib/number-format";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookHeart,
  BookOpen,
  Sun,
  ArrowUpLeft,
  CalendarHeart,
  Check,
  ImageDown,
  MapPin,
  Pause,
  Play,
  Settings,
  Share2,
  Sparkle,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import {
  computeTimings,
  fetchAyahOfDay,
  getInitialCoords,
  readCalcMethod,
  readPrayerOffset,
  type Coords,
} from "@/lib/islam";
import { CITIES } from "@/lib/cities";
import { prayerDate } from "@/lib/islam";
import { nextPrayer } from "@/lib/display-helpers";
import { useStored } from "@/lib/use-stored";
import { QueryState } from "@/components/QueryState";
import { LocationPicker } from "@/components/LocationPicker";
import { ayahSource, isAyahBundled, useReciter } from "@/lib/quran-audio";
import { shareAyahImageCard } from "@/lib/ayah-card";
import {
  DEFAULT_KHATMA,
  khatmaPercent,
  onKhatmaUpdated,
  readKhatma,
  TOTAL_QURAN_PAGES,
  type KhatmaPlan,
} from "@/lib/khatma";
import {
  countCompletedHabits,
  DAILY_HABITS,
  EMPTY_DAILY_HABITS,
  getSunnahTipOfDay,
  onDailyHabitsUpdated,
  readDailyHabits,
  toggleDailyHabit,
  type DailyHabitKey,
} from "@/lib/daily-tracker";
import { playRecitationChime } from "@/lib/tap-feedback";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "سكينة — مواقيت الصلاة والقرآن والأذكار" },
      {
        name: "description",
        content: "مواقيت الصلاة حسب مدينتك، آية اليوم، المصحف كاملاً، القبلة، الأذكار والسبحة.",
      },
      { property: "og:title", content: "سكينة — مواقيت الصلاة والقرآن والأذكار" },
      { property: "og:description", content: "القرآن ومواقيت الصلاة والقبلة والأذكار." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function useClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);
  return now;
}

function Index() {
  const { formatNumber: toAr } = useNumberFormat();
  const now = useClock();
  const queryClient = useQueryClient();
  const [name] = useStored("name", "");
  const [wird] = useStored<{ surah: number; name: string; ayah: number; total: number } | null>(
    "wird",
    null,
  );
  const [khatma, setKhatma] = useState<KhatmaPlan>(DEFAULT_KHATMA);
  const [habits, setHabits] = useState<Record<DailyHabitKey, boolean>>(EMPTY_DAILY_HABITS);
  const [reciter] = useReciter();
  const [coords, setCoords] = useState<Coords>(() => {
    const city = CITIES[0]!;
    return {
      lat: city.lat,
      lng: city.lng,
      city: city.name,
      method: city.method,
      source: "default",
    };
  });
  const [method, setMethod] = useState<Coords["method"]>("UmmAlQura");
  const [prayerOffset, setPrayerOffset] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [offline, setOffline] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const syncPrayerSettings = () => {
      setCoords(getInitialCoords());
      setMethod(readCalcMethod());
      setPrayerOffset(readPrayerOffset());
    };
    syncPrayerSettings();
    const syncKhatma = () => setKhatma(readKhatma());
    const syncHabits = () => setHabits(readDailyHabits());
    syncKhatma();
    syncHabits();
    const offK = onKhatmaUpdated(syncKhatma);
    const offH = onDailyHabitsUpdated(syncHabits);
    const syncNet = () => setOffline(!navigator.onLine);
    syncNet();
    window.addEventListener("sakina:prayer-settings", syncPrayerSettings);
    window.addEventListener("online", syncNet);
    window.addEventListener("offline", syncNet);
    return () => {
      offK();
      offH();
      window.removeEventListener("sakina:prayer-settings", syncPrayerSettings);
      window.removeEventListener("online", syncNet);
      window.removeEventListener("offline", syncNet);
    };
  }, []);

  const dayKey = now ? prayerDate(coords, now).toDateString() : "ssr";
  const timings = useMemo(
    () => (now ? computeTimings(coords, now, method) : null),
    // Recompute when location, calculation method, manual offset, or calendar day changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [coords.lat, coords.lng, method, prayerOffset, dayKey],
  );

  const ayah = useQuery({
    queryKey: ["ayah-day", reciter],
    queryFn: () => fetchAyahOfDay(reciter),
    staleTime: 1000 * 60 * 30,
  });

  const times = timings?.times ?? [];
  const { index: idx, remaining } =
    now && times.length
      ? nextPrayer(times, now, timings?.tomorrowFajr)
      : { index: 0, remaining: 0 };
  const hh = Math.floor(remaining / 3600);
  const mm = Math.floor((remaining % 3600) / 60);
  const ss = remaining % 60;
  const pad = (n: number) => toAr(String(n).padStart(2, "0"));
  const greeting = now && now.getHours() < 12 ? "صباح الخير" : "السلام عليكم";
  const sunnahTip = now ? getSunnahTipOfDay(now) : null;
  const completedHabits = countCompletedHabits(habits);

  const shareAyah = async () => {
    if (!ayah.data) return;
    const text = `${ayah.data.text} ﴿${ayah.data.numberInSurah}﴾ — ${ayah.data.surah.name}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        toast.success("تم نسخ الآية");
      }
    } catch {
      /* cancelled */
    }
  };

  const shareAyahCard = async () => {
    if (!ayah.data) return;
    try {
      const outcome = await shareAyahImageCard({
        text: ayah.data.text,
        surahName: ayah.data.surah.name,
        ayahNumber: ayah.data.numberInSurah,
      });
      if (outcome !== "cancelled")
        toast.success(outcome === "shared" ? "تمت مشاركة البطاقة" : "بدأ تنزيل بطاقة الآية");
    } catch {
      toast.error("تعذّر إنشاء بطاقة الآية حالياً");
    }
  };

  const toggleAyahAudio = async () => {
    const a = audio.current;
    if (!a || !ayah.data) return;
    if (playing) {
      a.pause();
      return;
    }
    const surahNum = ayah.data.surah.number;
    if (!navigator.onLine && !isAyahBundled(surahNum, ayah.data.numberInSurah, reciter)) {
      toast.error("لا يوجد اتصال، التلاوة تحتاج اتصالاً بالإنترنت");
      return;
    }
    playRecitationChime();
    try {
      const { src } = await ayahSource(
        surahNum,
        ayah.data.numberInSurah,
        ayah.data.audio,
        reciter,
        "ayah-day",
      );
      if (a.src !== src) a.src = src;
      await a.play();
    } catch {
      setPlaying(false);
      toast.error("تعذّر تشغيل التلاوة حالياً");
    }
  };

  const handleLocationChange = (next: Coords) => {
    setCoords(next);
    setMethod(readCalcMethod());
    void queryClient.invalidateQueries({ queryKey: ["coords"] });
  };

  return (
    <main className="home-screen mx-auto max-w-md space-y-5 px-5 py-6">
      <header className="home-header grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <p className="home-hijri rounded-full bg-card px-3 py-1.5 text-xs">
          {timings ? toAr(timings.hijri) : "…"}
        </p>
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/account"
            aria-label="الإعدادات"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground shadow-soft transition active:scale-95"
          >
            {(name || "س")[0]}
          </Link>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{greeting}</p>
            <Link to="/account" className="block truncate font-quran text-2xl font-bold">
              {name || "سكينة"}
            </Link>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {offline && (
            <span
              title="وضع عدم الاتصال"
              className="inline-flex items-center gap-1 rounded-full bg-mint px-2.5 py-1 text-[11px] font-medium text-primary"
            >
              <WifiOff className="size-3.5" />
            </span>
          )}
          <Link
            to="/assistant"
            aria-label="رفيق سكينة AI"
            className="home-ai flex size-9 shrink-0 items-center justify-center rounded-full bg-card text-primary shadow-soft transition active:scale-95"
          >
            <Sparkles className="size-4" />
          </Link>
          <Link
            to="/account"
            aria-label="إعدادات التطبيق"
            className="flex size-9 items-center justify-center rounded-full bg-card text-muted-foreground shadow-soft transition active:scale-95"
          >
            <Settings className="size-4" />
          </Link>
        </div>
      </header>

      <section className="prayer-hero bg-night-gradient relative overflow-hidden rounded-3xl p-6 text-night-foreground shadow-soft">
        <div className="prayer-topline flex items-center justify-between gap-2">
          <p className="text-sm opacity-80">الصلاة القادمة</p>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="inline-flex items-center gap-1 rounded-full bg-night-foreground/15 px-3 py-1 text-xs font-medium transition hover:bg-night-foreground/25"
          >
            <MapPin className="size-3.5" />
            <span>{coords.city}</span>
          </button>
        </div>

        {times.length ? (
          <>
            <div className="prayer-main mt-2 flex items-end justify-between gap-2">
              <div>
                <p className="font-quran text-5xl font-bold sm:text-6xl">{times[idx]!.name}</p>
                <p
                  className="prayer-countdown mt-2 text-lg font-medium tabular-nums opacity-80 sm:text-xl"
                  dir="ltr"
                >
                  {pad(hh)}:{pad(mm)}:{pad(ss)}
                </p>
              </div>
              <div className="prayer-time">
                <p className="text-3xl font-semibold tabular-nums sm:text-4xl">
                  {toAr(times[idx]!.time)}
                </p>
              </div>
            </div>
            <div className="prayer-schedule mt-5 grid grid-cols-5 gap-1.5 sm:gap-2">
              {times.map((p, i) => (
                <div
                  key={p.key}
                  className={`rounded-2xl py-2.5 text-center text-xs sm:text-sm ${
                    i === idx
                      ? "bg-gold font-semibold text-gold-foreground"
                      : "bg-night-foreground/15"
                  }`}
                >
                  <p>{p.name}</p>
                  <p className="mt-1 text-sm font-bold tabular-nums sm:text-base">{toAr(p.time)}</p>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="py-10 text-center text-sm opacity-80">جارٍ تجهيز المواقيت…</p>
        )}
      </section>

      <section className="daily-ayah rounded-3xl border border-primary/15 bg-card p-6 shadow-soft">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">آية اليوم</h2>
          {ayah.data && (
            <div className="flex gap-2">
              <button
                aria-label="حفظ أو مشاركة كبطاقة"
                onClick={() => void shareAyahCard()}
                className="ayah-action flex size-10 items-center justify-center rounded-full bg-card text-primary shadow-soft transition active:scale-90"
              >
                <ImageDown className="size-4" />
              </button>
              <button
                aria-label="مشاركة الآية"
                onClick={() => void shareAyah()}
                className="ayah-action flex size-10 items-center justify-center rounded-full bg-card text-primary shadow-soft transition active:scale-90"
              >
                <Share2 className="size-4" />
              </button>
              <button
                aria-label={playing ? "إيقاف التلاوة" : "استماع للآية"}
                onClick={() => void toggleAyahAudio()}
                className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-soft transition active:scale-90"
              >
                {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
              </button>
            </div>
          )}
        </div>
        {ayah.data ? (
          <>
            <p className="ayah-text font-quran mt-5 text-right text-2xl leading-loose">
              {ayah.data.text} ﴿{toAr(ayah.data.numberInSurah)}﴾
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Link
                to="/quran/$id"
                params={{ id: String(ayah.data.surah.number) }}
                className="chip text-xs"
              >
                {ayah.data.surah.name} ←
              </Link>
              <Link
                to="/assistant"
                search={{
                  mode: "explain",
                  context: `${ayah.data.surah.name} - الآية ${ayah.data.numberInSurah}: ${ayah.data.text}`,
                  prompt: `اشرح لي معنى هذه الآية من ${ayah.data.surah.name}: «${ayah.data.text}»`,
                }}
                className="chip text-xs"
              >
                <Sparkles className="size-3.5" />
                تأمّل ذكي
              </Link>
            </div>
            <audio
              ref={audio}
              preload="none"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => setPlaying(false)}
            />
          </>
        ) : (
          <QueryState error={ayah.isError} retry={() => void ayah.refetch()} />
        )}
      </section>

      {sunnahTip && (
        <Link
          to={sunnahTip.href}
          className="flex items-center gap-3 rounded-2xl border border-primary/20 bg-card p-4 shadow-soft transition active:scale-[0.99]"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-mint text-primary">
            <CalendarHeart className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">{sunnahTip.title}</p>
            <p className="truncate text-xs text-muted-foreground">{sunnahTip.subtitle}</p>
          </div>
        </Link>
      )}

      <div className="daily-journey-heading">
        <h2>رحلتك اليومية</h2>
        <span>خطوات صغيرة، أجر عظيم</span>
      </div>
      <div className="daily-journey grid grid-cols-2 gap-3.5">
        <Link to="/adhkar" className="tile bg-sand">
          <span className="journey-icon">
            <Sun className="size-5" />
          </span>
          <p className="text-xs text-muted-foreground">الأذكار</p>
          <p className="mt-1 font-semibold">
            {now && now.getHours() < 15 ? "أذكار الصباح" : "أذكار المساء"}
          </p>
          <p className="mt-4 flex items-center justify-between text-xs font-semibold text-primary">
            ابدأ الآن <ArrowUpLeft className="size-4" />
          </p>
        </Link>
        {khatma.active ? (
          <Link
            to="/quran/page/$page"
            params={{ page: String(khatma.currentPage) }}
            className="tile bg-card"
          >
            <span className="journey-icon">
              <BookOpen className="size-5" />
            </span>
            <p className="text-xs text-muted-foreground">ختمتي</p>
            <p className="mt-1 truncate font-semibold">صفحة {toAr(khatma.currentPage)}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {toAr(khatmaPercent(khatma.currentPage))}٪ من {toAr(TOTAL_QURAN_PAGES)}
            </p>
            <div className="mt-3 h-2 rounded-full bg-muted">
              <div
                className="h-2 rounded-full bg-accent"
                style={{ width: `${khatmaPercent(khatma.currentPage)}%` }}
              />
            </div>
          </Link>
        ) : (
          <Link
            to={wird ? "/quran/$id" : "/quran"}
            params={{ id: String(wird?.surah ?? 1) }}
            className="tile bg-card"
          >
            <span className="journey-icon">
              <BookOpen className="size-5" />
            </span>
            <p className="text-xs text-muted-foreground">وردي اليوم</p>
            <p className="mt-1 truncate font-semibold">{wird ? wird.name : "ابدأ ختمة"}</p>
            {wird && (
              <p className="mt-1 text-xs text-muted-foreground">
                الآية {toAr(wird.ayah)} من {toAr(wird.total)}
              </p>
            )}
            <div className="mt-3 h-2 rounded-full bg-muted">
              <div
                className="h-2 rounded-full bg-accent"
                style={{ width: `${wird ? Math.min(100, (wird.ayah / wird.total) * 100) : 0}%` }}
              />
            </div>
          </Link>
        )}
      </div>

      <section className="rounded-3xl border border-border bg-card p-4 shadow-soft">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">متابعة يومي</h2>
          <span className="text-xs font-semibold text-primary">
            {toAr(completedHabits)} / {toAr(DAILY_HABITS.length)}
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-1.5 rounded-full bg-primary transition-all"
            style={{ width: `${Math.round((completedHabits / DAILY_HABITS.length) * 100)}%` }}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {DAILY_HABITS.map((h) => {
            const done = habits[h.key];
            return (
              <button
                key={h.key}
                type="button"
                aria-pressed={done}
                onClick={() => setHabits(toggleDailyHabit(h.key))}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition active:scale-95 ${
                  done
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-foreground"
                }`}
              >
                {done && <Check className="size-3" />}
                {h.label}
              </button>
            );
          })}
        </div>
      </section>

      <Link
        to="/assistant"
        className="flex items-center gap-3.5 rounded-3xl bg-night-gradient p-5 text-night-foreground shadow-soft transition active:scale-[0.99]"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gold/20 text-gold">
          <Sparkles className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold">رفيق سكينة الذكي</p>
          <p className="text-xs opacity-80">تفسير ميسّر، أدعية، وخطط حفظ</p>
        </div>
        <span className="text-xs font-semibold text-gold">اسأل ←</span>
      </Link>

      <Link to="/tasbih" className="tile bg-rose p-5">
        <p className="text-xs text-muted-foreground">السبحة الإلكترونية</p>
        <p className="mt-1 font-semibold">سبّح واحفظ عدّاداتك</p>
      </Link>

      <div className="grid grid-cols-2 gap-3.5">
        <Link to="/names" className="tile bg-card">
          <span className="icon-badge bg-secondary">
            <Sparkle className="size-5" />
          </span>
          <p className="mt-3 font-semibold">أسماء الله الحسنى</p>
          <p className="mt-1 text-xs text-muted-foreground">{toAr(99)} اسماً</p>
        </Link>
        <Link to="/duas" className="tile bg-mint">
          <span className="icon-badge">
            <BookHeart className="size-5" />
          </span>
          <p className="mt-3 font-semibold">أدعية مختارة</p>
          <p className="mt-1 text-xs text-muted-foreground">من القرآن والسنة</p>
        </Link>
      </div>

      <LocationPicker
        open={pickerOpen}
        currentCity={coords.city}
        onClose={() => setPickerOpen(false)}
        onSelect={handleLocationChange}
      />
    </main>
  );
}
