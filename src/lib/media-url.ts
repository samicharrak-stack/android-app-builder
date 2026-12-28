import { Capacitor } from "@capacitor/core";
import media from "@/assets/media-map.json";
/** Native packages materialize these same bytes locally for offline use. */
export function mediaUrl(path: string): string {
  if (Capacitor.isNativePlatform()) return path;
  return (media as Record<string, string>)[path] ?? path;
}
