import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

export type DeliveryResult = "shared" | "downloaded" | "cancelled";
export type ImageRequest = {
  prepare: () => Promise<File>;
  resolve: (result: DeliveryResult) => void;
  reject: (error: unknown) => void;
};
let listener: ((request: ImageRequest) => void) | undefined;
export function onImageDelivery(next: (request: ImageRequest) => void) {
  listener = next;
  return () => {
    if (listener === next) listener = undefined;
  };
}
export function requestImageDelivery(prepare: () => Promise<File>): Promise<DeliveryResult> {
  return new Promise((resolve, reject) => {
    if (!listener) {
      reject(new Error("Image preview unavailable"));
      return;
    }
    listener({ prepare, resolve, reject });
  });
}
export function downloadImage(file: File): DeliveryResult {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  return "downloaded";
}
export async function deliverImage(file: File): Promise<DeliveryResult> {
  if (Capacitor.isNativePlatform()) {
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const saved = await Filesystem.writeFile({ path: file.name, data, directory: Directory.Cache });
    await Share.share({
      title: "بطاقة الآية",
      files: [saved.uri],
      dialogTitle: "حفظ أو مشاركة صورة الآية",
    });
    return "shared";
  }
  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    try {
      // Called before any await: Safari keeps this tap's activation.
      await navigator.share({ files: [file], title: "بطاقة الآية" });
      return "shared";
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return "cancelled";
      // A visible download button remains available rather than retrying after a lost tap.
      throw error;
    }
  }
  return downloadImage(file);
}
