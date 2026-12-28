import { browserStorage } from "@/lib/browser-storage";
import { useCallback, useEffect, useState } from "react";

/** Backgrounds for the adhan and dhikr screens; plain gradients so old phones render them. */
export const overlayBackgrounds = [
  {
    id: "night",
    name: "ليل الحرم",
    css: "radial-gradient(120% 90% at 100% 0%, #2f7d71 0%, transparent 55%), linear-gradient(155deg, #0c3a3d, #155e57)",
  },
  {
    id: "dawn",
    name: "الفجر",
    css: "radial-gradient(110% 70% at 50% 100%, #f2b27a 0%, transparent 60%), linear-gradient(180deg, #1c2450 0%, #5a3f78 55%, #c9786a 100%)",
  },
  {
    id: "desert",
    name: "صحراء",
    css: "radial-gradient(90% 60% at 80% 10%, #f6d79a 0%, transparent 55%), linear-gradient(165deg, #6b3f1f, #a8672f 60%, #3b2414)",
  },
  {
    id: "sky",
    name: "سماء مرصعة",
    css: "radial-gradient(1.5px 1.5px at 20% 30%, #fff8 50%, transparent), radial-gradient(1px 1px at 70% 20%, #fff9 50%, transparent), radial-gradient(1.5px 1.5px at 45% 65%, #fff6 50%, transparent), radial-gradient(1px 1px at 85% 75%, #fff8 50%, transparent), linear-gradient(180deg, #050a24, #12204d 60%, #2a2f6b)",
  },
  {
    id: "emerald",
    name: "زمرّد",
    css: "radial-gradient(80% 60% at 0% 0%, #3fb08c 0%, transparent 60%), radial-gradient(70% 50% at 100% 100%, #c9a24a55 0%, transparent 60%), linear-gradient(200deg, #04332a, #0b5a46)",
  },
  {
    id: "rose",
    name: "ورد",
    css: "radial-gradient(100% 70% at 100% 0%, #d98aa0 0%, transparent 55%), linear-gradient(160deg, #3a1530, #6e2b4e 60%, #2b0f26)",
  },
] as const;

const KEY = "sakina-overlay-bg";
export function useOverlayBackground() {
  const [i, setI] = useState(0);
  useEffect(() => {
    try {
      setI(
        Math.max(
          0,
          overlayBackgrounds.findIndex((b) => b.id === browserStorage.getItem(KEY)),
        ),
      );
    } catch {
      /* storage off */
    }
  }, []);
  const next = useCallback(
    () =>
      setI((v) => {
        const n = (v + 1) % overlayBackgrounds.length;
        try {
          browserStorage.setItem(KEY, overlayBackgrounds[n]!.id);
        } catch {
          /* storage off */
        }
        return n;
      }),
    [],
  );
  return { bg: overlayBackgrounds[i] ?? overlayBackgrounds[0], next };
}
