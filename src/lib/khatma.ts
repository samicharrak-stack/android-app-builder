import { browserStorage } from "@/lib/browser-storage";
export type KhatmaPlan = {
  active: boolean;
  targetDays: 15 | 30 | 60;
  currentPage: number;
  startDate: string;
};

export const TOTAL_QURAN_PAGES = 604;
const KHATMA_KEY = "sakina:khatma:v1";
const KHATMA_EVENT = "sakina:khatma-updated";

export const DEFAULT_KHATMA: KhatmaPlan = {
  active: false,
  targetDays: 30,
  currentPage: 1,
  startDate: "",
};

function emit() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(KHATMA_EVENT));
  }
}

export function readKhatma(): KhatmaPlan {
  if (typeof window === "undefined") return DEFAULT_KHATMA;
  try {
    const raw = JSON.parse(
      browserStorage.getItem(KHATMA_KEY) ?? "null",
    ) as Partial<KhatmaPlan> | null;
    if (raw && typeof raw.currentPage === "number") {
      const targetDays = raw.targetDays === 15 || raw.targetDays === 60 ? raw.targetDays : 30;
      return {
        active: raw.active === true,
        targetDays,
        currentPage: Math.min(TOTAL_QURAN_PAGES, Math.max(1, Math.round(raw.currentPage))),
        startDate: typeof raw.startDate === "string" ? raw.startDate : DEFAULT_KHATMA.startDate,
      };
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_KHATMA;
}

export function saveKhatma(plan: KhatmaPlan) {
  if (typeof window === "undefined") return;
  try {
    browserStorage.setItem(KHATMA_KEY, JSON.stringify(plan));
    emit();
  } catch {
    /* ignore */
  }
}

export function startKhatma(targetDays: 15 | 30 | 60, currentPage = 1): KhatmaPlan {
  const plan: KhatmaPlan = {
    active: true,
    targetDays,
    currentPage: Math.min(TOTAL_QURAN_PAGES, Math.max(1, currentPage)),
    startDate: new Date().toISOString().slice(0, 10),
  };
  saveKhatma(plan);
  return plan;
}

export function updateKhatmaPage(page: number): KhatmaPlan {
  const cur = readKhatma();
  const next: KhatmaPlan = {
    ...cur,
    active: true,
    currentPage: Math.min(TOTAL_QURAN_PAGES, Math.max(1, Math.round(page))),
  };
  saveKhatma(next);
  return next;
}

export function dailyWirdPages(targetDays: 15 | 30 | 60): number {
  return Math.ceil(TOTAL_QURAN_PAGES / targetDays);
}

export function khatmaPercent(currentPage: number): number {
  return Math.min(100, Math.max(0, Math.round((currentPage / TOTAL_QURAN_PAGES) * 100)));
}

export function onKhatmaUpdated(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(KHATMA_EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(KHATMA_EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}
