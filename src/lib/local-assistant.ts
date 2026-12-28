import { normalizeArabic } from "./display-helpers";
import { ADHKAR, toAr } from "./islam";
import { loadQuran, type QuranSurah } from "./quran-data";
import { fetchSurahTafsir } from "./tafsir";

export type LocalAssistantOptions = {
  mode?: "chat" | "explain" | "dua";
  context?: string;
};

type CuratedEntry = {
  keywords: string[];
  title: string;
  body: string;
};

const CURATED_DUAS: CuratedEntry[] = [
  {
    keywords: ["طمأنينة", "قلق", "هم", "حزن", "ضيق", "كرب", "خوف", "سكينة", "راحة"],
    title: "أدعية الطمأنينة وتفريج الهمّ",
    body: [
      "• «اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْجُبْنِ وَالْبُخْلِ، وَضَلَعِ الدَّيْنِ وَغَلَبَةِ الرِّجَالِ» (صحيح البخاري).",
      "• «يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ، وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ» (من أذكار الصباح والمساء).",
      "• «حَسْبِيَ اللهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ» (من سورة التوبة: ١٢٩).",
      "• ﴿أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ﴾ (سورة الرعد: ٢٨).",
    ].join("\n"),
  },
  {
    keywords: ["رزق", "مال", "عمل", "بركة", "توفيق", "دين", "فقر"],
    title: "أدعية الرزق والبركة وقضاء الدَّين",
    body: [
      "• «اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا» (من أذكار الصباح).",
      "• «اللَّهُمَّ اكْفِنِي بِحَلَالِكَ عَنْ حَرَامِكَ، وَأَغْنِنِي بِفَضْلِكَ عَمَّنْ سِوَاكَ» (رواه الترمذي).",
      "• «اقْضِ عَنَّا الدَّيْنَ وَأَغْنِنَا مِنَ الْفَقْرِ» (من أذكار النوم).",
    ].join("\n"),
  },
  {
    keywords: ["شفاء", "مرض", "عافية", "صحة", "وجع", "ألم", "مريض"],
    title: "أدعية العافية والشفاء",
    body: [
      "• «اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي، لَا إِلَهَ إِلَّا أَنْتَ» (من أذكار الصباح والمساء).",
      "• «أَذْهِبِ الْبَاسَ رَبَّ النَّاسِ، اشْفِ وَأَنْتَ الشَّافِي، لَا شِفَاءَ إِلَّا شِفَاؤُكَ، شِفَاءً لَا يُغَادِرُ سَقَمًا» (متفق عليه).",
      "• «اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ» (من أذكار الصباح والمساء).",
    ].join("\n"),
  },
  {
    keywords: ["مغفرة", "استغفار", "ذنب", "توبة", "تائب", "ذنوب"],
    title: "أدعية الاستغفار والتوبة",
    body: [
      "• سيد الاستغفار: «اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ» (صحيح البخاري).",
      "• «رَبَّنَا اغْفِرْ لَنَا ذُنُوبَنَا وَإِسْرَافَنَا فِي أَمْرِنَا» (آل عمران: ١٤٧).",
      "• «أَسْتَغْفِرُ اللهَ وَأَتُوبُ إِلَيْهِ» (مئة مرة في اليوم).",
    ].join("\n"),
  },
  {
    keywords: ["والدين", "ابي", "امي", "اهلي", "ذرية", "اولاد", "أسرة", "بيت", "زواج"],
    title: "أدعية للوالدين والأهل والذرية",
    body: [
      "• ﴿رَّبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا﴾ (الإسراء: ٢٤).",
      "• ﴿رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا﴾ (الفرقان: ٧٤).",
      "• ﴿رَبِّ أَوْزِعْنِي أَنْ أَشْكُرَ نِعْمَتَكَ الَّتِي أَنْعَمْتَ عَلَيَّ وَعَلَىٰ وَالِدَيَّ﴾ (الأحقاف: ١٥).",
    ].join("\n"),
  },
  {
    keywords: ["دعاء", "أدعية", "جوامع", "عام", "خير", "دنيا", "آخرة"],
    title: "من جوامع الأدعية القرآنية والنبوية",
    body: [
      "• ﴿رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ﴾ (البقرة: ٢٠١).",
      "• «اللَّهُمَّ إِنِّي أَسْأَلُكَ الْهُدَى وَالتُّقَى وَالْعَفَافَ وَالْغِنَى» (صحيح مسلم).",
      "• «يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَى دِينِكَ» (رواه الترمذي).",
      "• ﴿رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِن لَّدُنكَ رَحْمَةً﴾ (آل عمران: ٨).",
    ].join("\n"),
  },
];

