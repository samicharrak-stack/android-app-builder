import { describe, expect, it, vi } from "vitest";
import { answerLocally } from "@/lib/local-assistant";

vi.mock("@/lib/quran-data", () => ({
  loadQuran: async () => [
    {
      n: 1,
      name: "سُورَةُ الْفَاتِحَةِ",
      en: "Al-Fatiha",
      t: "M",
      a: ["بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ"],
    },
    {
      n: 18,
      name: "سُورَةُ الْكَهْفِ",
      en: "Al-Kahf",
      t: "M",
      a: ["الْحَمْدُ لِلَّهِ الَّذِي أَنزَلَ عَلَىٰ عَبْدِهِ الْكِتَابَ"],
    },
    {
      n: 13,
      name: "سُورَةُ الرَّعْدِ",
      en: "Ar-Ra'd",
      t: "D",
      a: ["أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ"],
    },
  ],
}));

vi.mock("@/lib/tafsir", () => ({
  fetchSurahTafsir: async () => ({ 1: "أبدأ قراءتي مستعيناً بالله الرحمن الرحيم." }),
}));

describe("local assistant", () => {
  it("returns curated duas for tranquility queries", async () => {
    const reply = await answerLocally("أعطني أدعية قصيرة للطمأنينة وزوال القلق", { mode: "dua" });
    expect(reply).toContain("الطمأنينة");
    expect(reply).toContain("الرعد");
  });

  it("returns morning adhkar preview from bundled ADHKAR", async () => {
    const reply = await answerLocally("أذكار الصباح");
    expect(reply).toContain("أذكار الصباح");
    expect(reply).toContain("الأذكار");
  });

  it("returns Juz Amma memorization guide", async () => {
    const reply = await answerLocally("اقترح لي خطة لحفظ جزء عم في شهر");
    expect(reply).toContain("جزء عمّ");
    expect(reply).toContain("الأسبوع ١");
  });

  it("returns real tafsir when opened with surah context", async () => {
    const reply = await answerLocally("اشرح هذه الآية", {
      mode: "explain",
      context: "سورة الفاتحة آية 1",
    });
    expect(reply).toContain("التفسير الميسّر");
    expect(reply).toContain("أبدأ قراءتي");
  });

  it("returns an honest fallback when nothing matches", async () => {
    const reply = await answerLocally("zzzxyz123");
    expect(reply).toContain("بدون ذكاء اصطناعي");
  });
});
