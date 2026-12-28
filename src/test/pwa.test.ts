import { afterEach, describe, expect, it, vi } from "vitest";

const originalServiceWorker = Object.getOwnPropertyDescriptor(navigator, "serviceWorker");

function mockServiceWorker(value: Partial<ServiceWorkerContainer>) {
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: value as ServiceWorkerContainer,
  });
}

afterEach(() => {
  if (originalServiceWorker) {
    Object.defineProperty(navigator, "serviceWorker", originalServiceWorker);
  } else {
    Reflect.deleteProperty(navigator, "serviceWorker");
  }
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetModules();
});

describe("Offline startup", () => {
  it("registers when page load already finished, only once", async () => {
    vi.stubEnv("PROD", true);
    const register = vi.fn().mockResolvedValue({ scope: "http://localhost:3000/" });
    mockServiceWorker({ register, getRegistrations: vi.fn().mockResolvedValue([]) });
    vi.spyOn(document, "readyState", "get").mockReturnValue("complete");
    const { initPwa } = await import("@/lib/pwa");
    initPwa();
    initPwa();
    expect(register).toHaveBeenCalledExactlyOnceWith("/sw.js", { scope: "/" });
  });

  it("unregisters the app worker in development without touching other workers", async () => {
    vi.stubEnv("PROD", false);
    const unregister = vi.fn();
    const messagingUnregister = vi.fn();
    const register = vi.fn();
    const workers = [
      { active: { scriptURL: "http://localhost:3000/sw.js" }, unregister },
      {
        active: { scriptURL: "http://localhost:3000/firebase-messaging-sw.js" },
        unregister: messagingUnregister,
      },
    ];
    mockServiceWorker({ register, getRegistrations: vi.fn().mockResolvedValue(workers) });
    const { initPwa } = await import("@/lib/pwa");
    initPwa();
    await vi.waitFor(() => expect(unregister).toHaveBeenCalledOnce());
    expect(register).not.toHaveBeenCalled();
    expect(messagingUnregister).not.toHaveBeenCalled();
  });
});
