import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";
import { App } from "@capacitor/app";
import { SakinaAlarm, hasSakinaAlarm } from "./sakina-alarm";
import { nativeInteractionBusy, settleNativeInteraction } from "./native-interaction";

type ShellRouter = {
  history: { back: () => void; canGoBack: () => boolean };
  state: { location: { pathname: string } };
  navigate: (o: { to: string }) => unknown;
};

export function setupNativeShell(router: ShellRouter) {
  if (!Capacitor.isNativePlatform()) return;
  const warn = (e: unknown) => console.warn("Native shell", e);
  // Only disable blur/glass on low-memory devices so standard Android phones keep vibrant colors.
  const nav = navigator as Navigator & { deviceMemory?: number };
  if (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 2) {
    document.documentElement.classList.add("native-lite");
  }
  let wasInactive = false;
  App.addListener("appStateChange", ({ isActive }) => {
    if (!isActive) wasInactive = true;
    else if (wasInactive) {
      settleNativeInteraction();
      wasInactive = false;
    }
  }).catch(warn);
  App.addListener("backButton", () => {
    if (nativeInteractionBusy() || document.visibilityState !== "visible") return;
    if (document.querySelector("[data-adhan-overlay]")) {
      window.dispatchEvent(new Event("sakina:back"));
      return;
    }
    if (
      document.querySelector(
        '[role="dialog"], [role="alertdialog"], [data-state="open"][role="menu"], [data-state="open"][role="listbox"]',
      )
    ) {
      window.dispatchEvent(new Event("sakina:back"));
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      return;
    }
    const path = router.state.location.pathname;
    if (router.history.canGoBack()) {
      if (path !== "/") {
        router.history.back();
        return;
      }
    }
    if (path !== "/") void router.navigate({ to: "/" });
    else void App.exitApp();
  }).catch(warn);
  const applyBar = () => {
    const dark = document.documentElement.classList.contains("dark");
    // Bars take the page colour with readable icons (dark icons on the light theme).
    SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(warn);
    if (hasSakinaAlarm()) SakinaAlarm.setSystemTheme({ dark }).catch(warn);
  };
  applyBar();
  new MutationObserver(applyBar).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  window.addEventListener("unhandledrejection", (e) => {
    console.warn("Unhandled", e.reason);
    e.preventDefault();
  });
}
