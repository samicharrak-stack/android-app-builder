import { browserStorage } from "@/lib/browser-storage";
import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import { withNativeInteraction } from "./native-interaction";
import {
  CalculationMethod,
  CalculationParameters as Parameters,
  Coordinates,
  PrayerTimes,
  Qibla,
  type CalculationParameters,
} from "adhan";
import tzLookup from "tz-lookup";
import { CITIES, nearestBundledCity, type CalcMethodId, type CityPreset } from "./cities";
import { ayahAudioUrl, DEFAULT_RECITER, firstAyahNumber, loadQuran } from "./quran-data";

export const toAr = (s: string | number) =>
  String(s).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);

export const PRAYER_KEYS = [
  ["Fajr", "الفجر"],
  ["Dhuhr", "الظهر"],
  ["Asr", "العصر"],
  ["Maghrib", "المغرب"],
  ["Isha", "العشاء"],
] as const;

export type Coords = {
  lat: number;
  lng: number;
  city: string;
  source?: "gps" | "city" | "default";
  method?: CalcMethodId;
};

export const KAABA = { lat: 21.422487, lng: 39.826206 } as const;
const LAST_POS_KEY = "sakina:last-pos";
const METHOD_KEY = "sakina:calc-method";
const OFFSET_KEY = "sakina:prayer-offset-min";

export function readPrayerOffset(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = Number(browserStorage.getItem(OFFSET_KEY) ?? "0");
    if (Number.isFinite(raw)) return Math.max(-15, Math.min(15, Math.round(raw)));
  } catch {
    /* ignore */
  }
  return 0;
}

export function savePrayerOffset(minutes: number) {
  const clamped = Math.max(-15, Math.min(15, Math.round(minutes)));
  try {
    browserStorage.setItem(OFFSET_KEY, String(clamped));
    window.dispatchEvent(new Event("sakina:prayer-settings"));
  } catch {
    /* ignore */
  }
}

export function calcParameters(id: CalcMethodId = "UmmAlQura"): CalculationParameters {
  switch (id) {
    case "Morocco":
      return new Parameters("Other", 19, 17);
    case "MuslimWorldLeague":
      return CalculationMethod.MuslimWorldLeague();
    case "Egyptian":
      return CalculationMethod.Egyptian();
    case "Karachi":
      return CalculationMethod.Karachi();
    case "NorthAmerica":
      return CalculationMethod.NorthAmerica();
    case "Kuwait":
      return CalculationMethod.Kuwait();
    case "Qatar":
      return CalculationMethod.Qatar();
    case "Dubai":
      return CalculationMethod.Dubai();
    case "Turkey":
      return CalculationMethod.Turkey();
    case "UmmAlQura":
    default:
      return CalculationMethod.UmmAlQura();
  }
}

export function readCalcMethod(): CalcMethodId {
  if (typeof window === "undefined") return "UmmAlQura";
  const saved = readSavedCoords();
  // Country/city choice owns the method; ignore legacy manual overrides.
  return (
    saved?.method ??
    nearestBundledCity(saved?.lat ?? KAABA.lat, saved?.lng ?? KAABA.lng)?.method ??
    "UmmAlQura"
  );
}

export function saveCalcMethod(method: CalcMethodId) {
  try {
    browserStorage.setItem(METHOD_KEY, method);
    window.dispatchEvent(new Event("sakina:prayer-settings"));
  } catch {
    /* ignore */
  }
}

export function readSavedCoords(): Coords | null {
  if (typeof window === "undefined") return null;
  try {
    const v = JSON.parse(browserStorage.getItem(LAST_POS_KEY) ?? "null") as Partial<Coords> | null;
    if (
      v &&
      typeof v.lat === "number" &&
      typeof v.lng === "number" &&
      Number.isFinite(v.lat) &&
      Number.isFinite(v.lng) &&
      Math.abs(v.lat) <= 90 &&
      Math.abs(v.lng) <= 180
    ) {
      return {
        lat: v.lat,
        lng: v.lng,
        city: typeof v.city === "string" && v.city ? v.city : "موقعك",
        source: v.source ?? "city",
        ...(v.method ? { method: v.method } : {}),
      };
    }
  } catch {
    /* ignore */
  }
  return null;
}

