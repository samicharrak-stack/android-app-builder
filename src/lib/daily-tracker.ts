import { browserStorage } from "@/lib/browser-storage";
export type DailyHabitKey =
  "fajr" | "dhuhr" | "asr" | "maghrib" | "isha" | "adhkarMorning" | "adhkarEvening" | "wird";

export type DailyHabitDef = {
  key: DailyHabitKey;
  label: string;
};

export const DAILY_HABITS: DailyHabitDef[] = [
  { key: "fajr", label: "الفجر" },
  { key: "dhuhr", label: "الظهر" },
  { key: "asr", label: "العصر" },
  { key: "maghrib", label: "المغرب" },
  { key: "isha", label: "العشاء" },
  { key: "adhkarMorning", label: "أذكار الصباح" },
  { key: "adhkarEvening", label: "أذكار المساء" },
  { key: "wird", label: "ورد القرآن" },
];

const KEY_PREFIX = "sakina:daily:v1:";
const EVENT_NAME = "sakina:daily-updated";

export function todayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export const EMPTY_DAILY_HABITS: Record<DailyHabitKey, boolean> = {
  fajr: false,
  dhuhr: false,
  asr: false,
  maghrib: false,
  isha: false,
  adhkarMorning: false,
  adhkarEvening: false,
  wird: false,
};

export function readDailyHabits(day = todayKey()): Record<DailyHabitKey, boolean> {
  const empty: Record<DailyHabitKey, boolean> = { ...EMPTY_DAILY_HABITS };
  if (typeof window === "undefined") return empty;
  try {
    const raw = JSON.parse(browserStorage.getItem(`${KEY_PREFIX}${day}`) ?? "null") as Partial<
      Record<DailyHabitKey, boolean>
    > | null;
    if (!raw || typeof raw !== "object") return empty;
    for (const h of DAILY_HABITS) {
      empty[h.key] = raw[h.key] === true;
    }
  } catch {
    /* ignore */
  }
  return empty;
}

export function toggleDailyHabit(
  key: DailyHabitKey,
  day = todayKey(),
): Record<DailyHabitKey, boolean> {
  const current = readDailyHabits(day);
  const next = { ...current, [key]: !current[key] };
  if (typeof window !== "undefined") {
    try {
      browserStorage.setItem(`${KEY_PREFIX}${day}`, JSON.stringify(next));
      window.dispatchEvent(new Event(EVENT_NAME));
    } catch {
      /* ignore */
    }
  }
  return next;
}

export function countCompletedHabits(state: Record<DailyHabitKey, boolean>): number {
  return DAILY_HABITS.reduce((acc, h) => acc + (state[h.key] ? 1 : 0), 0);
}

export function getSunnahTipOfDay(
  date = new Date(),
): { title: string; subtitle: string; href: string } | null {
  const weekday = date.getDay(); // 0=Sun, 3=Wed, 5=Fri
  if (weekday === 5) {
    return {
      title: "جمعة مباركة · سورة الكهف",
      subtitle: "اقرأ سورة الكهف وأكثر من الصلاة على النبي ﷺ",
      href: "/quran/18",
    };
  }
  if (weekday === 0 || weekday === 3) {
    const target = weekday === 0 ? "الاثنين" : "الخميس";
    return {
      title: `تذكير بسنة الصيام`,
      subtitle: `غداً يوم ${target}، يستحب فيه صيام التطوّع`,
      href: "/reminders",
    };
  }
  try {
    const day = Number(
      new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { day: "numeric" }).format(date),
    );
    if (day === 12 || day === 13 || day === 14) {
      return {
        title: "الأيام البيض",
        subtitle: "اغتنم صيام أيام ١٣ و١٤ و١٥ من الشهر الهجري",
        href: "/reminders",
      };
    }
  } catch {
    /* ignore */
  }
  return null;
}

export function onDailyHabitsUpdated(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT_NAME, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(EVENT_NAME, listener);
    window.removeEventListener("storage", listener);
  };
}
