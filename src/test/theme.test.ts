import { afterEach, describe, expect, it } from "vitest";
import { readStoredTheme, themeBootScript } from "@/lib/theme";

afterEach(() => {
  localStorage.removeItem("theme");
  document.documentElement.classList.remove("dark");
});

describe("reference appearance", () => {
  it("opens in the reference dark theme when no preference is saved", () => {
    localStorage.removeItem("theme");
    expect(readStoredTheme()).toBe("dark");
    new Function(themeBootScript)();
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
  it("preserves an explicitly selected light theme", () => {
    localStorage.setItem("theme", "light");
    expect(readStoredTheme()).toBe("light");
    new Function(themeBootScript)();
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });
});