export function saveCoords(c: Coords) {
  try {
    browserStorage.setItem(LAST_POS_KEY, JSON.stringify(c));
  } catch {
    /* ignore */
  }
}

export function selectCityPreset(city: CityPreset): Coords {
  const c: Coords = {
    lat: city.lat,
    lng: city.lng,
    city: city.name,
    source: "city",
    method: city.method,
  };
  saveCoords(c);
  saveCalcMethod(city.method);
  return c;
}

/** Instant offline-safe initial location (never blocks for 20s waiting on GPS or internet). */
export function getInitialCoords(): Coords {
  const saved = readSavedCoords();
  if (saved) return saved;
  const makkah = CITIES[0]!;
  return {
    lat: makkah.lat,
    lng: makkah.lng,
    city: makkah.name,
    source: "default",
    method: makkah.method,
  };
}

async function resolveCityName(lat: number, lng: number): Promise<string> {
  const last = readSavedCoords();
  const nearSaved =
    last && Math.abs(last.lat - lat) < 0.15 && Math.abs(last.lng - lng) < 0.15 ? last.city : null;
  const nearest = nearestBundledCity(lat, lng);
  // When offline, skip the network call immediately and use the nearest bundled city.
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return nearSaved ?? nearest?.name ?? "موقعك الحالي";
  }
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 3500);
    const r = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=ar`,
      { signal: ctl.signal },
    );
    clearTimeout(timer);
    if (!r.ok) return nearSaved ?? nearest?.name ?? "موقعك الحالي";
    const j = (await r.json()) as {
      city?: string;
      locality?: string;
      principalSubdivision?: string;
    };
    return (
      j.city || j.locality || j.principalSubdivision || nearSaved || nearest?.name || "موقعك الحالي"
    );
  } catch {
    return nearSaved ?? nearest?.name ?? "موقعك الحالي";
  }
}

async function rawGpsPosition(): Promise<{ lat: number; lng: number } | null> {
  const opts = { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 };
  if (Capacitor.isNativePlatform()) {
    try {
      let perm = await Geolocation.checkPermissions();
      if (perm.location !== "granted" && perm.coarseLocation !== "granted") {
        perm = await withNativeInteraction(() =>
          Geolocation.requestPermissions({ permissions: ["location", "coarseLocation"] }),
        );
      }
      if (perm.location !== "granted" && perm.coarseLocation !== "granted") {
        throw new Error("GPS_PERMISSION_DENIED");
      }
      const p = await Geolocation.getCurrentPosition({
        ...opts,
        enableHighAccuracy: perm.location === "granted",
      }).catch(() =>
        Geolocation.getCurrentPosition({
          enableHighAccuracy: false,
          timeout: 8000,
          maximumAge: 3600000,
        }),
      );
      return { lat: p.coords.latitude, lng: p.coords.longitude };
    } catch (error) {
      if (error instanceof Error && error.message === "GPS_PERMISSION_DENIED") {
        throw new Error("اسمح لسكينة بالوصول إلى الموقع من إعدادات الهاتف، أو اختر مدينتك يدوياً.");
      }
      // Phones without Google services (Huawei, many Chinese ROMs) fail in the native plugin;
      // fall back to the WebView's own location, which uses the system GPS.
    }
  }
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (error) => {
        if (error.code === 1)
          reject(
            new Error(
              "اسمح بالوصول إلى الموقع من إعدادات المتصفح أو الهاتف، أو اختر مدينتك يدوياً.",
            ),
          );
        else resolve(null);
      },
      opts,
    );
  });
}

/** Actively request GPS position (works offline via satellite/cached device GPS). */
export async function locateViaGps(): Promise<Coords | null> {
  const pos = await rawGpsPosition();
  if (!pos) return null;
  const nearest = nearestBundledCity(pos.lat, pos.lng);
  const city = await resolveCityName(pos.lat, pos.lng);
  const method = nearest?.method ?? readCalcMethod();
  const coords: Coords = { lat: pos.lat, lng: pos.lng, city, source: "gps", method };
  saveCoords(coords);
  saveCalcMethod(method);
  return coords;
}

export async function getCoords(): Promise<Coords> {
  const saved = readSavedCoords();
  if (saved) return saved;
  const gps = await locateViaGps().catch(() => null);
  if (gps) return gps;
  return getInitialCoords();
}

export function prayerTimeZone(c: { lat: number; lng: number }): string {
  return tzLookup(c.lat, c.lng);
}

/** Convert an instant to the calendar date in the selected city, not the device zone. */
export function prayerDate(c: { lat: number; lng: number }, instant: Date, offset = 0): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: prayerTimeZone(c),
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(instant);
  const value = (key: string) => Number(parts.find((p) => p.type === key)?.value ?? 1);
  return new Date(value("year"), value("month") - 1, value("day") + offset, 12);
}

/** One calculation path for the screen, foreground alerts and native alarms. */
export function prayerTimesForDate(
  c: { lat: number; lng: number },
  day: Date,
  method: CalcMethodId,
) {
  const params = calcParameters(method);
  if (method === "UmmAlQura") {
    const month = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { month: "numeric" }).format(
      day,
    );
    if (Number(month) === 9) params.ishaInterval = 120;
  }
  const offset = readPrayerOffset();
  if (offset !== 0) {
    params.adjustments.fajr += offset;
    params.adjustments.dhuhr += offset;
    params.adjustments.asr += offset;
    params.adjustments.maghrib += offset;
    params.adjustments.isha += offset;
  }
  return new PrayerTimes(new Coordinates(c.lat, c.lng), day, params);
}

export function prayerTimeText(d: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(d);
}

export function hijriToday(d = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-latn", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).formatToParts(d);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
    const text = `${get("day")} ${get("month")} ${get("year")}`.trim();
    return text || d.toLocaleDateString("ar");
  } catch {
    return "";
  }
}

/** Prayer times computed 100% offline on the device via adhan. */
export function computeTimings(
  c: Coords,
  instant = new Date(),
  method: CalcMethodId = readCalcMethod(),
) {
  const day = prayerDate(c, instant);
  const timeZone = prayerTimeZone(c);
  const pt = prayerTimesForDate(c, day, method);
  const tomorrow = prayerTimesForDate(c, prayerDate(c, instant, 1), method);
  const map = {
    Fajr: pt.fajr,
    Dhuhr: pt.dhuhr,
    Asr: pt.asr,
    Maghrib: pt.maghrib,
    Isha: pt.isha,
  } as const;
  return {
    times: PRAYER_KEYS.map(([k, name]) => ({
      key: k,
      name,
      time: prayerTimeText(map[k], timeZone),
      at: map[k].getTime(),
    })),
    tomorrowFajr: tomorrow.fajr.getTime(),
    timeZone,
    hijri: hijriToday(day),
  };
}

export async function fetchTimings(c: Coords, method?: CalcMethodId) {
  return computeTimings(c, new Date(), method ?? readCalcMethod());
}

/** Great-circle Qibla bearing in degrees clockwise from true North (0..360). */
export function qiblaBearing(lat: number, lng: number): number {
  return Qibla(new Coordinates(lat, lng));
}

/** Great-circle distance to the Kaaba in kilometers (Haversine). */
export function distanceToKaabaKm(lat: number, lng: number): number {
  const r = Math.PI / 180;
  const dLat = (KAABA.lat - lat) * r;
  const dLng = (KAABA.lng - lng) * r;
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat * r) * Math.cos(KAABA.lat * r) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export type Surah = {
  number: number;
  name: string;
  englishName: string;
  numberOfAyahs: number;
  revelationType: string;
};

export async function fetchSurahs(): Promise<Surah[]> {
  const q = await loadQuran();
  return q.map((s) => ({
    number: s.n,
    name: s.name,
    englishName: s.en,
    numberOfAyahs: s.a.length,
    revelationType: s.t === "M" ? "Meccan" : "Medinan",
  }));
}

export type Ayah = { number: number; numberInSurah: number; text: string; audio: string };

export async function fetchSurah(
  n: number,
  reciterId = DEFAULT_RECITER,
): Promise<{ name: string; ayahs: Ayah[] }> {
  if (!Number.isInteger(n) || n < 1 || n > 114) throw new Error("رقم السورة غير صحيح");
  const q = await loadQuran();
  const s = q[n - 1]!;
  const first = firstAyahNumber(q, n);
  return {
    name: s.name,
    ayahs: s.a.map((text, i) => ({
      number: first + i,
      numberInSurah: i + 1,
      text: text.replace(/^\uFEFF/, ""),
      audio: ayahAudioUrl(n, i + 1, reciterId),
    })),
  };
}

export async function fetchAyahOfDay(reciterId = DEFAULT_RECITER) {
  const day = Math.floor(Date.now() / 86400000);
  const g = ((day * 97) % 6236) + 1;
  const q = await loadQuran();
  let s = 1;
  while (s < 114 && firstAyahNumber(q, s + 1) <= g) s++;
  const idx = g - firstAyahNumber(q, s);
  const surah = q[s - 1]!;
  return {
    text: (surah.a[idx] ?? "").replace(/^\uFEFF/, ""),
    audio: ayahAudioUrl(s, idx + 1, reciterId),
    numberInSurah: idx + 1,
    surah: { name: surah.name, number: s },
  };
}

export const ADHKAR: Record<
  "morning" | "evening" | "sleep" | "prayer",
  { title: string; items: { text: string; count: number }[] }
> = {
  morning: {
    title: "أذكار الصباح",
    items: [
      {
        text: "أَعُوذُ بِاللهِ مِنَ الشَّيْطَانِ الرَّجِيمِ ﴿اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ﴾",
        count: 1,
      },
      {
        text: "بِسْمِ اللهِ الرَّحْمَٰنِ الرَّحِيمِ ﴿قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ﴾",
        count: 3,
      },
      {
        text: "بِسْمِ اللهِ الرَّحْمَٰنِ الرَّحِيمِ ﴿قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۝ مِنْ شَرِّ مَا خَلَقَ ۝ وَمِنْ شَرِّ غَاسِقٍ إِذَا وَقَبَ ۝ وَمِنْ شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ ۝ وَمِنْ شَرِّ حَاسِدٍ إِذَا حَسَدَ﴾",
        count: 3,
      },
      {
        text: "بِسْمِ اللهِ الرَّحْمَٰنِ الرَّحِيمِ ﴿قُلْ أَعُوذُ بِرَبِّ النَّاسِ ۝ مَلِكِ النَّاسِ ۝ إِلَٰهِ النَّاسِ ۝ مِنْ شَرِّ الْوَسْوَاسِ الْخَنَّاسِ ۝ الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ ۝ مِنَ الْجِنَّةِ وَالنَّاسِ﴾",
        count: 3,
      },
      {
        text: "أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذَا الْيَوْمِ وَخَيْرَ مَا بَعْدَهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذَا الْيَوْمِ وَشَرِّ مَا بَعْدَهُ، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ",
        count: 1,
      },
      {
        text: "اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ",
        count: 1,
      },
      {
        text: "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ",
        count: 1,
      },
      {
        text: "اللَّهُمَّ إِنِّي أَصْبَحْتُ أُشْهِدُكَ، وَأُشْهِدُ حَمَلَةَ عَرْشِكَ، وَمَلَائِكَتَكَ، وَجَمِيعَ خَلْقِكَ، أَنَّكَ أَنْتَ اللهُ لَا إِلَهَ إِلَّا أَنْتَ وَحْدَكَ لَا شَرِيكَ لَكَ، وَأَنَّ مُحَمَّدًا عَبْدُكَ وَرَسُولُكَ",
        count: 4,
      },
      {
        text: "اللَّهُمَّ مَا أَصْبَحَ بِي مِنْ نِعْمَةٍ أَوْ بِأَحَدٍ مِنْ خَلْقِكَ فَمِنْكَ وَحْدَكَ لَا شَرِيكَ لَكَ، فَلَكَ الْحَمْدُ وَلَكَ الشُّكْرُ",
        count: 1,
      },
      {
        text: "اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي، لَا إِلَهَ إِلَّا أَنْتَ. اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْكُفْرِ وَالْفَقْرِ، وَأَعُوذُ بِكَ مِنْ عَذَابِ الْقَبْرِ، لَا إِلَهَ إِلَّا أَنْتَ",
        count: 3,
      },
      {
        text: "حَسْبِيَ اللهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ",
        count: 7,
      },
      {
        text: "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ، اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي دِينِي وَدُنْيَايَ وَأَهْلِي وَمَالِي، اللَّهُمَّ اسْتُرْ عَوْرَاتِي وَآمِنْ رَوْعَاتِي، اللَّهُمَّ احْفَظْنِي مِنْ بَيْنِ يَدَيَّ وَمِنْ خَلْفِي، وَعَنْ يَمِينِي وَعَنْ شِمَالِي، وَمِنْ فَوْقِي، وَأَعُوذُ بِعَظَمَتِكَ أَنْ أُغْتَالَ مِنْ تَحْتِي",
        count: 1,
      },
      {
        text: "اللَّهُمَّ عَالِمَ الْغَيْبِ وَالشَّهَادَةِ فَاطِرَ السَّمَاوَاتِ وَالْأَرْضِ، رَبَّ كُلِّ شَيْءٍ وَمَلِيكَهُ، أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا أَنْتَ، أَعُوذُ بِكَ مِنْ شَرِّ نَفْسِي، وَمِنْ شَرِّ الشَّيْطَانِ وَشِرْكِهِ، وَأَنْ أَقْتَرِفَ عَلَى نَفْسِي سُوءًا أَوْ أَجُرَّهُ إِلَى مُسْلِمٍ",
        count: 1,
      },
      {
        text: "بِسْمِ اللهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ",
        count: 3,
      },
      {
        text: "رَضِيتُ بِاللهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ ﷺ نَبِيًّا",
        count: 3,
      },
      {
        text: "يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ، وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ",
        count: 1,
      },
      {
        text: "أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ رَبِّ الْعَالَمِينَ، اللَّهُمَّ إِنِّي أَسْأَلُكَ خَيْرَ هَذَا الْيَوْمِ: فَتْحَهُ، وَنَصْرَهُ، وَنُورَهُ، وَبَرَكَتَهُ، وَهُدَاهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِيهِ وَشَرِّ مَا بَعْدَهُ",
        count: 1,
      },
      {
        text: "أَصْبَحْنَا عَلَى فِطْرَةِ الْإِسْلَامِ، وَعَلَى كَلِمَةِ الْإِخْلَاصِ، وَعَلَى دِينِ نَبِيِّنَا مُحَمَّدٍ ﷺ، وَعَلَى مِلَّةِ أَبِينَا إِبْرَاهِيمَ، حَنِيفًا مُسْلِمًا وَمَا كَانَ مِنَ الْمُشْرِكِينَ",
        count: 1,
      },
      {
        text: "سُبْحَانَ اللهِ وَبِحَمْدِهِ: عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ",
        count: 3,
      },
      {
        text: "اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا",
        count: 1,
      },
      {
        text: "لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ",
        count: 10,
      },
      {
        text: "لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ",
        count: 100,
      },
      { text: "سُبْحَانَ اللهِ وَبِحَمْدِهِ", count: 100 },
      { text: "أَسْتَغْفِرُ اللهَ وَأَتُوبُ إِلَيْهِ", count: 100 },
    ],
  },
  evening: {
    title: "أذكار المساء",
    items: [
      {
        text: "أَعُوذُ بِاللهِ مِنَ الشَّيْطَانِ الرَّجِيمِ ﴿اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ﴾",
        count: 1,
      },
      {
        text: "بِسْمِ اللهِ الرَّحْمَٰنِ الرَّحِيمِ ﴿قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ﴾",
        count: 3,
      },
      {
        text: "بِسْمِ اللهِ الرَّحْمَٰنِ الرَّحِيمِ ﴿قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۝ مِنْ شَرِّ مَا خَلَقَ ۝ وَمِنْ شَرِّ غَاسِقٍ إِذَا وَقَبَ ۝ وَمِنْ شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ ۝ وَمِنْ شَرِّ حَاسِدٍ إِذَا حَسَدَ﴾",
        count: 3,
      },
      {
        text: "بِسْمِ اللهِ الرَّحْمَٰنِ الرَّحِيمِ ﴿قُلْ أَعُوذُ بِرَبِّ النَّاسِ ۝ مَلِكِ النَّاسِ ۝ إِلَٰهِ النَّاسِ ۝ مِنْ شَرِّ الْوَسْوَاسِ الْخَنَّاسِ ۝ الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ ۝ مِنَ الْجِنَّةِ وَالنَّاسِ﴾",
        count: 3,
      },
      {
        text: "أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذِهِ اللَّيْلَةِ وَخَيْرَ مَا بَعْدَهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذِهِ اللَّيْلَةِ وَشَرِّ مَا بَعْدَهَا، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ",
        count: 1,
      },
      {
        text: "اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ",
        count: 1,
      },
      {
        text: "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ",
        count: 1,
      },
      {
        text: "اللَّهُمَّ إِنِّي أَمْسَيْتُ أُشْهِدُكَ، وَأُشْهِدُ حَمَلَةَ عَرْشِكَ، وَمَلَائِكَتَكَ، وَجَمِيعَ خَلْقِكَ، أَنَّكَ أَنْتَ اللهُ لَا إِلَهَ إِلَّا أَنْتَ وَحْدَكَ لَا شَرِيكَ لَكَ، وَأَنَّ مُحَمَّدًا عَبْدُكَ وَرَسُولُكَ",
        count: 4,
      },
      {
        text: "اللَّهُمَّ مَا أَمْسَى بِي مِنْ نِعْمَةٍ أَوْ بِأَحَدٍ مِنْ خَلْقِكَ فَمِنْكَ وَحْدَكَ لَا شَرِيكَ لَكَ، فَلَكَ الْحَمْدُ وَلَكَ الشُّكْرُ",
        count: 1,
      },
      {
        text: "اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي، لَا إِلَهَ إِلَّا أَنْتَ. اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْكُفْرِ وَالْفَقْرِ، وَأَعُوذُ بِكَ مِنْ عَذَابِ الْقَبْرِ، لَا إِلَهَ إِلَّا أَنْتَ",
        count: 3,
      },
      {
        text: "حَسْبِيَ اللهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ",
        count: 7,
      },
      {
        text: "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ، اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي دِينِي وَدُنْيَايَ وَأَهْلِي وَمَالِي، اللَّهُمَّ اسْتُرْ عَوْرَاتِي وَآمِنْ رَوْعَاتِي، اللَّهُمَّ احْفَظْنِي مِنْ بَيْنِ يَدَيَّ وَمِنْ خَلْفِي، وَعَنْ يَمِينِي وَعَنْ شِمَالِي، وَمِنْ فَوْقِي، وَأَعُوذُ بِعَظَمَتِكَ أَنْ أُغْتَالَ مِنْ تَحْتِي",
        count: 1,
      },
      {
        text: "اللَّهُمَّ عَالِمَ الْغَيْبِ وَالشَّهَادَةِ فَاطِرَ السَّمَاوَاتِ وَالْأَرْضِ، رَبَّ كُلِّ شَيْءٍ وَمَلِيكَهُ، أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا أَنْتَ، أَعُوذُ بِكَ مِنْ شَرِّ نَفْسِي، وَمِنْ شَرِّ الشَّيْطَانِ وَشِرْكِهِ، وَأَنْ أَقْتَرِفَ عَلَى نَفْسِي سُوءًا أَوْ أَجُرَّهُ إِلَى مُسْلِمٍ",
        count: 1,
      },
      {
        text: "بِسْمِ اللهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ",
        count: 3,
      },
      {
        text: "رَضِيتُ بِاللهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ ﷺ نَبِيًّا",
        count: 3,
      },
      {
        text: "يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ، وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ",
        count: 1,
      },
      {
        text: "أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ رَبِّ الْعَالَمِينَ، اللَّهُمَّ إِنِّي أَسْأَلُكَ خَيْرَ هَذِهِ اللَّيْلَةِ: فَتْحَهَا، وَنَصْرَهَا، وَنُورَهَا، وَبَرَكَتَهَا، وَهُدَاهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِيهَا وَشَرِّ مَا بَعْدَهَا",
        count: 1,
      },
      {
        text: "أَمْسَيْنَا عَلَى فِطْرَةِ الْإِسْلَامِ، وَعَلَى كَلِمَةِ الْإِخْلَاصِ، وَعَلَى دِينِ نَبِيِّنَا مُحَمَّدٍ ﷺ، وَعَلَى مِلَّةِ أَبِينَا إِبْرَاهِيمَ، حَنِيفًا مُسْلِمًا وَمَا كَانَ مِنَ الْمُشْرِكِينَ",
        count: 1,
      },
      { text: "أَعُوذُ بِكَلِمَاتِ اللهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ", count: 3 },
      { text: "اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ", count: 10 },
      {
        text: "لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ",
        count: 10,
      },
      { text: "سُبْحَانَ اللهِ وَبِحَمْدِهِ", count: 100 },
    ],
  },
  sleep: {
    title: "أذكار النوم",
    items: [
      {
        text: "يَجْمَعُ كَفَّيْهِ ثُمَّ يَنْفُثُ فِيهِمَا وَيَقْرَأُ: الْإِخْلَاصَ وَالْفَلَقَ وَالنَّاسَ، ثُمَّ يَمْسَحُ بِهِمَا مَا اسْتَطَاعَ مِنْ جَسَدِهِ، يَبْدَأُ بِرَأْسِهِ وَوَجْهِهِ وَمَا أَقْبَلَ مِنْ جَسَدِهِ",
        count: 3,
      },
      {
        text: "أَعُوذُ بِاللهِ مِنَ الشَّيْطَانِ الرَّجِيمِ ﴿اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ﴾",
        count: 1,
      },
      {
        text: "﴿آمَنَ الرَّسُولُ بِمَا أُنْزِلَ إِلَيْهِ مِنْ رَبِّهِ وَالْمُؤْمِنُونَ ۚ كُلٌّ آمَنَ بِاللَّهِ وَمَلَائِكَتِهِ وَكُتُبِهِ وَرُسُلِهِ لَا نُفَرِّقُ بَيْنَ أَحَدٍ مِنْ رُسُلِهِ ۚ وَقَالُوا سَمِعْنَا وَأَطَعْنَا ۖ غُفْرَانَكَ رَبَّنَا وَإِلَيْكَ الْمَصِيرُ ۝ لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا ۚ لَهَا مَا كَسَبَتْ وَعَلَيْهَا مَا اكْتَسَبَتْ ۗ رَبَّنَا لَا تُؤَاخِذْنَا إِنْ نَسِينَا أَوْ أَخْطَأْنَا ۚ رَبَّنَا وَلَا تَحْمِلْ عَلَيْنَا إِصْرًا كَمَا حَمَلْتَهُ عَلَى الَّذِينَ مِنْ قَبْلِنَا ۚ رَبَّنَا وَلَا تُحَمِّلْنَا مَا لَا طَاقَةَ لَنَا بِهِ ۖ وَاعْفُ عَنَّا وَاغْفِرْ لَنَا وَارْحَمْنَا ۚ أَنْتَ مَوْلَانَا فَانْصُرْنَا عَلَى الْقَوْمِ الْكَافِرِينَ﴾",
        count: 1,
      },
      {
        text: "بِاسْمِكَ رَبِّي وَضَعْتُ جَنْبِي، وَبِكَ أَرْفَعُهُ، فَإِنْ أَمْسَكْتَ نَفْسِي فَارْحَمْهَا، وَإِنْ أَرْسَلْتَهَا فَاحْفَظْهَا بِمَا تَحْفَظُ بِهِ عِبَادَكَ الصَّالِحِينَ",
        count: 1,
      },
      {
        text: "اللَّهُمَّ إِنَّكَ خَلَقْتَ نَفْسِي وَأَنْتَ تَوَفَّاهَا، لَكَ مَمَاتُهَا وَمَحْيَاهَا، إِنْ أَحْيَيْتَهَا فَاحْفَظْهَا، وَإِنْ أَمَتَّهَا فَاغْفِرْ لَهَا، اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَافِيَةَ",
        count: 1,
      },
      { text: "اللَّهُمَّ قِنِي عَذَابَكَ يَوْمَ تَبْعَثُ عِبَادَكَ", count: 3 },
      { text: "بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا", count: 1 },
      { text: "سُبْحَانَ اللهِ", count: 33 },
      { text: "الْحَمْدُ لِلَّهِ", count: 33 },
      { text: "اللهُ أَكْبَرُ", count: 34 },
      {
        text: "اللَّهُمَّ رَبَّ السَّمَاوَاتِ السَّبْعِ وَرَبَّ الْعَرْشِ الْعَظِيمِ، رَبَّنَا وَرَبَّ كُلِّ شَيْءٍ، فَالِقَ الْحَبِّ وَالنَّوَى، وَمُنْزِلَ التَّوْرَاةِ وَالْإِنْجِيلِ وَالْفُرْقَانِ، أَعُوذُ بِكَ مِنْ شَرِّ كُلِّ شَيْءٍ أَنْتَ آخِذٌ بِنَاصِيَتِهِ، اللَّهُمَّ أَنْتَ الْأَوَّلُ فَلَيْسَ قَبْلَكَ شَيْءٌ، وَأَنْتَ الْآخِرُ فَلَيْسَ بَعْدَكَ شَيْءٌ، وَأَنْتَ الظَّاهِرُ فَلَيْسَ فَوْقَكَ شَيْءٌ، وَأَنْتَ الْبَاطِنُ فَلَيْسَ دُونَكَ شَيْءٌ، اقْضِ عَنَّا الدَّيْنَ وَأَغْنِنَا مِنَ الْفَقْرِ",
        count: 1,
      },
      {
        text: "الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنَا وَسَقَانَا، وَكَفَانَا، وَآوَانَا، فَكَمْ مِمَّنْ لَا كَافِيَ لَهُ وَلَا مُؤْوِيَ",
        count: 1,
      },
      {
        text: "اللَّهُمَّ عَالِمَ الْغَيْبِ وَالشَّهَادَةِ فَاطِرَ السَّمَاوَاتِ وَالْأَرْضِ، رَبَّ كُلِّ شَيْءٍ وَمَلِيكَهُ، أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا أَنْتَ، أَعُوذُ بِكَ مِنْ شَرِّ نَفْسِي، وَمِنْ شَرِّ الشَّيْطَانِ وَشِرْكِهِ، وَأَنْ أَقْتَرِفَ عَلَى نَفْسِي سُوءًا أَوْ أَجُرَّهُ إِلَى مُسْلِمٍ",
        count: 1,
      },
      {
        text: "اللَّهُمَّ أَسْلَمْتُ نَفْسِي إِلَيْكَ، وَفَوَّضْتُ أَمْرِي إِلَيْكَ، وَوَجَّهْتُ وَجْهِي إِلَيْكَ، وَأَلْجَأْتُ ظَهْرِي إِلَيْكَ، رَغْبَةً وَرَهْبَةً إِلَيْكَ، لَا مَلْجَأَ وَلَا مَنْجَا مِنْكَ إِلَّا إِلَيْكَ، آمَنْتُ بِكِتَابِكَ الَّذِي أَنْزَلْتَ، وَبِنَبِيِّكَ الَّذِي أَرْسَلْتَ",
        count: 1,
      },
    ],
  },
  prayer: {
    title: "أذكار بعد الصلاة",
    items: [
      { text: "أَسْتَغْفِرُ اللهَ", count: 3 },
      {
        text: "اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ",
        count: 1,
      },
      { text: "سُبْحَانَ اللهِ", count: 33 },
      { text: "الْحَمْدُ لِلَّهِ", count: 33 },
      { text: "اللهُ أَكْبَرُ", count: 33 },
    ],
  },
};
