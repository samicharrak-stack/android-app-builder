import { useNumberFormat } from "@/lib/number-format";
import { vibrate } from "@/lib/haptics";
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Compass, MapPin, RefreshCw, AlertTriangle, CheckCircle2 } from "lucide-react";
import { angleDiff, arabicDirection, headingFromEvent, norm, smoothAngle } from "@/lib/compass";
import { CITIES } from "@/lib/cities";
import { distanceToKaabaKm, getInitialCoords, qiblaBearing, type Coords } from "@/lib/islam";
import { LocationPicker } from "@/components/LocationPicker";

export const Route = createFileRoute("/qibla")({
  head: () => ({
    meta: [
      { title: "اتجاه القبلة — سكينة" },
      { name: "description", content: "بوصلة لتحديد اتجاه القبلة من موقعك." },
      { property: "og:title", content: "اتجاه القبلة — سكينة" },
      { property: "og:description", content: "حدد اتجاه القبلة من موقعك." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Qibla,
});

type SensorStatus = "idle" | "waiting" | "active" | "relative" | "unsupported";

const TICKS = Array.from({ length: 36 }, (_, i) => i * 10);

function Qibla() {
  const { formatNumber: toAr } = useNumberFormat();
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
  const [pickerOpen, setPickerOpen] = useState(false);
  const [status, setStatus] = useState<SensorStatus>("idle");
  const [readout, setReadout] = useState<{
    heading: number | null;
    off: number | null;
    aligned: boolean;
    accuracy: number | null;
  }>({
    heading: null,
    off: null,
    aligned: false,
    accuracy: null,
  });

  useEffect(() => {
    setCoords(getInitialCoords());
  }, []);

  const bearing = qiblaBearing(coords.lat, coords.lng);
  const distanceKm = distanceToKaabaKm(coords.lat, coords.lng);
  const bearingRef = useRef(bearing);
  bearingRef.current = bearing;

  // Direct DOM refs updated inside requestAnimationFrame so sensor events never trigger 60Hz React re-renders.
  const dialRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<HTMLDivElement>(null);
  const targetHeadingRef = useRef<number | null>(null);
  const smoothHeadingRef = useRef<number | null>(null);
  const unwrappedDialRef = useRef(0);
  const accuracyRef = useRef<number | null>(null);
  const lastAlignedRef = useRef(false);
  const stopRef = useRef<() => void>(() => {});

  // Keep static needle angle updated when city changes and sensor is not running yet.
  useEffect(() => {
    if (smoothHeadingRef.current == null && pointerRef.current) {
      pointerRef.current.style.transform = `rotate3d(0,0,1,${bearing.toFixed(2)}deg)`;
    }
  }, [bearing]);

  const startSensor = useCallback(async () => {
    stopRef.current();
    const D = (
      window as unknown as {
        DeviceOrientationEvent?: { requestPermission?: () => Promise<string> };
      }
    ).DeviceOrientationEvent;
    if (!D) {
      setStatus("unsupported");
      return;
    }
    try {
      if (typeof D.requestPermission === "function") {
        const perm = await D.requestPermission();
        if (perm !== "granted") {
          setStatus("unsupported");
          return;
        }
      }
    } catch {
      setStatus("unsupported");
      return;
    }

    setStatus("waiting");
    let gotAbsolute = false;
    let gotAny = false;

    const handleOrientation = (ev: Event, isAbsoluteChannel: boolean) => {
      const e = ev as DeviceOrientationEvent & {
        webkitCompassHeading?: number;
        webkitCompassAccuracy?: number;
      };
      const hasWebkit =
        typeof e.webkitCompassHeading === "number" &&
        Number.isFinite(e.webkitCompassHeading) &&
        e.webkitCompassHeading >= 0;
      const isAbs = isAbsoluteChannel || e.absolute === true || hasWebkit;
      // Prefer absolute north whenever available; ignore relative events once absolute has arrived.
      if (gotAbsolute && !isAbs) return;

      const screenAngle = (screen.orientation?.angle ??
        (window as unknown as { orientation?: number }).orientation ??
        0) as number;
      const h = headingFromEvent(
        {
          alpha: e.alpha,
          beta: e.beta,
          gamma: e.gamma,
          ...(hasWebkit ? { webkitCompassHeading: e.webkitCompassHeading } : {}),
        },
        screenAngle,
      );
      if (h == null) return;

      targetHeadingRef.current = h;
      if (typeof e.webkitCompassAccuracy === "number" && Number.isFinite(e.webkitCompassAccuracy)) {
        accuracyRef.current = e.webkitCompassAccuracy;
      }
      if (isAbs) {
        gotAbsolute = true;
        if (!gotAny) {
          gotAny = true;
          setStatus("active");
        } else {
          setStatus((prev) => (prev === "active" ? prev : "active"));
        }
      } else if (!gotAny) {
        gotAny = true;
        setStatus("relative");
      }
    };

    const onAbs = (ev: Event) => handleOrientation(ev, true);
    const onStd = (ev: Event) => handleOrientation(ev, false);
    const hasAbsEvent = "ondeviceorientationabsolute" in window;
    if (hasAbsEvent) window.addEventListener("deviceorientationabsolute", onAbs, { passive: true });
    window.addEventListener("deviceorientation", onStd, { passive: true });

    // Lightweight RAF animation loop (zero CSS transition fight, throttled React text readout).
    let rafId = 0;
    let lastTime = performance.now();
    let lastUiUpdate = 0;
    let lastRoundedOff: number | null = null;
    let lastUiAligned = false;

    const frame = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      const target = targetHeadingRef.current;
      if (target != null) {
        const prev = smoothHeadingRef.current;
        const next = smoothAngle(prev, target, dt, 0.08);
        smoothHeadingRef.current = next;

        // Unwrap dial angle so crossing North (359° -> 1°) takes the 2° short path.
        const currentMod = norm(-unwrappedDialRef.current);
        unwrappedDialRef.current -= angleDiff(currentMod, next);
        const dialRot = unwrappedDialRef.current;
        const pointerRot = dialRot + bearingRef.current;

        if (dialRef.current)
          dialRef.current.style.transform = `rotate3d(0,0,1,${dialRot.toFixed(2)}deg)`;
        if (pointerRef.current)
          pointerRef.current.style.transform = `rotate3d(0,0,1,${pointerRot.toFixed(2)}deg)`;

        const off = angleDiff(next, bearingRef.current);
        const aligned = Math.abs(off) <= 4.5;
        if (aligned && !lastAlignedRef.current) vibrate(35);
        lastAlignedRef.current = aligned;

        const roundedOff = Math.round(off);
        if (
          now - lastUiUpdate > 110 &&
          (roundedOff !== lastRoundedOff || aligned !== lastUiAligned)
        ) {
          lastUiAligned = aligned;
          lastUiUpdate = now;
          lastRoundedOff = roundedOff;
          setReadout({ heading: Math.round(next), off, aligned, accuracy: accuracyRef.current });
        }
      }
      rafId = window.requestAnimationFrame(frame);
    };
    rafId = window.requestAnimationFrame(frame);

    const fallbackTimer = window.setTimeout(() => {
      if (!gotAny) setStatus("unsupported");
    }, 3500);

    stopRef.current = () => {
      if (hasAbsEvent) window.removeEventListener("deviceorientationabsolute", onAbs);
      window.removeEventListener("deviceorientation", onStd);
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(fallbackTimer);
    };
  }, []);

  useEffect(() => {
    const D = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: unknown } })
      .DeviceOrientationEvent;
    if (D && typeof D.requestPermission !== "function") void startSensor();
    const onVis = () => {
      if (document.visibilityState === "hidden") stopRef.current();
      else if (D && typeof D.requestPermission !== "function") void startSensor();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      stopRef.current();
    };
  }, [startSensor]);

  const aligned = readout.aligned && (status === "active" || status === "relative");
  const needsCalibration =
    status === "relative" || (readout.accuracy != null && readout.accuracy > 25);
  const atMecca = distanceKm < 2;

  return (
    <main className="mx-auto flex max-w-md flex-col items-center px-4 py-6">
      <div className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">اتجاه القبلة</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {toAr(Math.round(bearing))}° ({arabicDirection(bearing)}) · تبعد{" "}
            {toAr(distanceKm.toLocaleString("en-US"))} كم
          </p>
        </div>
        <button type="button" onClick={() => setPickerOpen(true)} className="chip text-xs">
          <MapPin className="size-3.5 text-primary" />
          <span>{coords.city}</span>
        </button>
      </div>

      {coords.source === "default" && (
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="mt-3 flex w-full items-center justify-between gap-2 rounded-2xl border border-gold/50 bg-sand px-4 py-2.5 text-right text-xs font-medium"
        >
          <span>اختر مدينتك أو فعّل GPS لدقة القبلة.</span>
          <span className="shrink-0 font-bold text-primary">تحديد</span>
        </button>
      )}

      {/* Fixed top alignment marker (shows phone's forward direction) */}
      <div className="mt-6 flex w-full min-w-0 flex-col items-center">
        <div
          className={`mb-2 h-3 w-3 rotate-45 rounded-xs transition-colors ${aligned ? "bg-primary" : "bg-gold"}`}
          aria-hidden
        />

        <div
          className={`relative flex aspect-square w-72 max-w-full items-center justify-center overflow-hidden rounded-full border-4 shadow-soft transition-colors duration-300 ${
            aligned ? "border-primary bg-mint" : "border-border bg-card"
          }`}
        >
          {/* Rotating Compass Dial (GPU composited, driven by RAF) */}
          <div ref={dialRef} className="pointer-events-none absolute inset-0 will-change-transform">
            <svg viewBox="0 0 280 280" className="size-full" aria-hidden>
              <circle
                cx="140"
                cy="140"
                r="130"
                fill="none"
                stroke="var(--border)"
                strokeWidth="1"
              />
              {TICKS.map((deg) => {
                const major = deg % 90 === 0;
                const mid = deg % 30 === 0;
                const r1 = major ? 114 : mid ? 120 : 124;
                const rad = ((deg - 90) * Math.PI) / 180;
                return (
                  <line
                    key={deg}
                    x1={140 + r1 * Math.cos(rad)}
                    y1={140 + r1 * Math.sin(rad)}
                    x2={140 + 130 * Math.cos(rad)}
                    y2={140 + 130 * Math.sin(rad)}
                    stroke={
                      deg === 0
                        ? "var(--destructive)"
                        : major
                          ? "var(--foreground)"
                          : "var(--muted-foreground)"
                    }
                    strokeWidth={major ? 2.5 : mid ? 1.5 : 1}
                    strokeOpacity={major ? 0.9 : 0.4}
                  />
                );
              })}
            </svg>
            {[
              { label: "ش", angle: 0, north: true },
              { label: "ق", angle: 90, north: false },
              { label: "ج", angle: 180, north: false },
              { label: "غ", angle: 270, north: false },
            ].map((c) => (
              <span
                key={c.label}
                className={`absolute left-1/2 top-1/2 text-sm font-bold ${c.north ? "text-destructive" : "text-muted-foreground"}`}
                style={{
                  transform: `translate(-50%,-50%) rotate(${c.angle}deg) translateY(-96px) rotate(${-c.angle}deg)`,
                }}
              >
                {c.label}
              </span>
            ))}
          </div>

          {/* Rotating Qibla Pointer (always points to Kaaba relative to phone heading) */}
          <div
            ref={pointerRef}
            className="pointer-events-none absolute inset-0 will-change-transform"
            style={{ transform: `rotate3d(0,0,1,${bearing.toFixed(2)}deg)` }}
          >
            <svg viewBox="0 0 280 280" className="size-full" aria-hidden>
              <path
                d="M140 34 L151 64 L144 61 L144 138 L136 138 L136 61 L129 64 Z"
                fill="var(--primary)"
              />
              <circle cx="140" cy="140" r="8" fill="var(--foreground)" />
              <circle cx="140" cy="140" r="3.5" fill="var(--gold)" />
            </svg>
            <span
              aria-hidden
              className="absolute left-1/2 top-2.5 flex size-8 -translate-x-1/2 items-center justify-center rounded-full bg-night shadow-soft"
            >
              <span className="relative block size-4 rounded-[2px] bg-foreground/90 ring-1 ring-gold/60 dark:bg-night-foreground/10">
                <span className="absolute inset-x-0 top-1 h-[3px] bg-gold" />
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* Status Readout */}
      <div className="mt-6 w-full text-center" aria-live="polite">
        {atMecca ? (
          <p className="text-sm font-semibold text-primary">
            أنت في مكة المكرمة — توجه مباشرة نحو المسجد الحرام
          </p>
        ) : status === "active" || status === "relative" ? (
          readout.off != null ? (
            aligned ? (
              <p className="inline-flex items-center gap-2 rounded-full bg-mint px-5 py-2 text-base font-bold text-primary">
                <CheckCircle2 className="size-5" />
                أنت متجه نحو القبلة تماماً
              </p>
            ) : (
              <p className="text-lg font-bold">
                أدر هاتفك {readout.off > 0 ? "يميناً" : "يساراً"}{" "}
                <span className="text-primary">{toAr(Math.round(Math.abs(readout.off)))}°</span>
              </p>
            )
          ) : null
        ) : status === "waiting" ? (
          <p className="text-sm text-muted-foreground">جارٍ قراءة حسّاس البوصلة…</p>
        ) : status === "unsupported" ? (
          <div className="rounded-2xl bg-card p-4 shadow-soft">
            <p className="text-sm text-muted-foreground">
              حسّاس البوصلة غير متاح على هذا الجهاز أو المتصفح. اتجاه القبلة من <b>{coords.city}</b>{" "}
              هو <b className="text-primary">{toAr(Math.round(bearing))}°</b> (
              {arabicDirection(bearing)}) مع عقارب الساعة من الشمال.
            </p>
            <button type="button" onClick={() => void startSensor()} className="chip mt-3 text-xs">
              <RefreshCw className="size-3.5" />
              إعادة فحص الحسّاس
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => void startSensor()}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3.5 font-semibold text-primary-foreground shadow-press transition active:scale-95"
          >
            <Compass className="size-5" />
            تفعيل البوصلة
          </button>
        )}

        {needsCalibration && (status === "active" || status === "relative") && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-2xl bg-sand px-3.5 py-2 text-xs text-foreground">
            <AlertTriangle className="size-4 shrink-0 text-accent-foreground" />
            {status === "relative"
              ? "الهاتف يرسل اتجاهاً نسبياً فقط؛ استعمل البوصلة المرجعية أو حرّك الهاتف على شكل ∞ للمعايرة."
              : "دقة البوصلة منخفضة؛ حرّك الهاتف على شكل الرقم ٨ بعيداً عن المعادن."}
          </p>
        )}
      </div>

      <div className="mt-5 grid w-full grid-cols-2 gap-3 text-center">
        <div className="rounded-2xl bg-card p-3 shadow-soft">
          <p className="text-[11px] text-muted-foreground">زاوية القبلة</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-primary">
            {toAr(Math.round(bearing))}°
          </p>
        </div>
        <div className="rounded-2xl bg-card p-3 shadow-soft">
          <p className="text-[11px] text-muted-foreground">اتجاه الهاتف الآن</p>
          <p className="mt-1 text-lg font-bold tabular-nums">
            {readout.heading != null ? `${toAr(readout.heading)}°` : "—"}
          </p>
        </div>
      </div>

      <p className="mt-4 text-center text-xs leading-6 text-muted-foreground">
        أمسك الهاتف أفقياً بعيداً عن المعادن.
      </p>

      <LocationPicker
        open={pickerOpen}
        currentCity={coords.city}
        onClose={() => setPickerOpen(false)}
        onSelect={setCoords}
      />
    </main>
  );
}
