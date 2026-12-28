import { useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { playNavTick } from "@/lib/tap-feedback";
import { BellRing, BookOpen, Compass, Home, Sparkles, CircleDot } from "lucide-react";

const items = [
  { to: "/", label: "الرئيسية", Icon: Home },
  { to: "/quran", label: "القرآن", Icon: BookOpen },
  { to: "/adhkar", label: "الأذكار", Icon: Sparkles },
  { to: "/tasbih", label: "السبحة", Icon: CircleDot },
  { to: "/qibla", label: "القبلة", Icon: Compass },
  { to: "/reminders", label: "التنبيه", Icon: BellRing },
] as const;

export function BottomNav() {
  const path = useLocation({ select: (l) => l.pathname });
  const navigate = useNavigate();
  const active = items.findIndex((i) => (i.to === "/" ? path === "/" : path.startsWith(i.to)));
  const bar = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  const drag = useRef<{ x: number; moved: boolean; hover: number } | null>(null);
  const [finger, setFinger] = useState<{ right: number; hover: number } | null>(null);

  const measure = (clientX: number) => {
    const r = bar.current?.getBoundingClientRect();
    if (!r) return null;
    const p = parseFloat(getComputedStyle(bar.current!).paddingRight) || 8;
    const inner = r.width - 2 * p,
      cell = inner / items.length;
    const fromRight = Math.min(Math.max(r.right - p - clientX, 0), inner - 0.01);
    return {
      right: Math.min(Math.max(fromRight - cell / 2, 0), inner - cell) + p,
      hover: Math.floor(fromRight / cell),
    };
  };
  // Capture the finger from the first touch so the pill follows it on phones
  // (Android WebView otherwise hands the gesture to the links and cancels it).
  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const m = measure(e.clientX);
    drag.current = { x: e.clientX, moved: false, hover: m?.hover ?? active };
    try {
      bar.current?.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    if (m) setFinger({ right: m.right, hover: m.hover });
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.abs(e.clientX - d.x) < 3) return;
    d.moved = true;
    const m = measure(e.clientX);
    if (!m) return;
    if (m.hover !== d.hover) {
      d.hover = m.hover;
      playNavTick();
    }
    setFinger(m);
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (bar.current?.hasPointerCapture(e.pointerId)) bar.current.releasePointerCapture(e.pointerId);
    setFinger(null);
    if (!d) return;
    // Pointer capture retargets the click, so navigate here for taps and drags alike.
    dragged.current = true;
    window.setTimeout(() => {
      dragged.current = false;
    }, 400);
    const m = d.moved ? null : measure(e.clientX);
    const target = m ? m.hover : d.hover;
    if (target !== active && items[target]) {
      if (!d.moved) playNavTick();
      void navigate({ to: items[target].to });
    }
  };
  const lit = finger ? finger.hover : active;

  return (
    <nav
      aria-label="التنقل الرئيسي"
      className="bottom-dock fixed inset-x-0 z-50 px-2 min-[381px]:px-3"
    >
      <div
        ref={bar}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={(e) => {
          drag.current = null;
          setFinger(null);
          if (bar.current?.hasPointerCapture(e.pointerId))
            bar.current.releasePointerCapture(e.pointerId);
        }}
        onClickCapture={(e) => {
          if (dragged.current || e.detail > 0) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        style={{ touchAction: "none" }}
        className="mobile-nav-bar glass-bar relative mx-auto grid h-[var(--bottom-nav-height)] max-w-xl grid-cols-6 rounded-[1.75rem] p-(--nav-pad) [--nav-pad:0.375rem] min-[381px]:rounded-[2rem] min-[381px]:[--nav-pad:0.5rem]"
      >
        <span
          aria-hidden
          className={`mobile-nav-pill glass-pill pointer-events-none absolute inset-y-(--nav-pad) rounded-3xl ${finger ? "scale-105 transition-transform duration-150" : "transition-[right,transform,opacity] duration-500 ease-[cubic-bezier(.22,1,.36,1)]"}`}
          style={{
            width: "calc((100% - 2 * var(--nav-pad)) / 6)",
            right: finger
              ? `${finger.right}px`
              : `calc(var(--nav-pad) + ${Math.max(active, 0)} * (100% - 2 * var(--nav-pad)) / 6)`,
            opacity: active < 0 && !finger ? 0 : 1,
          }}
        />
        {items.map(({ to, label, Icon }, i) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: to === "/" }}
            aria-current={i === active ? "page" : undefined}
            draggable={false}
            onClick={(e) => {
              if (e.detail === 0 && i !== active) playNavTick();
            }}
            onContextMenu={(e) => e.preventDefault()}
            className={`relative z-10 flex min-w-0 select-none flex-col items-center justify-center gap-0.5 rounded-3xl text-[10.5px] leading-none min-[381px]:gap-1 min-[381px]:text-[12px] sm:text-[13px] transition-all duration-300 active:scale-90 ${i === lit ? "font-semibold text-primary" : "text-muted-foreground"}`}
          >
            <Icon
              key={i === lit ? `${path}-${lit}` : "idle"}
              className={`size-6 min-[381px]:size-7 transition-transform duration-300 ${i === lit ? "animate-nav-pop" : ""}`}
              strokeWidth={i === lit ? 2.4 : 2}
            />
            <span className="truncate">{label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
