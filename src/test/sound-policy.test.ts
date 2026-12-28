import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

/**
 * The user asked for exactly one sound in the app: the soft chime that plays
 * when a dhikr finishes its count, and the same chime when a recitation starts.
 * These guards keep any other tap-sound from creeping back in.
 */
const SRC = join(__dirname, "..");
const CHIME_SOURCE = join("lib", "tap-feedback.ts");
const ALLOWED_CHIME_CALLERS = [
  join("components", "BottomNav.tsx"),
  join("routes", "adhkar.tsx"),
  join("routes", "index.tsx"),
  join("routes", "quran", "$id.tsx"),
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === "test") return [];
      return sourceFiles(full);
    }
    return /\.(ts|tsx)$/.test(entry) ? [full] : [];
  });
}

const files = sourceFiles(SRC);
const rel = (p: string) => relative(SRC, p).split(sep).join("/");

describe("app sound policy", () => {
  it("only the nav bar, adhkar and recitation screens use sounds", () => {
    const callers = files
      .filter((f) => !f.endsWith(CHIME_SOURCE))
      .filter((f) => readFileSync(f, "utf8").includes("lib/tap-feedback"))
      .map(rel)
      .sort();
    expect(callers).toEqual([...ALLOWED_CHIME_CALLERS].map((p) => p.split(sep).join("/")).sort());
  });

  it("nothing outside the chime module generates sound", () => {
    const soundMakers = files
      .filter((f) => !f.endsWith(CHIME_SOURCE))
      .filter((f) => /new AudioContext\(|createOscillator\(/.test(readFileSync(f, "utf8")))
      .map(rel);
    expect(soundMakers).toEqual([]);
  });

  it("the chime module exposes only the dhikr and recitation cues", () => {
    const code = readFileSync(join(SRC, CHIME_SOURCE), "utf8");
    expect(code).toMatch(/export function playDoneChime/);
    expect(code).toMatch(/export function playRecitationChime/);
    expect(code).toMatch(/export function playNavTick/);
    expect(code).not.toMatch(/export function playTap/);
  });
});
