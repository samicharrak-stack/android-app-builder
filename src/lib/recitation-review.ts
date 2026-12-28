import { normalizeArabic } from "./display-helpers";

export type RecitationWordStatus = "match" | "missing" | "extra";

export type RecitationDiffItem = {
  word: string;
  status: RecitationWordStatus;
};

function cleanWords(s: string): string[] {
  return normalizeArabic(s)
    .replace(/[^\u0621-\u064a\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** Word-level comparison between expected ayah text and recognized/recalled Arabic speech. */
export function compareRecitation(expected: string, recalled: string) {
  const a = cleanWords(expected);
  const b = cleanWords(recalled);

  // Levenshtein distance for accurate total differences count
  const dist = Array.from({ length: a.length + 1 }, () => Array<number>(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dist[i]![0] = i;
  for (let j = 0; j <= b.length; j++) dist[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dist[i]![j] = Math.min(
        dist[i - 1]![j]! + 1,
        dist[i]![j - 1]! + 1,
        dist[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  const differences = dist[a.length]![b.length] ?? 0;

  // LCS table for readable word-by-word highlight
  const lcs = Array.from({ length: a.length + 1 }, () => Array<number>(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      if (a[i - 1] === b[j - 1]) {
        lcs[i]![j] = (lcs[i - 1]![j - 1] ?? 0) + 1;
      } else {
        lcs[i]![j] = Math.max(lcs[i - 1]![j] ?? 0, lcs[i]![j - 1] ?? 0);
      }
    }
  }

  const diff: RecitationDiffItem[] = [];
  let i = a.length;
  let j = b.length;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) {
      diff.push({ word: a[i - 1]!, status: "match" });
      i -= 1;
      j -= 1;
    } else if (j > 0 && (i === 0 || (lcs[i]![j - 1] ?? 0) >= (lcs[i - 1]![j] ?? 0))) {
      diff.push({ word: b[j - 1]!, status: "extra" });
      j -= 1;
    } else if (i > 0) {
      diff.push({ word: a[i - 1]!, status: "missing" });
      i -= 1;
    }
  }
  diff.reverse();

  return {
    matches: differences === 0 && a.length > 0,
    differences,
    expectedWords: a.length,
    diff,
  };
}
