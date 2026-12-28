/**
 * The app's sounds: a soft two-note chime when a dhikr finishes (playDoneChime) or a
 * recitation starts (playRecitationChime), and a short soft tick when moving across the
 * bottom navigation bar (playNavTick). Taps anywhere else stay silent.
 */
import { vibrate } from "@/lib/haptics";

let ctx: AudioContext | null = null;

function chime(vibration: number | number[] | null) {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const t0 = ctx.currentTime;
    [523.25, 783.99].forEach((freq, i) => {
      const t = t0 + i * 0.12;
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.06, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(t);
      osc.stop(t + 0.65);
    });
    if (vibration) vibrate(vibration);
  } catch {
    /* ignore */
  }
}

/** A dhikr reached its full count. */
export function playDoneChime() {
  chime([20, 60, 20]);
}

/** A recitation is about to start. */
export function playRecitationChime() {
  chime(20);
}

/** Moving to another item in the bottom navigation bar. */
export function playNavTick() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.exponentialRampToValueAtTime(660, t + 0.06);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.05, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
    vibrate(8);
  } catch {
    /* ignore */
  }
}