const PRACTICAL_GUIDES: CuratedEntry[] = [
  {
    keywords: ["جزء عم", "حفظ", "خطة حفظ", "احفظ", "مراجعة", "تسميع"],
    title: "خطة يومية مبسطة لحفظ جزء عمّ في شهر",
    body: [
      "• الأسبوع ١ (الناس → التكاثر): سورتان قصيرتان يومياً مع تكرار كل آية ٥ مرات.",
      "• الأسبوع ٢ (القارعة → التين): سورة إلى سورتين يومياً ومراجعة حفظ الأسبوع الأول قبل النوم.",
      "• الأسبوع ٣ (الشرح → البروج): نصف صفحة يومياً بعد الفجر + ربط آخر آية بأول آية جديدة.",
      "• الأسبوع ٤ (الانشقاق → النبأ): نصف صفحة يومياً + ٣ أيام للمراجعة الشاملة والتسميع الذاتي من صفحة القرآن في التطبيق.",
      "نصيحة: استمع للآية من قارئك المفضّل بصوت الحصري (المعلم) واستخدم زر التسميع داخل السورة.",
    ].join("\n"),
  },
  {
    keywords: ["فجر", "صلاة الفجر", "الاستيقاظ", "اصحو", "نوم", "خشوع"],
    title: "خطوات عملية للثبات على صلاة الفجر",
    body: [
      "• النوم مبكراً بساعتين على الأقل وتخفيف الشاشات قبل النوم.",
      "• الوضوء وقراءة أذكار النوم مع صدق النية على القيام.",
      "• تفعيل تنبيه الفجر داخل صفحة «التنبيه» ووضع الهاتف بعيداً قليلاً عن السرير.",
      "• ضبط منبّه ثانٍ قبل الفجر بعشر دقائق وملازمة الدعاء بالثبات.",
      "• البدء بركعتي سنة الفجر الهادئتين لتعويد النفس على الراحة مع هذا الوقت.",
    ].join("\n"),
  },
  {
    keywords: ["كهف", "الجمعة", "سورة الكهف", "يوم الجمعة"],
    title: "سورة الكهف وسنن يوم الجمعة",
    body: [
      "تُقرأ سورة الكهف يوم الجمعة من ليلتها حتى غروب الشمس، وفيها أربع قصص كبرى تعصم القلب من الفتن:",
      "• أصحاب الكهف: الثبات على الإيمان.",
      "• صاحب الجنتين: التواضع وعدم الاغترار بالمال.",
      "• موسى والخضر: التسليم لحكمة الله في العلم والأقدار.",
      "• ذو القرنين: العدل وحسن استخدام القوة في الخير.",
      "يمكنك تفعيل تنبيه «سورة الكهف» الأسبوعي من صفحة «التنبيه»، ومن سنن الجمعة أيضاً الإكثار من الصلاة على النبي ﷺ وتحري ساعة الاستجابة.",
    ].join("\n"),
  },
  {
    keywords: ["ختمة", "ورد", "يومي", "تلاوة", "رمضان", "كم صفحة"],
    title: "توزيع صفحات الختمة (المصحف ٦٠٤ صفحات)",
    body: [
      "• ختمة في ٣٠ يوماً: ٢٠ صفحة يومياً (٤ صفحات بعد كل صلاة).",
      "• ختمة في شهرين: ١٠ صفحات يومياً (صفحتان بعد كل صلاة).",
      "• ختمة في ١٥ يوماً: ٤٠ صفحة يومياً (جزآن يومياً).",
      "• ورد ثابت وميسور: ٤ صفحات صباحاً و٤ مساءً.",
      "يمكنك متابعة تقدمك يومياً من بطاقة الختمة في الصفحة الرئيسية أو صفحة القرآن.",
    ].join("\n"),
  },
];

