import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { browserStorage } from "./browser-storage";

export type NumberStyle = "arabic" | "hindi";
export const NUMBER_STYLE_KEY = "sakina:number-style";

export function formatDigits(value: string | number, style: NumberStyle): string {
  const latin = String(value).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  return style === "arabic" ? latin : latin.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
}

const NumberFormatContext = createContext({
  numberStyle: "hindi" as NumberStyle,
  setNumberStyle: (_style: NumberStyle) => {},
  formatNumber: (value: string | number) => formatDigits(value, "hindi"),
});

export function NumberFormatProvider({ children }: { children: ReactNode }) {
  const [numberStyle, setStyle] = useState<NumberStyle>("hindi");
  useEffect(() => {
    const sync = () =>
      setStyle(browserStorage.getItem(NUMBER_STYLE_KEY) === "arabic" ? "arabic" : "hindi");
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const setNumberStyle = useCallback((style: NumberStyle) => {
    browserStorage.setItem(NUMBER_STYLE_KEY, style);
    setStyle(style);
  }, []);
  const value = useMemo(
    () => ({
      numberStyle,
      setNumberStyle,
      formatNumber: (input: string | number) => formatDigits(input, numberStyle),
    }),
    [numberStyle, setNumberStyle],
  );
  return <NumberFormatContext.Provider value={value}>{children}</NumberFormatContext.Provider>;
}

export const useNumberFormat = () => useContext(NumberFormatContext);
