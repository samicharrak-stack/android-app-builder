import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import media from "./src/assets/media-map.json";

/** Old/Chinese Android WebViews (< Chrome 111) drop oklch() colors, giving a white screen; rewrite them to rgb(). */
function oklchToRgb(l: number, c: number, h: number) {
  const hr = (h * Math.PI) / 180;
  const a = c * Math.cos(hr),
    b = c * Math.sin(hr);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
  return lin.map((v) => {
    const x = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, x)) * 255);
  });
}
const num = (v: string, pct = 1) => (v.endsWith("%") ? (parseFloat(v) / 100) * pct : parseFloat(v));
export function convertOklch(css: string) {
  return css.replace(
    /oklch\(\s*([\d.]+%?)\s+([\d.]+%?)\s+([\d.]+)(?:deg)?\s*(?:\/\s*([\d.]+%?))?\s*\)/g,
    (_m, L, C, H, A) => {
      const [r, g, b] = oklchToRgb(num(L), num(C, 0.4), parseFloat(H));
      return A == null ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${num(A)})`;
    },
  );
}
/**
 * Android WebViews older than Chrome 99 ignore everything inside @layer blocks, so the app shows
 * unstyled black-on-white. Unwrap the layers in order and move unlayered rules last, which keeps
 * the same cascade (unlayered rules beat layered ones) for old and new WebViews.
 */
export function unwrapLayers(css: string) {
  const layered: string[] = [];
  const plain: string[] = [];
  let i = 0;
  const blockEnd = (open: number) => {
    let depth = 0;
    for (let j = open; j < css.length; j++) {
      const ch = css[j];
      if (ch === '"' || ch === "'") {
        j = css.indexOf(ch, j + 1);
        if (j < 0) return css.length;
        continue;
      }
      if (ch === "{") depth++;
      else if (ch === "}" && --depth === 0) return j;
    }
    return css.length;
  };
  while (i < css.length) {
    if (/\s/.test(css.charAt(i))) {
      i++;
      continue;
    }
    if (css.startsWith("/*", i)) {
      const e = css.indexOf("*/", i + 2);
      i = e < 0 ? css.length : e + 2;
      continue;
    }
    if (css.startsWith("@layer", i)) {
      const brace = css.indexOf("{", i),
        semi = css.indexOf(";", i);
      if (semi >= 0 && (brace < 0 || semi < brace)) {
        i = semi + 1;
        continue;
      } // "@layer a, b;" declaration
      const end = blockEnd(brace);
      layered.push(unwrapLayers(css.slice(brace + 1, end)));
      i = end + 1;
      continue;
    }
    const start = i;
    const brace = css.indexOf("{", i),
      semi = css.indexOf(";", i);
    if (brace < 0 && semi < 0) {
      plain.push(css.slice(i));
      break;
    }
    if (semi >= 0 && (brace < 0 || semi < brace) && css[start] === "@") {
      i = semi + 1;
      plain.unshift(css.slice(start, i));
      continue;
    }
    const end = blockEnd(brace);
    plain.push(css.slice(start, end + 1));
    i = end + 1;
  }
  return layered.join("") + plain.join("");
}

const legacyColors = (): Plugin => ({
  name: "legacy-colors",
  enforce: "post",
  generateBundle(_o, bundle) {
    for (const f of Object.values(bundle))
      if (f.type === "asset" && f.fileName.endsWith(".css")) {
        let css = String(f.source);
        for (const [local, url] of Object.entries(media)) css = css.split(url).join(local);
        f.source = unwrapLayers(convertOklch(css));
      }
  },
});

export default defineConfig({
  root: "mobile",
  publicDir: "../public",
  envDir: path.resolve(import.meta.dirname),
  plugins: [
    {
      name: "mobile-server-route-boundary",
      enforce: "pre",
      transform(_code, id) {
        if (id.split("?")[0]?.endsWith("/src/routes/api/assistant.ts")) {
          return 'import { createFileRoute } from "@tanstack/react-router"; export const Route = createFileRoute("/api/assistant")({});';
        }
        return null;
      },
    },
    react(),
    tailwindcss(),
    legacyColors(),
  ],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  build: {
    target: ["es2017", "chrome61"],
    cssTarget: "chrome61",
    outDir: "../dist-mobile",
    emptyOutDir: true,
  },
});
