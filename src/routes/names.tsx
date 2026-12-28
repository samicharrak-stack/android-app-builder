import { useNumberFormat } from "@/lib/number-format";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { normalizeArabic } from "@/lib/display-helpers";

export const Route = createFileRoute("/names")({
  head: () => ({
    meta: [
      { title: "أسماء الله الحسنى — سكينة" },
      { name: "description", content: "أسماء الله الحسنى التسعة والتسعون مع معانيها." },
      { property: "og:title", content: "أسماء الله الحسنى — سكينة" },
      { property: "og:description", content: "تعرّف على أسماء الله الحسنى." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Names,
});

const NAMES =
  "الرَّحْمَنُ الرَّحِيمُ المَلِكُ القُدُّوسُ السَّلَامُ المُؤْمِنُ المُهَيْمِنُ العَزِيزُ الجَبَّارُ المُتَكَبِّرُ الخَالِقُ البَارِئُ المُصَوِّرُ الغَفَّارُ القَهَّارُ الوَهَّابُ الرَّزَّاقُ الفَتَّاحُ العَلِيمُ القَابِضُ البَاسِطُ الخَافِضُ الرَّافِعُ المُعِزُّ المُذِلُّ السَّمِيعُ البَصِيرُ الحَكَمُ العَدْلُ اللَّطِيفُ الخَبِيرُ الحَلِيمُ العَظِيمُ الغَفُورُ الشَّكُورُ العَلِيُّ الكَبِيرُ الحَفِيظُ المُقِيتُ الحَسِيبُ الجَلِيلُ الكَرِيمُ الرَّقِيبُ المُجِيبُ الوَاسِعُ الحَكِيمُ الوَدُودُ المَجِيدُ البَاعِثُ الشَّهِيدُ الحَقُّ الوَكِيلُ القَوِيُّ المَتِينُ الوَلِيُّ الحَمِيدُ المُحْصِي المُبْدِئُ المُعِيدُ المُحْيِي المُمِيتُ الحَيُّ القَيُّومُ الوَاجِدُ المَاجِدُ الوَاحِدُ الأَحَدُ الصَّمَدُ القَادِرُ المُقْتَدِرُ المُقَدِّمُ المُؤَخِّرُ الأَوَّلُ الآخِرُ الظَّاهِرُ البَاطِنُ الوَالِي المُتَعَالِي البَرُّ التَّوَّابُ المُنْتَقِمُ العَفُوُّ الرَّؤُوفُ مَالِكُ‌المُلْكِ ذُو‌الجَلَالِ‌وَالإِكْرَامِ المُقْسِطُ الجَامِعُ الغَنِيُّ المُغْنِي المَانِعُ الضَّارُّ النَّافِعُ النُّورُ الهَادِي البَدِيعُ البَاقِي الوَارِثُ الرَّشِيدُ الصَّبُورُ"
    .split(" ")
    .map((n) => n.replace(/\u200c/g, " "));

function Names() {
  const { formatNumber: toAr } = useNumberFormat();
  const [q, setQ] = useState("");
  const term = normalizeArabic(q);
  const list = NAMES.map((n, i) => ({ n, i })).filter(
    ({ n }) => !term || normalizeArabic(n).includes(term),
  );
  return (
    <main className="mx-auto max-w-md px-4 py-6">
      <h1 className="text-2xl font-bold">أسماء الله الحسنى</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        «إنَّ للهِ تسعةً وتسعين اسماً، مَن أحصاها دخل الجنة»
      </p>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="ابحث عن اسم…"
        className="mt-4 w-full rounded-2xl border bg-card px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-ring"
      />
      <div className="mt-4 grid grid-cols-3 gap-3">
        {list.map(({ n, i }) => (
          <div
            key={i}
            className="tile flex aspect-square flex-col items-center justify-center bg-card p-2 text-center"
          >
            <span className="text-[10px] text-muted-foreground">{toAr(i + 1)}</span>
            <span className="font-quran mt-1 text-lg leading-snug text-primary">{n}</span>
          </div>
        ))}
      </div>
    </main>
  );
}
