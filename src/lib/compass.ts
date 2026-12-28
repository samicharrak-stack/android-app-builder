/**
 * Accurate, tilt-compensated compass heading math.
 *
 * Convention:
 * - Heading is degrees clockwise from geographic/magnetic North (0 = N, 90 = E, 180 = S, 270 = W).
 * - In W3C DeviceOrientation (intrinsic Z-X'-Y'' Euler angles: alpha, beta, gamma):
 *   - +X = right edge of portrait phone, +Y = top edge, +Z = out of screen
 *   - Earth frame (absolute): +X = East, +Y = North, +Z = Up
 * - For normal compass holding (flat or comfortably tilted), we project the visual top edge
 *   of the screen into Earth's horizontal plane. That avoids the 180° flip bug caused by
 *   projecting the back camera (-Z) when beta crosses 0°.
 * - Only when the phone is held nearly upright (> ~75° pitch) do we switch smoothly to the
 *   back-of-phone (-Z) vector so aiming the phone vertically still points accurately.
 */

export type OrientationSample = {
  alpha: number | null;
  beta: number | null;
  gamma: number | null;
  webkitCompassHeading?: number;
  webkitCompassAccuracy?: number;
  absolute?: boolean;
};

export const norm = (angle: number) => ((angle % 360) + 360) % 360;

/** Shortest signed angular difference (to - from) in (-180, 180]. */
export function angleDiff(from: number, to: number): number {
  const d = norm(to - from);
  return d > 180 ? d - 360 : d;
}

export function headingFromEvent(e: OrientationSample, screenAngle = 0): number | null {
  if (
    typeof e.webkitCompassHeading === "number" &&
    Number.isFinite(e.webkitCompassHeading) &&
    e.webkitCompassHeading >= 0
  ) {
    return norm(e.webkitCompassHeading + screenAngle);
  }
  if (e.alpha == null || !Number.isFinite(e.alpha)) return null;

  const rad = Math.PI / 180;
  const z = e.alpha * rad;
  const x = (e.beta ?? 0) * rad;
  const y = (e.gamma ?? 0) * rad;
  const s = screenAngle * rad;

  const cX = Math.cos(x),
    sX = Math.sin(x);
  const cY = Math.cos(y),
    sY = Math.sin(y);
  const cZ = Math.cos(z),
    sZ = Math.sin(z);
  const cS = Math.cos(s),
    sS = Math.sin(s);

  // Visual top edge in device coordinates: [sin(screenAngle), cos(screenAngle), 0]
  // Apply Ry(gamma) -> Rx(beta) -> Rz(alpha)
  const x1 = sS * cY;
  const y1 = cS;
  const z1 = -sS * sY;

  const x2 = x1;
  const y2 = y1 * cX - z1 * sX;

  const topEast = x2 * cZ - y2 * sZ;
  const topNorth = x2 * sZ + y2 * cZ;
  const topMag = Math.hypot(topEast, topNorth);

  // If the phone is held almost completely vertical, project the back of the phone (-Z) instead.
  if (topMag < 0.25) {
    const backEast = -cZ * sY - sZ * sX * cY;
    const backNorth = -sZ * sY + cZ * sX * cY;
    if (Math.hypot(backEast, backNorth) > 1e-5) {
      return norm(Math.atan2(backEast, backNorth) / rad);
    }
    return norm(360 - e.alpha + screenAngle);
  }

  return norm(Math.atan2(topEast, topNorth) / rad);
}

/** Frame-rate independent exponential smoothing for circular angles (degrees). */
export function smoothAngle(
  current: number | null,
  target: number,
  dtSec: number,
  tauSec = 0.09,
): number {
  if (current == null) return norm(target);
  const delta = angleDiff(current, target);
  if (Math.abs(delta) < 0.15) return current;
  const factor = 1 - Math.exp(-Math.min(Math.max(dtSec, 0.004), 0.25) / tauSec);
  return norm(current + delta * factor);
}

/** Cardinal / intercardinal Arabic direction label for a bearing. */
export function arabicDirection(deg: number): string {
  const dirs = [
    "الشمال",
    "الشمال الشرقي",
    "الشرق",
    "الجنوب الشرقي",
    "الجنوب",
    "الجنوب الغربي",
    "الغرب",
    "الشمال الغربي",
  ] as const;
  return dirs[Math.round(norm(deg) / 45) % 8] ?? "الشمال";
}
