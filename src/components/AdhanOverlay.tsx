import { mediaUrl } from "@/lib/media-url";
import { offlineAdhanSource } from "@/lib/adhan-offline";
import { useCallback, useEffect, useRef, useState } from "react";
import { MapPin, Play, Square, X } from "lucide-react";
import { onAdhan } from "@/lib/adhan-bus";
import {
  ADHAN_VOICES,
  DEFAULT_ADHAN_VOICE,
  getAdhanVoice,
  readAdhanVoice,
  saveAdhanVoice,
  type AdhanVoiceId,
} from "@/lib/adhan-sounds";
import { getInitialCoords } from "@/lib/islam";
import { readReminders } from "@/lib/reminders";
import { prayerNames, type PrayerKey } from "@/lib/reminder-plan";
import { useNumberFormat } from "@/lib/number-format";

export function AdhanOverlay() {
  const { formatNumber } = useNumberFormat();
  const [prayer, setPrayer] = useState<PrayerKey | null | undefined>(undefined);
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState("");
  const [shownAt, setShownAt] = useState("");
  const [city, setCity] = useState("");
  const [mode, setMode] = useState<"full" | "short">("full");
  const [voice, setVoice] = useState<AdhanVoiceId>(DEFAULT_ADHAN_VOICE);
  const [volume, setVolume] = useState(80);

  const modeRef = useRef(mode);
  modeRef.current = mode;
  const voiceRef = useRef<AdhanVoiceId>(voice);
  voiceRef.current = voice;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  const audio = useRef<HTMLAudioElement | null>(null);
  const activeUrl = useRef<string>("");
  const triedFallback = useRef(false);
  const playback = useRef(0);
  const preparedSources = useRef(new Map<AdhanVoiceId, string>());

  const stop = useCallback(() => {
    playback.current += 1;
    audio.current?.pause();
    if (audio.current) audio.current.currentTime = 0;
    setPlaying(false);
  }, []);

  const playUrl = useCallback(
    (url: string, attempt: number) => {
      if (!audio.current) {
        audio.current = new Audio(url);
        audio.current.preload = "auto";
        activeUrl.current = url;
        audio.current.onended = () => setPlaying(false);
        audio.current.ontimeupdate = () => {
          if (modeRef.current === "short" && audio.current && audio.current.currentTime >= 30) {
            stop();
          }
        };
      } else if (activeUrl.current !== url) {
        audio.current.src = url;
        audio.current.preload = "auto";
        activeUrl.current = url;
        audio.current.currentTime = 0;
      }

      audio.current.onerror = () => {
        if (attempt !== playback.current) return;
        if (!triedFallback.current && activeUrl.current !== mediaUrl("/adhan.mp3")) {
          triedFallback.current = true;
          setAudioError("تعذّر تحميل هذا الصوت، جارٍ تشغيل أذان أحمد النفيس.");
          playUrl(mediaUrl("/adhan.mp3"), attempt);
          return;
        }
        setPlaying(false);
        setAudioError("تعذّر تحميل الأذان. حاول تشغيله مجدداً.");
      };

      audio.current.volume = volumeRef.current / 100;
      if (audio.current.readyState >= 1) {
        audio.current.currentTime = 0;
      }
      audio.current
        .play()
        .then(() => {
          if (attempt === playback.current) setPlaying(true);
        })
        .catch(() => {
          if (attempt !== playback.current) return;
          if (!triedFallback.current && activeUrl.current !== mediaUrl("/adhan.mp3")) {
            triedFallback.current = true;
            setAudioError("تعذّر تشغيل هذا الصوت، جارٍ تشغيل أذان أحمد النفيس.");
            playUrl(mediaUrl("/adhan.mp3"), attempt);
            return;
          }
          setPlaying(false);
          setAudioError("تعذّر تشغيل الأذان تلقائياً. اضغط تشغيل الأذان للمحاولة مجدداً.");
        });
    },
    [stop],
  );

  // Preload the active adhan track in the background so playback starts instantaneously.
  useEffect(() => {
    const selected = getAdhanVoice(readAdhanVoice());
    for (const track of ADHAN_VOICES) {
      void offlineAdhanSource(track.id)
        .then((url) => preparedSources.current.set(track.id, url))
        .catch(() => {});
    }
    if (!audio.current) {
      const a = new Audio(selected.url);
      a.preload = "auto";
      a.onended = () => setPlaying(false);
      a.ontimeupdate = () => {
        if (modeRef.current === "short" && a.currentTime >= 30) stop();
      };
      audio.current = a;
      activeUrl.current = selected.url;
    } else if (activeUrl.current !== selected.url) {
      audio.current.src = selected.url;
      audio.current.preload = "auto";
      activeUrl.current = selected.url;
    }
  }, [stop]);

  const play = useCallback(() => {
    const attempt = ++playback.current;
    triedFallback.current = false;
    setAudioError("");
    // Call play within the click gesture, not after asynchronous cache access.
    playUrl(
      preparedSources.current.get(voiceRef.current) ?? getAdhanVoice(voiceRef.current).url,
      attempt,
    );
  }, [playUrl]);

  useEffect(() => {
    if (audio.current) audio.current.volume = volume / 100;
  }, [volume]);

  const close = useCallback(() => {
    stop();
    setPrayer(undefined);
  }, [stop]);

  useEffect(
    () =>
      onAdhan((p, autoplay) => {
        stop();
        setAudioError("");
        setPrayer(p);
        const selectedVoice = readAdhanVoice();
        voiceRef.current = selectedVoice;
        setVoice(selectedVoice);
        setShownAt(
          new Intl.DateTimeFormat("ar", { hour: "2-digit", minute: "2-digit" }).format(new Date()),
        );
        setCity(readReminders().location?.city ?? getInitialCoords().city);
        if (autoplay) play();
      }),
    [stop, play],
  );

  useEffect(
    () => () => {
      stop();
      if (audio.current) {
        audio.current.onended = null;
        audio.current.onerror = null;
        audio.current.ontimeupdate = null;
      }
    },
    [stop],
  );

  useEffect(() => {
    if (prayer === undefined) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("sakina:back", close);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("sakina:back", close);
    };
  }, [prayer, close]);

  if (prayer === undefined) return null;
  const name = prayer ? prayerNames[prayer] : "";
  const activeVoice = getAdhanVoice(voice);

  const handleVoiceChange = (nextId: AdhanVoiceId) => {
    stop();
    setAudioError("");
    setVoice(nextId);
    voiceRef.current = nextId;
    saveAdhanVoice(nextId);
  };

  return (
    <div
      data-adhan-overlay
      role="dialog"
      aria-modal="true"
      aria-label={name ? `أذان ${name}` : "الأذان"}
      className="fixed inset-0 z-[100] overflow-y-auto bg-night text-night-foreground"
    >
      <img
        src={mediaUrl("/assets/adhan-bg.jpg")}
        alt=""
        aria-hidden="true"
        fetchPriority="high"
        className="pointer-events-none fixed inset-0 h-dvh w-full object-cover"
      />
      <div aria-hidden="true" className="alert-photo-veil pointer-events-none fixed inset-0" />
      <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
        <header className="flex items-center justify-between">
          <p className="text-sm font-semibold tracking-tight text-night-foreground/90">
            سكينة <span className="mr-1.5 font-normal text-night-foreground/55">الأذان</span>
          </p>
          <button
            type="button"
            onClick={close}
            aria-label="إغلاق شاشة الأذان"
            className="flex size-10 items-center justify-center rounded-full border border-night-foreground/15 bg-night-foreground/10 text-night-foreground transition active:scale-95"
          >
            <X className="size-5" />
          </button>
        </header>

        <main className="flex flex-1 flex-col items-center justify-center pt-3 text-center">
          <div aria-hidden="true" className="h-[12dvh] max-h-28" />

          <p className="mt-5 text-xs font-medium text-gold">
            {name ? "حان الآن موعد" : "استمع واطمئن"}
          </p>
          <h2 className="mt-1.5 font-quran text-4xl font-bold leading-tight text-night-foreground">
            {name ? `صلاة ${name}` : "الأذان"}
          </h2>
          <p className="mt-2 text-3xl font-light tabular-nums text-night-foreground/95">
            {formatNumber(shownAt)}
          </p>
          {city && (
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-night-foreground/65">
              <MapPin className="size-3.5 text-gold/80" />
              {city}
            </p>
          )}

          <section
            aria-label="خيارات الأذان"
            className="mt-6 w-full rounded-3xl border border-night-foreground/12 bg-night-foreground/5 p-4 text-right"
          >
            <div className="grid grid-cols-2 gap-2">
              {ADHAN_VOICES.map((v, idx) => (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={voice === v.id}
                  onClick={() => handleVoiceChange(v.id)}
                  className={`min-h-11 rounded-2xl border px-3 py-2 text-right transition ${
                    ADHAN_VOICES.length % 2 === 1 && idx === 0 ? "col-span-2" : ""
                  } ${
                    voice === v.id
                      ? "border-gold bg-gold/15 text-gold"
                      : "border-night-foreground/15 text-night-foreground/80"
                  }`}
                >
                  <span className="block text-sm font-semibold">{v.label}</span>
                  <span className="block text-[11px] opacity-75">{v.subtitle}</span>
                </button>
              ))}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              {(["full", "short"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={mode === value}
                  onClick={() => {
                    stop();
                    setMode(value);
                  }}
                  className={`min-h-10 rounded-xl border px-2 text-xs font-medium transition ${
                    mode === value
                      ? "border-gold bg-gold/15 text-gold"
                      : "border-night-foreground/15 text-night-foreground/75"
                  }`}
                >
                  {value === "full" ? "أذان كامل" : `مقطع قصير · ${formatNumber(30)} ثانية`}
                </button>
              ))}
            </div>

            <label
              htmlFor="adhan-volume"
              className="mt-4 flex items-center justify-between text-xs font-medium text-night-foreground/85"
            >
              <span>مستوى الصوت</span>
              <span className="tabular-nums">{formatNumber(volume)}٪</span>
            </label>
            <input
              id="adhan-volume"
              type="range"
              min="0"
              max="100"
              step="5"
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="mt-2 h-6 w-full accent-gold"
            />
          </section>

          <div className="mt-4 w-full space-y-2.5">
            {audioError && (
              <p role="status" className="text-xs leading-relaxed text-gold">
                {audioError}
              </p>
            )}
            {playing ? (
              <button
                type="button"
                onClick={stop}
                className="flex h-13 w-full items-center justify-center gap-2 rounded-full bg-night-foreground font-semibold text-night shadow-soft transition active:scale-[0.98]"
              >
                <Square className="size-4" />
                إيقاف الأذان
              </button>
            ) : (
              <button
                type="button"
                onClick={play}
                className="flex h-13 w-full items-center justify-center gap-2 rounded-full bg-gold font-semibold text-gold-foreground shadow-soft transition active:scale-[0.98]"
              >
                <Play className="size-4" />
                تشغيل الأذان
              </button>
            )}
            <button
              type="button"
              onClick={close}
              className="h-11 w-full rounded-full border border-night-foreground/15 text-sm font-medium text-night-foreground/80 transition active:scale-[0.98]"
            >
              إغلاق
            </button>
          </div>

          <p className="mt-3 text-[10px] text-night-foreground/45">{activeVoice.attribution}</p>
        </main>
      </div>
    </div>
  );
}
