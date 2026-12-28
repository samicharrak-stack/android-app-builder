import { browserStorage } from "@/lib/browser-storage";
export type LastReadPosition = {
  surah: number;
  ayah?: number;
  page: number;
  name: string;
  updatedAt: number;
};

export type QuranBookmark = {
  id: string;
  surah: number;
  ayah?: number;
  page: number;
  name: string;
  textSnippet: string;
  createdAt: number;
};

const LAST_READ_KEY = "sakina:last-read:v1";
const BOOKMARKS_KEY = "sakina:bookmarks:v1";
const EVENT_NAME = "sakina:reading-updated";

function emitUpdate() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(EVENT_NAME));
  }
}

export function readLastRead(): LastReadPosition | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = JSON.parse(
      browserStorage.getItem(LAST_READ_KEY) ?? "null",
    ) as Partial<LastReadPosition> | null;
    if (
      raw &&
      typeof raw.surah === "number" &&
      typeof raw.page === "number" &&
      typeof raw.name === "string"
    ) {
      return {
        surah: raw.surah,
        page: raw.page,
        name: raw.name,
        updatedAt: typeof raw.updatedAt === "number" ? raw.updatedAt : Date.now(),
        ...(typeof raw.ayah === "number" ? { ayah: raw.ayah } : {}),
      };
    }
  } catch {
    /* ignore */
  }
  return null;
}

export function saveLastRead(pos: Omit<LastReadPosition, "updatedAt">) {
  if (typeof window === "undefined") return;
  try {
    const payload: LastReadPosition = { ...pos, updatedAt: Date.now() };
    browserStorage.setItem(LAST_READ_KEY, JSON.stringify(payload));
    emitUpdate();
  } catch {
    /* ignore */
  }
}

export function readBookmarks(): QuranBookmark[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(browserStorage.getItem(BOOKMARKS_KEY) ?? "[]");
    return Array.isArray(parsed) ? (parsed as QuranBookmark[]) : [];
  } catch {
    return [];
  }
}

export function makeBookmarkId(surah: number, ayah?: number, page?: number): string {
  if (typeof ayah === "number") return `s${surah}:a${ayah}`;
  return `p${page ?? 1}`;
}

export function isBookmarked(id: string): boolean {
  return readBookmarks().some((b) => b.id === id);
}

export function toggleBookmark(item: Omit<QuranBookmark, "createdAt">): boolean {
  if (typeof window === "undefined") return false;
  const current = readBookmarks();
  const exists = current.some((b) => b.id === item.id);
  const next = exists
    ? current.filter((b) => b.id !== item.id)
    : [{ ...item, createdAt: Date.now() }, ...current].slice(0, 100);
  try {
    browserStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
    emitUpdate();
  } catch {
    /* ignore */
  }
  return !exists;
}

export function removeBookmark(id: string) {
  if (typeof window === "undefined") return;
  const next = readBookmarks().filter((b) => b.id !== id);
  try {
    browserStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
    emitUpdate();
  } catch {
    /* ignore */
  }
}

export function onReadingUpdated(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT_NAME, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(EVENT_NAME, listener);
    window.removeEventListener("storage", listener);
  };
}
