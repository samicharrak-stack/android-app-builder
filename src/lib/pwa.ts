/**
 * Single guarded PWA service-worker registrar.
 * Registers `/sw.js` only on published, non-preview, top-level origins.
 * Unregisters any stale `/sw.js` in dev, Lovable preview, iframe, or `?sw=off`.
 */
const PREVIEW_SUFFIXES = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"];
const PREVIEW_LABEL = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;
const DEV_PROJECT_LABEL = /^project--[a-z0-9-]+-dev$/;

function isRefusedHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === "lovableproject.com" ||
    host.endsWith(".lovableproject.com") ||
    host === "lovableproject-dev.com" ||
    host.endsWith(".lovableproject-dev.com") ||
    host === "beta.lovable.dev" ||
    host.endsWith(".beta.lovable.dev")
  ) {
    return true;
  }
  for (const suffix of PREVIEW_SUFFIXES) {
    if (host.endsWith(suffix)) {
      const label = host.slice(0, -suffix.length);
      if (PREVIEW_LABEL.test(label) || DEV_PROJECT_LABEL.test(label)) return true;
    }
  }
  return false;
}

function shouldRefuseRegistration(): boolean {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return true;
  if (!import.meta.env.PROD) return true;
  if (window.self !== window.top) return true;
  if (new URLSearchParams(window.location.search).get("sw") === "off") return true;
  if (isRefusedHost(window.location.hostname)) return true;
  return false;
}

async function unregisterAppSw() {
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      regs
        .filter((r) => {
          const url = r.active?.scriptURL ?? r.waiting?.scriptURL ?? r.installing?.scriptURL ?? "";
          return url.endsWith("/sw.js");
        })
        .map((r) => r.unregister()),
    );
  } catch {
    /* ignore */
  }
}

let initialized = false;

export function initPwa() {
  if (initialized || typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  initialized = true;

  if (shouldRefuseRegistration()) {
    void unregisterAppSw();
    return;
  }

  const register = () => {
    void (async () => {
      try {
        const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        // Cache the current page shell into Workbox runtime cache so first-visit offline reload works.
        if (typeof caches !== "undefined") {
          const cache = await caches.open(`workbox-runtime-${reg.scope}`);
          const currentPath = window.location.pathname || "/";
          if (!(await cache.match(currentPath))) {
            await cache.add(currentPath).catch(() => {});
          }
        }
      } catch {
        /* offline caching unavailable in this environment */
      }
    })();
  };
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}
