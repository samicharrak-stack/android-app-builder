/** Keep system permission/settings transitions from becoming app Back actions. */
let pending = 0;
let settlingUntil = 0;

export function nativeInteractionBusy(now = Date.now()) {
  return pending > 0 || now < settlingUntil;
}

export function settleNativeInteraction() {
  settlingUntil = Date.now() + 800;
}

export async function withNativeInteraction<T>(action: () => Promise<T>): Promise<T> {
  pending++;
  try {
    return await action();
  } finally {
    pending--;
    settleNativeInteraction();
  }
}
