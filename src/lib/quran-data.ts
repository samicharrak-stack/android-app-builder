/**
 * Full Quran text ships bundled with the app (public/quran.json), so reading works 100% offline.
 * Selected surahs by the default reciter (Al-Banna) ship in public/audio; the rest streams online.
 */
export type QuranSurah = { n: number; name: string; en: string; t: "M" | "D"; a: string[] };

export type Reciter = {
  id: string;
  name: string;
  style: string;
  kbPerAyah: number;
};

/** Verified CORS-enabled reciters on everyayah.com; the first is the default. */
export const RECITERS: Reciter[] = [
  {
    id: "Mahmoud_Ali_Al_Banna_32kbps",
    name: "محمود علي البنا",
    style: "مرتل · ٣٢ ك.ب",
    kbPerAyah: 30,
  },
  { id: "Alafasy_64kbps", name: "مشاري راشد العفاسي", style: "مرتل · ٦٤ ك.ب", kbPerAyah: 48 },
  { id: "Husary_64kbps", name: "محمود خليل الحصري", style: "مرتل · ٦٤ ك.ب", kbPerAyah: 44 },
  { id: "Husary_Muallim_128kbps", name: "الحصري (المعلم)", style: "معلم · ١٢٨ ك.ب", kbPerAyah: 95 },
  {
    id: "Abdul_Basit_Murattal_64kbps",
    name: "عبد الباسط عبد الصمد",
    style: "مرتل · ٦٤ ك.ب",
    kbPerAyah: 42,
  },
  {
    id: "Abdul_Basit_Mujawwad_128kbps",
    name: "عبد الباسط (مجود)",
    style: "مجود · ١٢٨ ك.ب",
    kbPerAyah: 110,
  },
  {
    id: "Minshawy_Murattal_128kbps",
    name: "محمد صديق المنشاوي",
    style: "مرتل · ١٢٨ ك.ب",
    kbPerAyah: 95,
  },
  {
    id: "Minshawy_Mujawwad_64kbps",
    name: "المنشاوي (مجود)",
    style: "مجود · ٦٤ ك.ب",
    kbPerAyah: 60,
  },
  {
    id: "Mohammad_al_Tablaway_64kbps",
    name: "محمد الطبلاوي",
    style: "مرتل · ٦٤ ك.ب",
    kbPerAyah: 48,
  },
  { id: "Maher_AlMuaiqly_64kbps", name: "ماهر المعيقلي", style: "مرتل · ٦٤ ك.ب", kbPerAyah: 50 },
  {
    id: "Abdurrahmaan_As-Sudais_64kbps",
    name: "عبد الرحمن السديس",
    style: "مرتل · ٦٤ ك.ب",
    kbPerAyah: 45,
  },
  { id: "Saood_ash-Shuraym_64kbps", name: "سعود الشريم", style: "مرتل · ٦٤ ك.ب", kbPerAyah: 45 },
  { id: "Yasser_Ad-Dussary_128kbps", name: "ياسر الدوسري", style: "مرتل · ١٢٨ ك.ب", kbPerAyah: 95 },
  { id: "Nasser_Alqatami_128kbps", name: "ناصر القطامي", style: "مرتل · ١٢٨ ك.ب", kbPerAyah: 95 },
  { id: "Ghamadi_40kbps", name: "سعد الغامدي", style: "مرتل · ٤٠ ك.ب", kbPerAyah: 32 },
  {
    id: "Abu_Bakr_Ash-Shaatree_64kbps",
    name: "أبو بكر الشاطري",
    style: "مرتل · ٦٤ ك.ب",
    kbPerAyah: 48,
  },
  { id: "Hani_Rifai_64kbps", name: "هاني الرفاعي", style: "مرتل · ٦٤ ك.ب", kbPerAyah: 48 },
  { id: "Muhammad_Ayyoub_64kbps", name: "محمد أيوب", style: "مرتل · ٦٤ ك.ب", kbPerAyah: 48 },
  { id: "Muhammad_Jibreel_64kbps", name: "محمد جبريل", style: "مرتل · ٦٤ ك.ب", kbPerAyah: 48 },
  {
    id: "Ahmed_ibn_Ali_al-Ajamy_64kbps_QuranExplorer.Com",
    name: "أحمد العجمي",
    style: "مرتل · ٦٤ ك.ب",
    kbPerAyah: 48,
  },
  { id: "Abdullah_Basfar_64kbps", name: "عبد الله بصفر", style: "مرتل · ٦٤ ك.ب", kbPerAyah: 48 },
  { id: "Ali_Jaber_64kbps", name: "علي جابر", style: "مرتل · ٦٤ ك.ب", kbPerAyah: 48 },
  { id: "Fares_Abbad_64kbps", name: "فارس عباد", style: "مرتل · ٦٤ ك.ب", kbPerAyah: 48 },
  { id: "Hudhaify_64kbps", name: "علي الحذيفي", style: "مرتل · ٦٤ ك.ب", kbPerAyah: 48 },
  { id: "Salah_Al_Budair_128kbps", name: "صلاح البدير", style: "مرتل · ١٢٨ ك.ب", kbPerAyah: 95 },
  { id: "Ibrahim_Akhdar_32kbps", name: "إبراهيم الأخضر", style: "مرتل · ٣٢ ك.ب", kbPerAyah: 30 },
  {
    id: "Khaalid_Abdullaah_al-Qahtaanee_192kbps",
    name: "خالد القحطاني",
    style: "مرتل · ١٩٢ ك.ب",
    kbPerAyah: 140,
  },
  { id: "Akram_AlAlaqimy_128kbps", name: "أكرم العلاقمي", style: "مرتل · ١٢٨ ك.ب", kbPerAyah: 95 },
  { id: "Ayman_Sowaid_64kbps", name: "أيمن سويد", style: "مرتل · ٦٤ ك.ب", kbPerAyah: 48 },
  { id: "Muhsin_Al_Qasim_192kbps", name: "محسن القاسم", style: "مرتل · ١٩٢ ك.ب", kbPerAyah: 140 },
  {
    id: "Abdullaah_3awwaad_Al-Juhaynee_128kbps",
    name: "عبد الله الجهني",
    style: "مرتل · ١٢٨ ك.ب",
    kbPerAyah: 95,
  },
  { id: "Yaser_Salamah_128kbps", name: "ياسر سلامة", style: "مرتل · ١٢٨ ك.ب", kbPerAyah: 95 },
];

