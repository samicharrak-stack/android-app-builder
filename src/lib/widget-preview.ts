import content from "@/assets/widget-content.json";

/** Uses the same day rotation and prayer order as the Android providers. */
export function widgetDayIndex(now: Date, length: number, offset = 0) {
  const start = new Date(now.getFullYear(), 0, 1);
  const dayOfYear =
    Math.round(
      (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) -
        Date.UTC(start.getFullYear(), 0, 1)) /
        86400000,
    ) + 1;
  return (now.getFullYear() * 366 + dayOfYear + offset) % length;
}

export function widgetContent(now: Date, offset = 0) {
  return {
    ayah: content.ayat[widgetDayIndex(now, content.ayat.length, offset)] ?? content.ayat[0]!,
    dhikr: content.dhikr[widgetDayIndex(now, content.dhikr.length, offset)] ?? content.dhikr[0]!,
  };
}

export function widgetPrayerSlots<T>(times: T[], index: number) {
  if (!times.length) return [];
  return [(index - 1 + times.length) % times.length, index, (index + 1) % times.length].map(
    (i) => times[i],
  );
}
