import { useEffect, useState } from "react";
import { browserStorage, themeStorageBootScript } from "./browser-storage";

export type Theme = "light" | "dark";
const KEY = "theme";

export function applyTheme(t: Theme) {
  document.documentElement.classList.toggle("dark", t === "dark");
}

export function readStoredTheme(): Theme {
  try {
    const s = browserStorage.getItem(KEY);
    if (s === "dark" || s === "light") return s;
    return "dark";
  } catch {
    return "dark";
  }
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>("light");
  useEffect(() => {
    const t = readStoredTheme();
    setTheme(t);
    applyTheme(t);
  }, []);
  const toggle = () => {
    const t: Theme = theme === "dark" ? "light" : "dark";
    setTheme(t);
    applyTheme(t);
    try {
      browserStorage.setItem(KEY, t);
    } catch {
      /* ignore */
    }
  };
  return { theme, toggle };
}

/** Runs before paint to avoid a light flash in dark mode. */
export const themeBootScript = themeStorageBootScript;
