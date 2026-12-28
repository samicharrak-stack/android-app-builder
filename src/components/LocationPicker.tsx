import { useEffect, useState } from "react";
import { Loader2, LocateFixed, MapPin, Search, X } from "lucide-react";
import { toast } from "sonner";
import { ARAB_COUNTRIES, CITIES, type CityPreset } from "@/lib/cities";
import { normalizeArabic } from "@/lib/display-helpers";
import { locateViaGps, selectCityPreset, type Coords } from "@/lib/islam";

/** Offline location picker for the 22 Arab countries plus GPS auto-detect. */
export function LocationPicker({
  open,
  currentCity,
  onClose,
  onSelect,
}: {
  open: boolean;
  currentCity: string;
  onClose: () => void;
  onSelect: (coords: Coords) => void;
}) {
  const [query, setQuery] = useState("");
  const [country, setCountry] = useState("");
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState("");

  useEffect(() => {
    if (!open) return;
    window.addEventListener("sakina:back", onClose);
    return () => window.removeEventListener("sakina:back", onClose);
  }, [open, onClose]);

  if (!open) return null;

  const term = normalizeArabic(query);
  const list = CITIES.filter(
    (c) =>
      (!country || c.country === country) &&
      (!term ||
        normalizeArabic(c.name).includes(term) ||
        normalizeArabic(c.country).includes(term)),
  );

  const pickCity = (city: CityPreset) => {
    const coords = selectCityPreset(city);
    onSelect(coords);
    toast.success(`تم اختيار ${city.name}`);
    onClose();
  };

  const detectGps = async () => {
    setLocating(true);
    setGpsError("");
    try {
      const coords = await locateViaGps();
      if (!coords) {
        setGpsError("تعذّر تحديد الموقع. فعّل GPS أو اختر مدينتك يدوياً.");
        return;
      }
      onSelect(coords);
      toast.success(`تم تحديد ${coords.city}`);
      onClose();
    } catch (error) {
      setGpsError(
        error instanceof Error ? error.message : "تعذّر تحديد الموقع. اختر مدينتك يدوياً.",
      );
    } finally {
      setLocating(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="اختيار الموقع"
      className="fixed inset-0 z-[80] flex items-end justify-center bg-foreground/40 p-3 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[84dvh] w-full max-w-md flex-col rounded-3xl border border-border bg-card p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold">الموقع</h2>
            <p className="text-xs text-muted-foreground">{currentCity}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="rounded-full p-2 text-muted-foreground hover:bg-muted"
          >
            <X className="size-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => void detectGps()}
          disabled={locating}
          className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition active:scale-[0.98] disabled:opacity-60"
        >
          {locating ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <LocateFixed className="size-4" />
          )}
          {locating ? "جارٍ تحديد الموقع…" : "تحديد تلقائي (GPS)"}
        </button>
        {gpsError && (
          <p role="status" className="mt-2 text-xs text-destructive">
            {gpsError}
          </p>
        )}

        <label htmlFor="prayer-country" className="mt-4 text-xs font-medium text-muted-foreground">
          الدولة العربية
        </label>
        <select
          id="prayer-country"
          value={country}
          onChange={(e) => {
            setCountry(e.target.value);
            setQuery("");
          }}
          className="mt-1.5 w-full rounded-xl border bg-background p-3 text-sm"
        >
          <option value="">كل الدول ({ARAB_COUNTRIES.length})</option>
          {ARAB_COUNTRIES.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>

        <div className="relative mt-3">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="البحث عن المدينة"
            placeholder="ابحث عن المدينة أو الولاية…"
            className="w-full rounded-2xl border bg-background py-2.5 pr-10 pl-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <ul className="mt-3 min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain pl-1">
          {list.map((city) => (
            <li key={city.id}>
              <button
                type="button"
                onClick={() => pickCity(city)}
                className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-right text-sm transition hover:bg-muted ${
                  currentCity === city.name
                    ? "bg-mint font-semibold text-primary"
                    : "bg-background/60"
                }`}
              >
                <span className="flex items-center gap-2">
                  <MapPin className="size-4 shrink-0 text-primary" />
                  <span>{city.name}</span>
                </span>
                <span className="text-xs text-muted-foreground">{city.country}</span>
              </button>
            </li>
          ))}
          {!list.length && (
            <p className="py-6 text-center text-sm text-muted-foreground">لا توجد مدينة مطابقة.</p>
          )}
        </ul>
      </div>
    </div>
  );
}
