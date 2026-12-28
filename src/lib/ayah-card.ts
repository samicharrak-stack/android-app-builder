import { toAr } from "./islam";
import { requestImageDelivery } from "./image-delivery";

function wrapRtlLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates a serene emerald-and-gold Islamic ayah card PNG directly on the device
 * and either opens the native share sheet or triggers a download.
 */
export async function createAyahImageCard(opts: {
  text: string;
  surahName: string;
  ayahNumber: number;
}): Promise<File> {
  if (typeof document !== "undefined" && "fonts" in document) {
    await document.fonts.ready.catch(() => {});
  }

  const width = 1080;
  const height = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  // Rich calm emerald gradient background
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, "#0f3d39");
  grad.addColorStop(0.55, "#15504a");
  grad.addColorStop(1, "#0b2a28");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative border frame
  ctx.strokeStyle = "rgba(218, 179, 102, 0.45)";
  ctx.lineWidth = 4;
  ctx.strokeRect(56, 56, width - 112, height - 112);
  ctx.strokeStyle = "rgba(218, 179, 102, 0.2)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(72, 72, width - 144, height - 144);

  // Top label
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.fillStyle = "#dab366";
  ctx.font = '600 32px "IBM Plex Sans Arabic", system-ui, sans-serif';
  ctx.fillText("سكينة · آية من القرآن الكريم", width / 2, 195);

  // Divider line
  ctx.fillStyle = "rgba(218, 179, 102, 0.5)";
  ctx.fillRect(width / 2 - 90, 232, 180, 2.5);

  // Ayah text
  ctx.fillStyle = "#f7f4ec";
  let fontSize = opts.text.length > 220 ? 44 : opts.text.length > 130 ? 52 : 62;
  let lines: string[] = [];
  do {
    ctx.font = `700 ${fontSize}px "Amiri", Georgia, serif`;
    lines = wrapRtlLines(ctx, `﴿ ${opts.text} ﴾`, width - 220);
    if (lines.length * fontSize * 1.9 <= 720) break;
    fontSize -= 2;
  } while (fontSize > 12);
  const lineHeight = fontSize * 1.9;
  const blockHeight = lines.length * lineHeight;
  let y = Math.max(360, (height - blockHeight) / 2);

  for (const line of lines) {
    ctx.fillText(line, width / 2, y);
    y += lineHeight;
  }

  // Surah & ayah reference
  ctx.fillStyle = "#dab366";
  ctx.font = '600 36px "IBM Plex Sans Arabic", system-ui, sans-serif';
  ctx.fillText(`${opts.surahName} · الآية ${toAr(opts.ayahNumber)}`, width / 2, height - 210);

  // Subtle footer
  ctx.fillStyle = "rgba(247, 244, 236, 0.55)";
  ctx.font = '400 24px "IBM Plex Sans Arabic", system-ui, sans-serif';
  ctx.fillText("تطبيق سكينة", width / 2, height - 130);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG failed"))), "image/png");
  });

  const fileName = `sakina-ayah-${opts.ayahNumber}.png`;
  return new File([blob], fileName, { type: "image/png" });
}

/** Prepare first; delivery is a separate direct tap, retaining iOS user activation. */
export function shareAyahImageCard(opts: Parameters<typeof createAyahImageCard>[0]) {
  return requestImageDelivery(() => createAyahImageCard(opts));
}