export const DEFAULT_RECITER = RECITERS[0]!.id;

let cache: Promise<QuranSurah[]> | null = null;

export function loadQuran(): Promise<QuranSurah[]> {
  cache ??= fetch("/quran.json")
    .then((r) => {
      if (!r.ok) throw new Error("تعذّر فتح المصحف");
      return r.json() as Promise<QuranSurah[]>;
    })
    .catch((e) => {
      cache = null;
      throw e;
    });
  return cache;
}

/** Global ayah number (1..6236) of the first ayah in surah n. */
export function firstAyahNumber(q: QuranSurah[], n: number): number {
  let total = 1;
  for (let i = 0; i < n - 1 && i < q.length; i++) total += q[i]!.a.length;
  return total;
}

const pad3 = (n: number) => String(n).padStart(3, "0");

/** CORS-friendly ayah MP3 URL on everyayah.com (`SSSAAA.mp3`). */
export function ayahAudioUrl(
  surah: number,
  ayahInSurah: number,
  reciterId = DEFAULT_RECITER,
): string {
  return `https://everyayah.com/data/${reciterId}/${pad3(surah)}${pad3(ayahInSurah)}.mp3`;
}

/** Approximate download size in megabytes for a surah. */
export function estimateSurahMb(ayahCount: number, reciterId = DEFAULT_RECITER): number {
  const rec = RECITERS.find((r) => r.id === reciterId) ?? RECITERS[0]!;
  return Math.max(0.1, Number(((ayahCount * rec.kbPerAyah) / 1024).toFixed(1)));
}
