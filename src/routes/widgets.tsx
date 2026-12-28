import { useNumberFormat } from "@/lib/number-format";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, BellRing, Check, Grid2X2, Moon, Sun } from "lucide-react";
import { computeTimings, getInitialCoords, readCalcMethod } from "@/lib/islam";
import { nextPrayer } from "@/lib/display-helpers";
import { readKhatma } from "@/lib/khatma";
import { Button } from "@/components/ui/button";
import { widgetContent, widgetPrayerSlots } from "@/lib/widget-preview";

export const Route = createFileRoute("/widgets")({
  head: () => ({
    meta: [
      { title: "ودجت سكينة — لحظات من الطمأنينة" },
      {
        name: "description",
        content: "معاينة ودجت سكينة للتاريخ الهجري ومواقيت الصلاة والآيات والأذكار والختمة.",
      },
      { property: "og:title", content: "ودجت سكينة" },
      { property: "og:description", content: "تفاصيل صغيرة، طمأنينة كل يوم." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Widgets,
});

function Widgets() {
  const { formatNumber: toAr } = useNumberFormat();
  const [now, setNow] = useState<Date | null>(null);
  const [compact, setCompact] = useState(false);
  const [contentOffset, setContentOffset] = useState(0);
  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const coords = now ? getInitialCoords() : null;
  const timing = now && coords ? computeTimings(coords, now, readCalcMethod()) : null;
  const upcoming = now && timing ? nextPrayer(timing.times, now, timing.tomorrowFajr) : null;
  const next = timing?.times[upcoming?.index ?? 0];
  const minutes = toAr(Math.ceil((upcoming?.remaining ?? 0) / 60));
  const weekday = now ? new Intl.DateTimeFormat("ar", { weekday: "long" }).format(now) : "…";
  const day = now ? toAr(new Intl.DateTimeFormat("ar", { day: "numeric" }).format(now)) : "…";
  const hijri = now
    ? toAr(
        new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", {
          day: "numeric",
          month: "long",
        }).format(now),
      )
    : "…";
  const khatma = now ? readKhatma() : null;
  const content = now ? widgetContent(now, contentOffset) : null;
  const slots = timing ? widgetPrayerSlots(timing.times, upcoming?.index ?? 0) : [];
  const previous = slots[0]?.at ?? 0;
  const previousAt = now && previous > now.getTime() ? previous - 86400000 : previous;
  const targetAt = now ? now.getTime() + (upcoming?.remaining ?? 0) * 1000 : 0;
  const progress =
    now && targetAt > previousAt
      ? Math.max(
          5,
          Math.min(95, Math.round(((now.getTime() - previousAt) / (targetAt - previousAt)) * 100)),
        )
      : 0;
  const gregMonth = now ? new Intl.DateTimeFormat("ar", { month: "long" }).format(now) : "…";
  const hijriDay = now
    ? toAr(new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", { day: "numeric" }).format(now))
    : "…";
  const hijriMonth = now
    ? new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", { month: "long" }).format(now)
    : "…";
  return (
    <main className="widget-page mx-auto max-w-4xl px-5 py-7">
      <header className="flex items-center justify-between">
        <Link
          to="/account"
          aria-label="العودة للإعدادات"
          className="flex items-center gap-2 rounded-full border bg-card px-4 py-3 text-xs"
        >
          <ArrowRight className="size-4" />
          الإعدادات
        </Link>
        <span className="flex items-center gap-2 text-sm font-semibold text-primary">
          <Grid2X2 className="size-4" /> سكينة
        </span>
      </header>
      <div className="mb-7 mt-8 text-center">
        <p className="text-xs font-medium text-primary">طمأنينة على شاشتك</p>
        <h1 className="mt-2 font-quran text-4xl font-bold">ودجت سكينة</h1>
        <p className="mt-3 text-sm text-muted-foreground">تفاصيل صغيرة، تُبقي قلبك قريبًا.</p>
        <p className="mt-2 text-xs text-muted-foreground">
          {toAr(9)} أدوات فعلية بخط عربي أصيل وزخارف هندسية وصور هادئة.
        </p>
      </div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          معاينة التصميم · {coords?.city ?? "جارٍ التجهيز"}
        </p>
        <Button
          size="sm"
          variant="outline"
          aria-pressed={compact}
          onClick={() => setCompact(!compact)}
        >
          {" "}
          {compact ? "عرض مريح" : "عرض مصغّر"}
        </Button>
      </div>
      <section
        aria-label="معاينة الودجت"
        className={`widget-showcase ${compact ? "is-compact" : ""}`}
      >
        <article className="widget-sample widget-sample-prayer">
          <div className="flex items-center justify-between gap-2">
            <span className="widget-date-chip">
              {weekday}
              <br />
              <small>{hijri}</small>
            </span>
            <div>
              <p className="widget-caption">صلاة {next?.name ?? "…"} بعد</p>
              <p className="text-lg font-semibold">{minutes} دقيقة</p>
            </div>
          </div>
          <div className="widget-progress">
            <span style={{ width: `${progress}%` }} />
          </div>
          <div className="flex justify-between gap-1">
            {slots.map(
              (p, i) =>
                p && (
                  <div key={p.key} className={`text-center ${i === 1 ? "widget-slot-next" : ""}`}>
                    <p className="text-xs" dir="ltr">
                      {toAr(p.time)}
                    </p>
                    <p className="widget-caption">{p.name}</p>
                  </div>
                ),
            )}
          </div>
        </article>
        <article className="widget-sample widget-sample-date">
          <p className="font-quran text-3xl font-bold">{weekday}</p>
          <div className="widget-rule" />
          <div className="widget-calendar-halves">
            <div>
              <p className="widget-caption">{hijriMonth}</p>
              <strong>{hijriDay}</strong>
            </div>
            <div>
              <p className="widget-caption">{gregMonth}</p>
              <strong className="widget-day">{day}</strong>
            </div>
          </div>
        </article>
        <article className="widget-sample widget-sample-ayah text-center">
          <div className="flex items-center justify-between">
            <p className="widget-caption">آية اليوم</p>
            <button className="widget-next-action" onClick={() => setContentOffset((i) => i + 1)}>
              آية أخرى
            </button>
          </div>
          <p className="mt-3 font-quran text-xl leading-loose">﴿ {content?.ayah[0] ?? "…"} ﴾</p>
          <p className="widget-caption mt-2">{toAr(content?.ayah[1] ?? "")}</p>
        </article>
        <article className="widget-sample">
          <div className="flex items-center justify-between">
            <p className="widget-caption">دعاء وذكر اليوم</p>
            <button className="widget-next-action" onClick={() => setContentOffset((i) => i + 1)}>
              ذكر آخر
            </button>
          </div>
          <p className="mt-2 text-center font-quran text-lg leading-relaxed">
            {content?.dhikr ?? "…"}
          </p>
          <p className="widget-caption mt-3 text-center">{hijri}</p>
        </article>
        <article className="widget-sample widget-sample-times">
          <p className="mb-2 text-center text-xs font-semibold">مواقيت الصلاة</p>
          {timing?.times.map((p, i) => (
            <div
              key={p.key}
              className={`widget-time-row ${i === upcoming?.index ? "is-next" : ""}`}
            >
              <span className="flex items-center gap-1.5">
                {i < 3 ? <Sun className="size-3" /> : <Moon className="size-3" />}
                {p.name}
              </span>
              <span dir="ltr">{toAr(p.time)}</span>
            </div>
          ))}
        </article>
        <article className="widget-sample text-center">
          <p className="font-quran text-2xl font-bold">
            {now?.getDay() === 5
              ? "جمعة مباركة"
              : [13, 14, 15].includes(
                    Number(hijriDay.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))),
                  )
                ? "الأيام البيض"
                : now && [1, 4].includes(now.getDay())
                  ? "يوم صيام مستحب"
                  : "اذكر الله"}
          </p>
          <p className="widget-caption mt-1">ألا بذكر الله تطمئن القلوب</p>
          <div className="widget-rule" />
          <p className="widget-caption">الصلاة القادمة بعد</p>
          <p className="widget-day text-xl">{minutes} دقيقة</p>
        </article>
        <article className="widget-sample text-center">
          <p className="text-sm font-semibold">ختمة القرآن</p>
          <p className="widget-caption">
            {khatma?.active ? "رحلتك مع القرآن" : "ابدأ رحلة الطمأنينة"}
          </p>
          <p className="widget-count">{toAr(khatma?.active ? khatma.currentPage : 1)}</p>
          <p className="widget-caption">صفحة من {toAr(604)}</p>
          <Link to="/quran" className="widget-pill">
            أكمل الختمة
          </Link>
        </article>
        <article className="widget-sample text-center">
          <div className="widget-date-ring">
            <span>{weekday}</span>
            <strong>{day}</strong>
            <small>{hijri}</small>
          </div>
          <p className="widget-caption mt-2">
            {next?.name ?? "الصلاة القادمة"} بعد {minutes} دقيقة
          </p>
        </article>
        <article className="widget-sample widget-sample-wide">
          <div className="flex items-center justify-between">
            <p className="font-quran text-xl font-bold">
              {weekday} <span className="widget-day text-xl">{day}</span>
            </p>
            <span className="widget-caption">{hijri}</span>
          </div>
          <p className="widget-caption mt-2">
            {coords?.city} · الصلاة القادمة {next?.name}
          </p>
          <div className="widget-prayer-strip">
            {timing?.times.map((p, i) => (
              <div key={p.key} className={i === upcoming?.index ? "is-next" : ""}>
                <p>{p.name}</p>
                <p dir="ltr">{toAr(p.time)}</p>
              </div>
            ))}
          </div>
        </article>
      </section>
      <div className="mt-5 rounded-2xl border bg-card p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Check className="size-4 text-primary" />
          على شاشة هاتفك الرئيسية
        </h2>
        <p className="mt-2 text-sm leading-7 text-muted-foreground">
          الموقع له أيقونته ويمكن إضافته إلى الشاشة الرئيسية من قائمة المتصفح. هذه معاينة للودجت؛
          إضافة أدوات مستقلة للشاشة الرئيسية تتطلب نسخة Android موقّعة ومثبّتة. بعد التثبيت، اضغط
          مطولًا على الشاشة واختر «الأدوات» ثم «سكينة». قد يختلف الخط والمساحة قليلًا حسب الهاتف.
        </p>
        <Link
          to="/reminders"
          className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-primary"
        >
          <BellRing className="size-4" />
          ضبط الأذان والتذكيرات ←
        </Link>
      </div>
    </main>
  );
}
