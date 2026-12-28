import type { AdhanVoiceId } from "./adhan-sounds";
import type { CalcMethodId } from "./cities";
import { prayerDate, prayerTimesForDate } from "./islam";

export const prayerNames = {
  fajr: "الفجر",
  dhuhr: "الظهر",
  asr: "العصر",
  maghrib: "المغرب",
  isha: "العشاء",
} as const;
export type PrayerKey = keyof typeof prayerNames;
export const adhkarNames = {
  morning: "أذكار الصباح",
  evening: "أذكار المساء",
  sleep: "أذكار النوم",
  prayer: "أذكار بعد الصلاة",
} as const;

export const shortAdhkar = [
  "سبحان الله وبحمده، سبحان الله العظيم",
  "لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير",
  "أستغفر الله العظيم وأتوب إليه",
  "اللهم صلِّ وسلم على نبينا محمد",
  "لا حول ولا قوة إلا بالله",
  "سبحان الله، والحمد لله، ولا إله إلا الله، والله أكبر",
  "حسبي الله لا إله إلا هو عليه توكلت وهو رب العرش العظيم",
  "رضيت بالله رباً، وبالإسلام ديناً، وبمحمد ﷺ نبياً",
  "اللهم أعني على ذكرك وشكرك وحسن عبادتك",
  "يا حي يا قيوم برحمتك أستغيث",
  "ربنا آتنا في الدنيا حسنة وفي الآخرة حسنة وقنا عذاب النار",
  "سبحان الله وبحمده عدد خلقه ورضا نفسه وزنة عرشه ومداد كلماته",
] as const;

export const intervalOptions = [1, 2, 3, 4, 6] as const;

export type SunnahPrefs = {
  kahf: boolean;
  fasting: boolean;
  whiteDays: boolean;
};

export const defaultSunnah: SunnahPrefs = {
  kahf: false,
  fasting: false,
  whiteDays: false,
};

export type ReminderPrefs = {
  enabled: boolean;
  prayers: PrayerKey[];
  adhkar: { key: keyof typeof adhkarNames; enabled: boolean; time: string }[];
  location: { lat: number; lng: number; city: string } | null;
  method?: CalcMethodId;
  periodic?: { enabled: boolean; everyHours: number; from: number; to: number };
  adhanSound?: boolean;
  adhanVoice?: AdhanVoiceId;
  sunnah?: SunnahPrefs;
};

export const defaultPeriodic = { enabled: true, everyHours: 2, from: 8, to: 22 };

export const defaultReminders: ReminderPrefs = {
  enabled: false,
  prayers: ["fajr", "dhuhr", "asr", "maghrib", "isha"],
  adhkar: [
    { key: "morning", enabled: false, time: "07:00" },
    { key: "evening", enabled: false, time: "18:00" },
    { key: "sleep", enabled: false, time: "22:00" },
    { key: "prayer", enabled: false, time: "13:00" },
  ],
  location: null,
  periodic: defaultPeriodic,
  adhanSound: true,
  sunnah: defaultSunnah,
};

export type PlannedReminder = {
  id: number;
  title: string;
  body: string;
  at: Date;
  kind: "prayer" | "dhikr";
  prayer?: PrayerKey;
};

/** Android keeps at most ~500 pending alarms; stay well under it. */
export const MAX_SCHEDULED = 400;

function hijriDayNumber(d: Date): number | null {
  try {
    const raw = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { day: "numeric" }).format(d);
    const num = Number(raw);
    return Number.isFinite(num) ? num : null;
  } catch {
    return null;
  }
}

export function makeReminderPlan(prefs: ReminderPrefs, now: Date, days = 30): PlannedReminder[] {
  if (!prefs.enabled) return [];
  const result: PlannedReminder[] = [];
  const periodic = prefs.periodic ?? defaultPeriodic;
  const sunnah = prefs.sunnah ?? defaultSunnah;
  const method = prefs.method ?? "UmmAlQura";

  for (let day = 0; day < days; day++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day);
    if (prefs.location) {
      const times = prayerTimesForDate(
        prefs.location,
        prayerDate(prefs.location, now, day),
        method,
      );
      prefs.prayers.forEach((key, i) => {
        const at = times[key];
        if (Number.isFinite(at.getTime()) && at > now) {
          result.push({
            id: 1000 + day * 10 + i,
            title: `حان الآن موعد أذان ${prayerNames[key]}`,
            body: `حيّ على الصلاة · ${prefs.location?.city ?? "موقعك"}`,
            at,
            kind: "prayer",
            prayer: key,
          });
        }
      });
    }
    prefs.adhkar.forEach((item, i) => {
      if (!item.enabled || !/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time)) return;
      const [hours, minutes] = item.time.split(":").map(Number);
      const at = new Date(date);
      at.setHours(hours ?? 0, minutes ?? 0, 0, 0);
      if (at > now) {
        result.push({
          id: 2000 + day * 10 + i,
          title: adhkarNames[item.key],
          body: "حان موعد ذكرك اليومي · سكينة",
          at,
          kind: "dhikr",
        });
      }
    });
    if (day < 7 && periodic.enabled && periodic.everyHours > 0) {
      for (let h = periodic.from; h <= periodic.to; h += periodic.everyHours) {
        const at = new Date(date);
        at.setHours(h, 15, 0, 0);
        const text = shortAdhkar[(day * 7 + h) % shortAdhkar.length] ?? shortAdhkar[0];
        if (at > now) {
          result.push({ id: 5000 + day * 30 + h, title: "ذكر", body: text, at, kind: "dhikr" });
        }
      }
    }

    // Sunnah reminders
    const weekday = date.getDay(); // 0=Sun, 3=Wed, 5=Fri
    if (sunnah.kahf && weekday === 5) {
      const at = new Date(date);
      at.setHours(9, 0, 0, 0);
      if (at > now) {
        result.push({
          id: 7000 + day,
          title: "سورة الكهف",
          body: "لا تنسَ قراءة سورة الكهف يوم الجمعة · سكينة",
          at,
          kind: "dhikr",
        });
      }
    }
    if (sunnah.fasting && (weekday === 0 || weekday === 3)) {
      const at = new Date(date);
      at.setHours(20, 0, 0, 0);
      if (at > now) {
        const targetDay = weekday === 0 ? "الاثنين" : "الخميس";
        result.push({
          id: 7100 + day,
          title: `صيام ${targetDay}`,
          body: `تذكير بسنة صيام يوم ${targetDay} غداً · سكينة`,
          at,
          kind: "dhikr",
        });
      }
    }
    if (sunnah.whiteDays && hijriDayNumber(date) === 12) {
      const at = new Date(date);
      at.setHours(20, 30, 0, 0);
      if (at > now) {
        result.push({
          id: 7200 + day,
          title: "الأيام البيض",
          body: "تبدأ غداً أيام البيض (١٣، ١٤، ١٥) من الشهر الهجري · سكينة",
          at,
          kind: "dhikr",
        });
      }
    }
  }
  return result.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX_SCHEDULED);
}
