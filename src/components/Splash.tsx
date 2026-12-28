import { useEffect, useState } from "react";

/** Brand splash shown once each time the app opens. */
export function Splash() {
  const [show, setShow] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem("sakina:splash") === "1";
      sessionStorage.setItem("sakina:splash", "1");
    } catch {
      /* ignore */
    }
    // Seen = shown earlier in this session (also guards React StrictMode's second effect run).
    if (seen && !document.documentElement.dataset["splashOn"]) return;
    document.documentElement.dataset["splashOn"] = "1";
    setShow(true);
    const a = setTimeout(() => setLeaving(true), 1100);
    const b = setTimeout(() => {
      setShow(false);
      delete document.documentElement.dataset["splashOn"];
    }, 1500);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);
  if (!show) return null;
  return (
    <div
      aria-hidden
      className={`bg-splash fixed inset-0 z-[100] flex flex-col items-center justify-center gap-3 transition-opacity duration-400 ${leaving ? "opacity-0" : "opacity-100 animate-in fade-in"}`}
    >
      <h1 className="font-quran text-6xl font-bold text-primary-foreground">سَكِينَة</h1>
      <p className="text-sm text-primary-foreground/80">طمأنينة القلب في كل يوم</p>
    </div>
  );
}
