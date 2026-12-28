/** Browser-only preferences boundary; replace this adapter when Cloud is connected. */
export const browserStorage = {
  getItem(key: string): string | null {
    try {
      return typeof window === "undefined" ? null : window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    try {
      if (typeof window !== "undefined") window.localStorage.setItem(key, value);
    } catch {
      /* Storage may be disabled. */
    }
  },
};

export const themeStorageBootScript = `try{var t=localStorage.getItem("theme")||"dark";if(t==="dark")document.documentElement.classList.add("dark")}catch(e){}`;
