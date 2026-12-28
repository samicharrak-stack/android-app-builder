import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ImageIcon, Sparkles, X } from "lucide-react";
import { onDhikr } from "@/lib/adhan-bus";
import { useOverlayBackground } from "@/lib/overlay-bg";
import { mediaUrl } from "@/lib/media-url";

export function DhikrOverlay() {
  const [item, setItem] = useState<{ title: string; body: string } | null>(null);
  const { bg, next } = useOverlayBackground();
  useEffect(() => onDhikr((title, body) => setItem({ title, body })), []);
  useEffect(() => {
    if (!item) return;
    const close = () => setItem(null);
    const t = window.setTimeout(close, 30_000);
    window.addEventListener("sakina:back", close);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("sakina:back", close);
    };
  }, [item]);
  if (!item) return null;
  return (
    <div
      data-adhan-overlay
      role="dialog"
      aria-label={item.title}
      style={{ backgroundImage: bg.css }}
      className="fixed inset-0 z-[90] overflow-y-auto text-night-foreground animate-in fade-in duration-500"
    >
      <img
        src={mediaUrl("/assets/adhan-bg.jpg")}
        alt=""
        aria-hidden="true"
        fetchPriority="high"
        className="pointer-events-none fixed inset-0 h-dvh w-full object-cover"
      />
      <div
        aria-hidden="true"
        className="alert-photo-veil pointer-events-none fixed inset-0"
        style={{
          backgroundImage: `linear-gradient(180deg, transparent, var(--night)), ${bg.css}`,
          opacity: 0.78,
        }}
      />
      <div
        aria-hidden
        className="bg-islamic-pattern pointer-events-none absolute inset-0 opacity-60"
      />
      <header className="relative z-10 mx-auto flex w-full max-w-md items-center justify-between px-5 pt-[max(1.25rem,env(safe-area-inset-top))]">
        <button
          onClick={next}
          aria-label={`تغيير الخلفية: ${bg.name}`}
          className="flex h-11 items-center gap-1.5 rounded-full bg-night-foreground/10 px-3 text-xs font-medium active:scale-95"
        >
          <ImageIcon className="size-4" />
          {bg.name}
        </button>
        <button
          onClick={() => setItem(null)}
          aria-label="إغلاق"
          className="flex size-11 items-center justify-center rounded-full bg-night-foreground/10 active:scale-95"
        >
          <X className="size-5" />
        </button>
      </header>
      <main className="relative z-10 mx-auto flex min-h-[calc(100dvh-4.5rem)] w-full max-w-sm flex-col items-center justify-center px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center">
        <span className="mb-5 flex size-[clamp(4.5rem,14dvh,6rem)] items-center justify-center rounded-full border border-gold/40 bg-gold/10 text-gold">
          <Sparkles className="size-[45%]" strokeWidth={1.3} />
        </span>
        <p className="text-[0.7rem] font-semibold tracking-[0.3em] text-gold/90">{item.title}</p>
        <p className="mt-4 font-quran text-[clamp(1.6rem,7.5vw,2.25rem)] leading-loose">
          {item.body}
        </p>
        <div aria-hidden className="my-5 flex items-center gap-2">
          <span className="h-px w-12 bg-linear-to-l from-gold/60 to-transparent" />
          <span className="size-1.5 rotate-45 bg-gold" />
          <span className="h-px w-12 bg-linear-to-r from-gold/60 to-transparent" />
        </div>
        <p className="font-quran text-sm text-night-foreground/70">
          ﴿أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ﴾
        </p>
        <div className="mt-8 w-full space-y-2">
          <button
            onClick={() => setItem(null)}
            className="h-13 w-full rounded-full bg-gold font-semibold text-gold-foreground shadow-soft active:scale-[0.98]"
          >
            تم
          </button>
          <Link
            to="/adhkar"
            onClick={() => setItem(null)}
            className="flex h-11 w-full items-center justify-center rounded-full border border-night-foreground/15 text-sm font-medium text-night-foreground/85"
          >
            فتح الأذكار
          </Link>
        </div>
      </main>
    </div>
  );
}
