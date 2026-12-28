import { useNumberFormat } from "@/lib/number-format";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Clock,
  Download,
  Grid2X2,
  HardDrive,
  Loader2,
  MapPin,
  Moon,
  Sun,
  UserRound,
  Volume2,
} from "lucide-react";
import { toast } from "sonner";
import { getInitialCoords, readPrayerOffset, savePrayerOffset, type Coords } from "@/lib/islam";
import { CITIES } from "@/lib/cities";
import { useReciter } from "@/lib/quran-audio";
import { RECITERS } from "@/lib/quran-data";
import { useTheme } from "@/lib/theme";
import { useStored } from "@/lib/use-stored";
import { LocationPicker } from "@/components/LocationPicker";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "الإعدادات — سكينة" },
      {
        name: "description",
        content: "إعدادات المدينة، القارئ، المظهر وشكل الأرقام وتخزين التلاوات.",
      },
      { property: "og:title", content: "الإعدادات — سكينة" },
      { property: "og:description", content: "مدينتك والقارئ وشكل الأرقام والتلاوات المحمّلة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { formatNumber: toAr, numberStyle, setNumberStyle } = useNumberFormat();
  const { theme, toggle } = useTheme();
  const [name, setName] = useStored("name", "");
  const [reciter, setReciter] = useReciter();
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
  const [offset, setOffset] = useState<number>(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [exportReady, setExportReady] = useState(false);
  const [downloading, setDownloading] = useState<{ file: string; pct: number } | null>(null);

  useEffect(() => {
    setCoords(getInitialCoords());
    setOffset(readPrayerOffset());
  }, []);

  const downloadArchive = async (file: "sakina-full-app.zip" | "sakina-code-only.zip") => {
    if (downloading) return;
    setDownloading({ file, pct: 0 });
    try {
      const res = await fetch(`/__export/${file}`, { credentials: "same-origin" });
      if (!res.ok) throw new Error("download failed");
      const total = Number(res.headers.get("content-length") ?? "0");
      let blob: Blob;
      if (res.body && total > 0) {
        const reader = res.body.getReader();
        const chunks: Uint8Array[] = [];
        let received = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            setDownloading({ file, pct: Math.min(99, Math.round((received / total) * 100)) });
          }
        }
        blob = new Blob(chunks as BlobPart[], { type: "application/zip" });
      } else {
        blob = await res.blob();
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast.success(`بدأ تحميل ${file}`);
    } catch {
      toast.error("تعذّر تحميل الملف. أعد المحاولة.");
    } finally {
      setDownloading(null);
    }
  };

  const changeOffset = (delta: number) => {
    const next = Math.max(-15, Math.min(15, offset + delta));
    setOffset(next);
    savePrayerOffset(next);
  };

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">الإعدادات</h1>
        <Link to="/" className="chip text-xs">
          الرئيسية
        </Link>
      </div>

      <Link
        to="/widgets"
        className="settings-widget-link block rounded-3xl border border-primary/15 bg-mint p-5 shadow-soft"
      >
        <div className="flex items-center gap-3">
          <span className="icon-badge bg-primary text-primary-foreground">
            <Grid2X2 className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">ودجت سكينة</p>
            <p className="mt-1 text-xs text-muted-foreground">الصلاة، التقويم، الآيات والختمة</p>
          </div>
          <ArrowLeft className="size-5 text-primary" />
        </div>
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-widget-surface p-3 text-widget-ink">
          <span className="font-quran text-3xl">﴿﴾</span>
          <div>
            <p className="text-xs font-semibold">تفاصيل صغيرة، طمأنينة كل يوم</p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              استكشف المجموعة ومعاينة أحجامها ←
            </p>
          </div>
        </div>
      </Link>

      {exportReady && (
        <section className="space-y-3 rounded-3xl border border-primary/20 bg-mint p-5 shadow-soft">
          <div className="flex items-center gap-3">
            <span className="icon-badge bg-primary text-primary-foreground">
              <Download className="size-5" />
            </span>
            <div>
              <p className="font-semibold">تحميل ملفات المشروع (ZIP)</p>
              <p className="text-xs text-muted-foreground">
                نسخة جاهزة للبناء أو الرفع على GitHub.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              disabled={Boolean(downloading)}
              onClick={() => void downloadArchive("sakina-full-app.zip")}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition active:scale-[0.98] disabled:opacity-60"
            >
              {downloading?.file === "sakina-full-app.zip" ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  جارٍ التحميل {toAr(downloading.pct)}٪…
                </>
              ) : (
                <>
                  <Download className="size-4" />
                  التطبيق كامل مع الصوتيات (37 MB)
                </>
              )}
            </button>
            <button
              type="button"
              disabled={Boolean(downloading)}
              onClick={() => void downloadArchive("sakina-code-only.zip")}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border bg-background px-4 py-2.5 text-xs font-semibold text-foreground transition active:scale-[0.98] disabled:opacity-60"
            >
              {downloading?.file === "sakina-code-only.zip" ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  جارٍ التحميل {toAr(downloading.pct)}٪…
                </>
              ) : (
                <>
                  <Download className="size-3.5" />
                  الكود فقط بدون ملفات التلاوة (6 MB)
                </>
              )}
            </button>
          </div>
        </section>
      )}

      <section className="rounded-3xl bg-card p-5 shadow-soft">
        <label htmlFor="user-name" className="flex items-center gap-2 text-sm font-semibold">
          <UserRound className="size-4 text-primary" />
          الاسم
        </label>
        <input
          id="user-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="اسمك (اختياري)"
          className="mt-3 w-full rounded-2xl border bg-background px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
      </section>

      <section aria-labelledby="number-style-title" className="rounded-3xl bg-card p-5 shadow-soft">
        <h2 id="number-style-title" className="text-sm font-semibold">
          شكل الأرقام
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          اختر الأرقام المعروضة في المواقيت والتاريخ والعدّادات.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-pressed={numberStyle === "arabic"}
            onClick={() => setNumberStyle("arabic")}
            className={`rounded-2xl border px-3 py-3 text-sm transition active:scale-95 ${numberStyle === "arabic" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground"}`}
          >
            الأرقام العربية{" "}
            <span className="mt-1 block text-lg font-bold" dir="ltr">
              123
            </span>
          </button>
          <button
            type="button"
            aria-pressed={numberStyle === "hindi"}
            onClick={() => setNumberStyle("hindi")}
            className={`rounded-2xl border px-3 py-3 text-sm transition active:scale-95 ${numberStyle === "hindi" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground"}`}
          >
            الأرقام الهندية{" "}
            <span className="mt-1 block text-lg font-bold" dir="ltr">
              ١٢٣
            </span>
          </button>
        </div>
      </section>

      <section className="space-y-4 rounded-3xl bg-card p-5 shadow-soft">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="icon-badge bg-secondary">
              <MapPin className="size-5" />
            </span>
            <div>
              <p className="font-semibold">المدينة والموقع</p>
              <p className="text-xs text-muted-foreground">{coords.city}</p>
            </div>
          </div>
          <button type="button" onClick={() => setPickerOpen(true)} className="chip text-xs">
            تغيير
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 border-t pt-4">
          <div className="flex items-center gap-3">
            <span className="icon-badge bg-secondary">
              <Clock className="size-5" />
            </span>
            <div>
              <p className="font-semibold">تعديل دقائق الأذان</p>
              <p className="text-xs text-muted-foreground">
                {offset === 0
                  ? "حسب الحساب الفلكي"
                  : `${offset > 0 ? "+" : ""}${toAr(offset)} دقيقة`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="إنقاص دقيقة"
              onClick={() => changeOffset(-1)}
              className="flex size-8 items-center justify-center rounded-full border bg-background text-sm font-bold active:scale-95"
            >
              −
            </button>
            <span className="w-8 text-center text-xs font-bold tabular-nums">
              {offset > 0 ? `+${toAr(offset)}` : toAr(offset)}
            </span>
            <button
              type="button"
              aria-label="زيادة دقيقة"
              onClick={() => changeOffset(1)}
              className="flex size-8 items-center justify-center rounded-full border bg-background text-sm font-bold active:scale-95"
            >
              +
            </button>
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-3xl bg-card p-5 shadow-soft">
        <div>
          <label
            htmlFor="default-reciter"
            className="flex items-center gap-2 text-sm font-semibold"
          >
            <Volume2 className="size-4 text-primary" />
            القارئ الافتراضي
          </label>
          <select
            id="default-reciter"
            value={reciter}
            onChange={(e) => {
              setReciter(e.target.value);
              toast.success("تم تغيير القارئ");
            }}
            className="mt-2 w-full rounded-2xl border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
          >
            {RECITERS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3 border-t pt-4">
          <span className="icon-badge bg-secondary">
            <HardDrive className="size-5" />
          </span>
          <div>
            <p className="font-semibold">تلاوات دون إنترنت</p>
            <p className="text-xs text-muted-foreground">
              الفاتحة، الكهف، السجدة، يس، الرحمن، الواقعة، الملك، وجزء عمّ بصوت البنا محلياً.
            </p>
          </div>
        </div>
      </section>

      <section className="flex items-center justify-between rounded-3xl bg-card p-5 shadow-soft">
        <div className="flex items-center gap-3">
          <span className="icon-badge bg-secondary">{theme === "dark" ? <Moon /> : <Sun />}</span>
          <div>
            <p className="font-semibold">الوضع الليلي</p>
            <p className="text-xs text-muted-foreground">{theme === "dark" ? "مفعّل" : "متوقف"}</p>
          </div>
        </div>
        <button
          onClick={toggle}
          aria-pressed={theme === "dark"}
          data-active={theme === "dark"}
          className="chip"
        >
          {theme === "dark" ? "إيقاف" : "تفعيل"}
        </button>
      </section>

      <LocationPicker
        open={pickerOpen}
        currentCity={coords.city}
        onClose={() => setPickerOpen(false)}
        onSelect={(c) => setCoords(c)}
      />
    </main>
  );
}
