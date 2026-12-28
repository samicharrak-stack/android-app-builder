import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle } from "@capacitor/haptics";

/**
 * Vibrate the phone. In the Android app the WebView's navigator.vibrate is silent without
 * the VIBRATE permission, so the native Haptics plugin is used there; browsers fall back to
 * navigator.vibrate.
 */
export function vibrate(pattern: number | number[]) {
  const steps = Array.isArray(pattern) ? pattern : [pattern];
  if (Capacitor.isNativePlatform()) {
    let delay = 0;
    steps.forEach((ms, i) => {
      if (i % 2 === 0) {
        window.setTimeout(() => {
          if (ms <= 15) void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
          else void Haptics.vibrate({ duration: ms }).catch(() => {});
        }, delay);
      }
      delay += ms;
    });
    return;
  }
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* unsupported */
  }
}
