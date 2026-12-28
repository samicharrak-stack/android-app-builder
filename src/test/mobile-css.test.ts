import { describe, expect, it } from "vitest";
import { unwrapLayers } from "../../vite.mobile.config";

describe("mobile CSS for old Android WebViews", () => {
  it("removes @layer wrappers so old WebViews still apply the styles", () => {
    const out = unwrapLayers(
      "@layer theme,base;@layer base{body{color:red}}@layer utilities{.a{color:blue}@media (min-width:1px){.b{x:1}}}",
    );
    expect(out).not.toContain("@layer");
    expect(out).toBe("body{color:red}.a{color:blue}@media (min-width:1px){.b{x:1}}");
  });
  it("ignores comments before a layer", () => {
    expect(unwrapLayers("/*! x */\n@layer a{.a{b:c}}")).toBe(".a{b:c}");
  });
  it("keeps unlayered rules after layered ones so they still win", () => {
    const out = unwrapLayers(".native{color:green}@layer base{.native{color:red}}");
    expect(out.indexOf("green")).toBeGreaterThan(out.indexOf("red"));
  });
});