const STOP_WORDS = new Set([
  "ما",
  "من",
  "في",
  "على",
  "الى",
  "عن",
  "مع",
  "هل",
  "هو",
  "هي",
  "لي",
  "لنا",
  "ان",
  "أو",
  "و",
  "يا",
  "كل",
  "كيف",
  "اعطني",
  "اقترح",
  "اريد",
  "اريدك",
  "معنى",
  "شرح",
  "تفسير",
  "اية",
  "الاية",
  "سورة",
  "قصيرة",
  "بسيطة",
  "عملية",
  "فوائد",
  "فضل",
]);

function normalizeQuery(text: string): string {
  return normalizeArabic(text)
    .replace(/[^\u0621-\u064a0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function scoreEntry(normalizedQuery: string, tokens: string[], entry: CuratedEntry): number {
  let score = 0;
  for (const kw of entry.keywords) {
    const nkw = normalizeQuery(kw);
    if (!nkw) continue;
    if (normalizedQuery.includes(nkw)) {
      score += nkw.includes(" ") ? 4 : 2;
    } else if (tokens.some((t) => t.length >= 3 && (nkw.includes(t) || t.includes(nkw)))) {
      score += 1;
    }
  }
  return score;
}

function extractSurahFromContext(
  surahs: QuranSurah[],
  context?: string,
): { surah: QuranSurah; ayah?: number } | null {
  if (!context) return null;
  const normCtx = normalizeQuery(context);
  const ayahMatch = context.match(/(?:آية|اية|الآية|الاية)\s*[:-]?\s*(\d+)/);
  const ayahNum = ayahMatch ? Number(ayahMatch[1]) : undefined;
  const matched = surahs.find((s) => normCtx.includes(normalizeQuery(s.name)));
  if (!matched) return null;
  return ayahNum && ayahNum >= 1 && ayahNum <= matched.a.length
    ? { surah: matched, ayah: ayahNum }
    : { surah: matched };
}

function findAdhkarGroup(normalizedQuery: string): string | null {
  const groups: Array<{ key: keyof typeof ADHKAR; words: string[] }> = [
    { key: "morning", words: ["صباح", "الصباح"] },
    { key: "evening", words: ["مساء", "المساء"] },
    { key: "sleep", words: ["نوم", "النوم", "انام"] },
    { key: "prayer", words: ["بعد الصلاة", "بعد الصلاه", "ختام الصلاة", "التسبيح"] },
  ];
  for (const g of groups) {
    if (g.words.some((w) => normalizedQuery.includes(normalizeQuery(w)))) {
      const data = ADHKAR[g.key];
      const preview = data.items
        .slice(0, 5)
        .map((item) => `• ${item.text}${item.count > 1 ? ` (${toAr(item.count)} مرات)` : ""}`)
        .join("\n");
      return `${data.title} (${toAr(data.items.length)} ذكراً في التطبيق):\n${preview}\n\nيمكنك فتح قسم «الأذكار» لقراءة القائمة الكاملة مع العدّاد.`;
    }
  }
  return null;
}

export async function answerLocally(query: string, opts?: LocalAssistantOptions): Promise<string> {
  const nq = normalizeQuery(query);
  const tokens = nq.split(" ").filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  // 1. If opened from a Quran ayah context or asking for tafsir/explanation
  if (opts?.mode === "explain" || opts?.context || nq.includes("تفسير") || nq.includes("معنى")) {
    try {
      const surahs = await loadQuran();
      const target =
        extractSurahFromContext(surahs, opts?.context) ?? extractSurahFromContext(surahs, query);
      if (target) {
        try {
          const tafsir = await fetchSurahTafsir(target.surah.n);
          const idx = target.ayah ?? 1;
          const ayahText = target.surah.a[idx - 1]?.replace(/^\uFEFF/, "") ?? "";
          const explanation = tafsir[idx];
          if (explanation) {
            return [
              `${target.surah.name} — الآية ${toAr(idx)}:`,
              ayahText ? `﴿${ayahText}﴾` : "",
              "",
              `التفسير الميسّر:\n${explanation}`,
            ]
              .filter(Boolean)
              .join("\n");
          }
        } catch {
          // Offline without cached tafsir for this surah — show the ayah text itself cleanly.
          const idx = target.ayah ?? 1;
          const ayahText = target.surah.a[idx - 1]?.replace(/^\uFEFF/, "") ?? "";
          if (ayahText) {
            return `${target.surah.name} — الآية ${toAr(idx)}:\n﴿${ayahText}﴾\n\nافتح السورة أثناء الاتصال مرة واحدة لحفظ التفسير الميسّر محلياً على جهازك.`;
          }
        }
      }
    } catch {
      /* ignore and fall through */
    }
  }

  // 2. Direct adhkar group match
  const adhkarReply = findAdhkarGroup(nq);
  if (adhkarReply) return adhkarReply;

  // 3. Curated practical guides & authentic duas (best score wins)
  const guideHits = PRACTICAL_GUIDES.map((entry) => ({
    entry,
    score: scoreEntry(nq, tokens, entry),
  }))
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score);

  const duaHits = CURATED_DUAS.map((entry) => ({
    entry,
    score: scoreEntry(nq, tokens, entry) + (opts?.mode === "dua" ? 1 : 0),
  }))
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score);

  const topGuide = guideHits[0];
  const topDua = duaHits[0];
  if (topGuide && (!topDua || topGuide.score >= topDua.score)) {
    return `${topGuide.entry.title}\n\n${topGuide.entry.body}`;
  }
  if (topDua) {
    return `${topDua.entry.title}\n\n${topDua.entry.body}`;
  }

  // 4. Full offline Quran keyword search across all 6,236 ayahs
  if (tokens.length > 0) {
    try {
      const surahs = await loadQuran();
      const matches: Array<{ surah: string; ayah: number; text: string; hits: number }> = [];
      for (const s of surahs) {
        const surahNorm = normalizeQuery(s.name);
        if (tokens.some((t) => t.length >= 3 && surahNorm === t)) {
          const firstAyah = s.a[0]?.replace(/^\uFEFF/, "") ?? "";
          return `${s.name} (${s.t === "M" ? "مكية" : "مدنية"} · ${toAr(s.a.length)} آية)\n\nبدايتها:\n﴿${firstAyah}﴾\n\nيمكنك فتح السورة الكاملة من قسم «القرآن» للقراءة والتفسير الميسّر والاستماع.`;
        }
        for (let i = 0; i < s.a.length; i++) {
          const text = s.a[i]!.replace(/^\uFEFF/, "");
          const normText = normalizeQuery(text);
          const hits = tokens.filter((t) => normText.includes(t)).length;
          if (hits === tokens.length || (tokens.length >= 2 && hits >= 2)) {
            matches.push({ surah: s.name, ayah: i + 1, text, hits });
            if (matches.length >= 25) break;
          }
        }
        if (matches.length >= 25) break;
      }
      if (matches.length > 0) {
        const top = matches.sort((a, b) => b.hits - a.hits).slice(0, 3);
        return [
          `آيات مطابقة في المصحف (${toAr(top.length)} من النتائج):`,
          ...top.map((m) => `• ﴿${m.text}﴾ (${m.surah}: ${toAr(m.ayah)})`),
        ].join("\n\n");
      }
    } catch {
      /* ignore */
    }
  }

  // 5. Honest fallback for local mode
  return [
    "لم أجد نتيجة مطابقة في المحتوى المحلي (يعمل بدون إنترنت وبدون ذكاء اصطناعي).",
    "جرّب البحث بعبارة مثل:",
    "• دعاء للطمأنينة / الرزق / الشفاء / المغفرة",
    "• أذكار الصباح / المساء / النوم / بعد الصلاة",
    "• خطة حفظ جزء عمّ / الثبات على الفجر / سورة الكهف / توزيع الختمة",
    "• أو اكتب كلمة أو اسماً من آية أو سورة للبحث في المصحف.",
  ].join("\n");
}
