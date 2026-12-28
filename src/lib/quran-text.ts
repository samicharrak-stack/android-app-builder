export function withoutRepeatedBasmala(text: string, surah: number, ayah: number): string {
  const clean = text.replace(/^\uFEFF/, "");
  if (surah === 1 || surah === 9 || ayah !== 1) return clean;
  const words = clean.trim().split(/\s+/);
  const plain = words
    .slice(0, 4)
    .join(" ")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/ٱ/g, "ا");
  return plain === "بسم الله الرحمن الرحيم" ? words.slice(4).join(" ") : clean;
}
