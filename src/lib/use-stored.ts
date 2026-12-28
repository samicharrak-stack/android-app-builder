import { browserStorage } from "@/lib/browser-storage";
import { useCallback, useEffect, useState } from "react";

export function useStored<T>(key: string, init: T) {
  const [v, setV] = useState<T>(init);
  useEffect(() => {
    try {
      const s = browserStorage.getItem(key);
      if (s !== null) setV(JSON.parse(s) as T);
    } catch {
      /* retain default */
    }
  }, [key]);
  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      setV((prev) => {
        const value = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        try {
          browserStorage.setItem(key, JSON.stringify(value));
        } catch {
          /* ignore */
        }
        return value;
      });
    },
    [key],
  );
  return [v, set] as const;
}
