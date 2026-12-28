import { createFileRoute } from "@tanstack/react-router";
import { Copy, Heart } from "lucide-react";
import { toast } from "sonner";
import { useStored } from "@/lib/use-stored";

export const Route = createFileRoute("/duas")({
  head: () => ({
    meta: [
      { title: "أدعية مختارة — سكينة" },
      { name: "description", content: "أدعية من القرآن الكريم والسنة النبوية مع المفضلة والنسخ." },
      { property: "og:title", content: "أدعية مختارة — سكينة" },
      { property: "og:description", content: "أدعية من القرآن والسنة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Duas,
});

const DUAS = [
  {
    t: "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ",
    s: "البقرة ٢٠١",
  },
  { t: "رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي", s: "طه ٢٥–٢٦" },
  { t: "رَبِّ زِدْنِي عِلْمًا", s: "طه ١١٤" },
  {
    t: "رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِنْ لَدُنْكَ رَحْمَةً إِنَّكَ أَنْتَ الْوَهَّابُ",
    s: "آل عمران ٨",
  },
  {
    t: "رَبِّ اجْعَلْنِي مُقِيمَ الصَّلَاةِ وَمِنْ ذُرِّيَّتِي رَبَّنَا وَتَقَبَّلْ دُعَاءِ",
    s: "إبراهيم ٤٠",
  },
  { t: "لَا إِلَهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ", s: "الأنبياء ٨٧" },
  {
    t: "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ",
    s: "رواه ابن ماجه",
  },
  { t: "يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَى دِينِكَ", s: "رواه الترمذي" },
  { t: "اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ", s: "رواه أبو داود" },
  {
    t: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ",
    s: "رواه البخاري",
  },
  { t: "اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي", s: "رواه الترمذي" },
  {
    t: "حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ",
    s: "التوبة ١٢٩",
  },
];

function Duas() {
  const [fav, setFav] = useStored<number[]>("dua-favs", []);
  const [onlyFav, setOnlyFav] = useStored("dua-only-fav", false);
  const list = DUAS.map((d, i) => ({ ...d, i })).filter((d) => !onlyFav || fav.includes(d.i));

  const copyDua = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("تم نسخ الدعاء");
    } catch {
      toast.error("تعذّر النسخ");
    }
  };

  return (
    <main className="mx-auto max-w-md px-4 py-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">أدعية مختارة</h1>
        <button onClick={() => setOnlyFav(!onlyFav)} data-active={onlyFav} className="chip">
          <Heart className="size-4" />
          المفضلة
        </button>
      </div>
      {!list.length && (
        <p className="mt-10 text-center text-sm text-muted-foreground">لم تضف أدعية للمفضلة بعد.</p>
      )}
      <div className="mt-4 space-y-3">
        {list.map((d) => {
          const on = fav.includes(d.i);
          return (
            <div key={d.i} className="tile bg-card">
              <p className="font-quran text-xl leading-loose">{d.t}</p>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{d.s}</span>
                <div className="flex gap-2">
                  <button aria-label="نسخ" onClick={() => void copyDua(d.t)} className="chip px-3">
                    <Copy className="size-4" />
                  </button>
                  <button
                    aria-label={on ? "إزالة من المفضلة" : "إضافة للمفضلة"}
                    data-active={on}
                    onClick={() => setFav(on ? fav.filter((x) => x !== d.i) : [...fav, d.i])}
                    className="chip px-3"
                  >
                    <Heart className="size-4" fill={on ? "currentColor" : "none"} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
