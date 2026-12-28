export function normalizeArabic(value: string) {
  return value
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ـ/g, "")
    .trim()
    .toLowerCase();
}

export function toLatinDigits(value: string) {
  return value.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

export function nextPrayer(
  times: { name: string; time: string; at?: number }[],
  now: Date,
  tomorrowFajr?: number,
) {
  if (times.length && times.every((p) => p.at !== undefined) && tomorrowFajr !== undefined) {
    const index = times.findIndex((p) => (p.at ?? 0) > now.getTime());
    const next = index >= 0 ? times[index]?.at : tomorrowFajr;
    return {
      index: Math.max(0, index),
      remaining: Math.max(0, Math.ceil(((next ?? now.getTime()) - now.getTime()) / 1000)),
    };
  }
  const seconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const entries = times.map((prayer, index) => {
    const [hour = 0, minute = 0] = prayer.time.split(":").map(Number);
    return { index, seconds: hour * 3600 + minute * 60 };
  });
  const next = entries.find((entry) => entry.seconds > seconds) ?? entries[0];
  if (!next) return { index: 0, remaining: 0 };
  return { index: next.index, remaining: (next.seconds - seconds + 86400) % 86400 };
}
