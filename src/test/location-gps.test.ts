import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { locateViaGps, readSavedCoords } from "@/lib/islam";

const gps = vi.hoisted(() => ({
  native: true,
  checkPermissions: vi.fn(),
  requestPermissions: vi.fn(),
  getCurrentPosition: vi.fn(),
}));
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => gps.native } }));
vi.mock("@capacitor/geolocation", () => ({ Geolocation: gps }));
beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  gps.native = true;
  gps.getCurrentPosition.mockResolvedValue({ coords: { latitude: 36.75, longitude: 3.06 } });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify({ city: "الجزائر" }))),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("GPS permissions", () => {
  it("accepts approximate location without asking again for precise access", async () => {
    gps.checkPermissions.mockResolvedValue({ location: "denied", coarseLocation: "granted" });
    const position = await locateViaGps();
    expect(gps.requestPermissions).not.toHaveBeenCalled();
    expect(gps.getCurrentPosition).toHaveBeenCalledWith(
      expect.objectContaining({ enableHighAccuracy: false }),
    );
    expect(position).toMatchObject({ lat: 36.75, lng: 3.06, source: "gps" });
    expect(readSavedCoords()?.city).toBe("الجزائر");
  });
  it("requests permissions before locating a first-time user", async () => {
    gps.checkPermissions.mockResolvedValue({ location: "prompt", coarseLocation: "prompt" });
    gps.requestPermissions.mockResolvedValue({ location: "granted", coarseLocation: "granted" });
    expect(await locateViaGps()).toMatchObject({ source: "gps" });
    expect(gps.requestPermissions).toHaveBeenCalledWith({
      permissions: ["location", "coarseLocation"],
    });
  });
  it("explains denied permission without overwriting a selected city", async () => {
    const saved = { lat: 21.42, lng: 39.82, city: "مكة", source: "city" };
    localStorage.setItem("sakina:last-pos", JSON.stringify(saved));
    gps.checkPermissions.mockResolvedValue({ location: "denied", coarseLocation: "denied" });
    gps.requestPermissions.mockResolvedValue({ location: "denied", coarseLocation: "denied" });
    await expect(locateViaGps()).rejects.toThrow("اسمح لسكينة بالوصول إلى الموقع");
    expect(gps.getCurrentPosition).not.toHaveBeenCalled();
    expect(readSavedCoords()?.city).toBe("مكة");
  });
});
