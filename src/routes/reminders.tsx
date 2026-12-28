import { useNumberFormat } from "@/lib/number-format";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  AlarmClock,
  BatteryCharging,
  Bell,
  BellRing,
  CalendarHeart,
  MapPin,
  MonitorSmartphone,
  Rocket,
  Save,
  Sparkles,
  Volume2,
} from "lucide-react";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { LocationPicker } from "@/components/LocationPicker";
import {
  ADHAN_VOICES,
  DEFAULT_ADHAN_VOICE,
  readAdhanVoice,
  saveAdhanVoice,
  type AdhanVoiceId,
} from "@/lib/adhan-sounds";
import { getInitialCoords, readCalcMethod, type Coords } from "@/lib/islam";
import {
  adhkarNames,
  defaultPeriodic,
  defaultReminders,
  defaultSunnah,
  intervalOptions,
  prayerNames,
  type PrayerKey,
} from "@/lib/reminder-plan";
import { showAdhan } from "@/lib/adhan-bus";
import { isIOS, isNative, readReminders, saveReminders } from "@/lib/reminders";
import { SakinaAlarm, hasSakinaAlarm } from "@/lib/sakina-alarm";
import { withNativeInteraction } from "@/lib/native-interaction";
import { persistReminders } from "@/lib/reminders";
import { downloadAllAdhans, downloadedAdhanCount } from "@/lib/adhan-offline";

export const Route = createFileRoute("/reminders")({
  head: () => ({
    meta: [
      { title: "التذكيرات — سكينة" },
      { name: "description", content: "تذكيرات الصلاة والأذان والأذكار والسنن." },
      { property: "og:title", content: "التذكيرات — سكينة" },
      { property: "og:description", content: "اختر الصلوات وأوقات الأذكار والسنن." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Reminders,
});

function Reminders() {
  const { formatNumber: toAr } = useNumberFormat();
  const [prefs, setPrefs] = useState(defaultReminders);
  const [voice, setVoice] = useState<AdhanVoiceId>(DEFAULT_ADHAN_VOICE);
  const [native, setNative] = useState(false);
  const [ios, setIos] = useState(false);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const [downloaded, setDownloaded] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [downloadMessage, setDownloadMessage] = useState("");
  useEffect(() => {
    void downloadedAdhanCount()
      .then(setDownloaded)
      .catch(() => {});
  }, []);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [fullScreen, setFullScreen] = useState(true);
  const [overlay, setOverlay] = useState(true);
  const [battery, setBattery] = useState({ unrestricted: true, hasAutostart: false });

  useEffect(() => {
    if (!hasSakinaAlarm()) return;
    const check = () =>
      void SakinaAlarm.status()
        .then((s) => {
          setFullScreen(s.fullScreen);
          setOverlay(s.overlay !== false);
        })
        .catch(() => {});
    check();
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);

  useEffect(() => {
    if (!hasSakinaAlarm()) return;
    const check = () =>
      void SakinaAlarm.batteryStatus()
        .then(setBattery)
        .catch(() => {});
    check();
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);

  useEffect(() => {
    const stored = readReminders();
    const initialLoc = stored.location ?? getInitialCoords();
    const currentVoice = readAdhanVoice();
    setVoice(currentVoice);
    setPrefs({
      ...stored,
      adhanVoice: currentVoice,
      sunnah: { ...defaultSunnah, ...(stored.sunnah ?? {}) },
      location: { lat: initialLoc.lat, lng: initialLoc.lng, city: initialLoc.city },
      method: readCalcMethod(),
    });
    setNative(isNative());
    setIos(isIOS());
  }, []);

  const handleVoiceSelect = (id: AdhanVoiceId) => {
    setVoice(id);
    saveAdhanVoice(id);
    setPrefs((prev) => ({ ...prev, adhanVoice: id }));
  };

  const save = async () => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setMessage("");
    try {
      // Keep choices even if Android destroys the activity during a permission dialog.
      persistReminders({ ...prefs, adhanVoice: voice, method: readCalcMethod() });
      if (prefs.enabled && native) {
        const permission = await withNativeInteraction(() =>
          LocalNotifications.requestPermissions(),
        );
        if (permission.display !== "granted") {
          setMessage("الإشعارات غير مسموحة. فعّلها من إعدادات الهاتف.");
          return;
        }
      }
      if (prefs.enabled && prefs.prayers.length && !prefs.location) {
        setMessage("حدد موقع الصلاة أولاً.");
        return;
      }
      const result = await saveReminders({
        ...prefs,
        adhanVoice: voice,
        method: readCalcMethod(),
      });
      setMessage(
        !native
          ? "تم الحفظ. التنبيهات الكاملة تعمل في تطبيق الهاتف."
          : !prefs.enabled
            ? "تم إيقاف التذكيرات."
            : !result.exact
              ? `تمت جدولة ${toAr(result.count)} تذكيراً. فعّل التنبيه الدقيق لضمان الوقت.`
              : result.fullScreen === false
                ? `تمت جدولة ${toAr(result.count)} تذكيراً. فعّل شاشة الأذان الكاملة.`
                : ios
                  ? `تمت جدولة ${toAr(result.count)} تذكيراً.`
                  : `تمت جدولة ${toAr(result.count)} تذكيراً بدقة للأيام القادمة.`,
      );
    } catch {
      setMessage("حُفظت اختياراتك، وتعذّرت جدولة التنبيهات.");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  const openSettings = async (action: () => Promise<unknown>) => {
    persistReminders({ ...prefs, adhanVoice: voice });
    try {
      await withNativeInteraction(action);
    } catch {
      setMessage("تعذّر فتح الإعداد. راجع أذونات سكينة في إعدادات الهاتف.");
    }
  };

  const handlePickLocation = (c: Coords) => {
    setPrefs((prev) => ({
      ...prev,
      location: { lat: c.lat, lng: c.lng, city: c.city },
      method: readCalcMethod(),
    }));
    setMessage(`تم اختيار ${c.city}. اضغط «حفظ التذكيرات».`);
  };

  const sunnah = prefs.sunnah ?? defaultSunnah;

  return (
    <main className="reminders-screen mx-auto w-full max-w-md px-4 py-6" aria-busy={busy}>
      <header className="flex items-center gap-3">
        <span className="rounded-xl bg-mint p-3 text-primary">
          <BellRing className="size-6" />
        </span>
        <div>
          <h1 className="text-2xl font-bold">التذكيرات</h1>
          <p className="text-sm text-muted-foreground">الصلاة والأذان والأذكار والسنن</p>
        </div>
      </header>

      <section className="mt-5 rounded-3xl border bg-card p-5" aria-label="الأذان دون إنترنت">
        <h2 className="font-semibold">جميع أصوات الأذان دون إنترنت</h2>
        <p className="mt-2 text-xs leading-6 text-muted-foreground">
          الأصوات الأربعة مضمّنة في نسخة Android. على الموقع، نزّلها مرة واحدة على هذا الجهاز
          للاستماع دون اتصال. فتح الموقع دون إنترنت متاح بعد نشره وزيارته.
        </p>
        <Button
          className="mt-3"
          disabled={downloading || downloaded === ADHAN_VOICES.length}
          onClick={() => {
            setDownloading(true);
            setDownloadMessage("");
            void downloadAllAdhans(setDownloaded)
              .then(() => setDownloadMessage("حُفظت أصوات الأذان الأربعة على هذا الجهاز."))
              .catch((e: unknown) =>
                setDownloadMessage(e instanceof Error ? e.message : "تعذّر التنزيل. أعد المحاولة."),
              )
              .finally(() => setDownloading(false));
          }}
        >
          {downloaded === ADHAN_VOICES.length
            ? "الأصوات الأربعة جاهزة دون إنترنت"
            : downloading
              ? `جارٍ التنزيل ${toAr(downloaded)} / ${toAr(ADHAN_VOICES.length)}`
              : "تنزيل جميع أصوات الأذان"}
        </Button>
        <p role="status" className="mt-2 text-xs text-muted-foreground">
          {downloadMessage || `${toAr(downloaded)} من ${toAr(ADHAN_VOICES.length)} أصوات محفوظة`}
        </p>
      </section>

      <div className="mt-5 flex items-center justify-between border-y py-5">
        <label htmlFor="reminders-enabled" className="flex items-center gap-2 font-semibold">
          <Bell className="size-5 text-primary" />
          تفعيل التذكيرات
        </label>
        <Switch
          id="reminders-enabled"
          checked={prefs.enabled}
          onCheckedChange={(enabled) => setPrefs((previous) => ({ ...previous, enabled }))}
        />
      </div>

      <section className="py-5">
        <h2 className="font-semibold">مواعيد الصلاة</h2>
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">{prefs.location?.city ?? "لم يُحدد موقع"}</p>
          <Button variant="outline" size="sm" disabled={busy} onClick={() => setPickerOpen(true)}>
            <MapPin />
            تغيير الموقع
          </Button>
        </div>
        <div className="mt-3 divide-y">
          {(Object.keys(prayerNames) as PrayerKey[]).map((key) => (
            <div key={key} className="flex items-center justify-between py-3">
              <label htmlFor={`prayer-${key}`}>{prayerNames[key]}</label>
              <Switch
                id={`prayer-${key}`}
                checked={prefs.prayers.includes(key)}
                onCheckedChange={(checked) =>
                  setPrefs({
                    ...prefs,
                    prayers: checked
                      ? [...prefs.prayers, key]
                      : prefs.prayers.filter((p) => p !== key),
                  })
                }
              />
            </div>
          ))}
        </div>
      </section>

      <section className="border-t py-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-semibold">
            <Volume2 className="size-5 text-primary" />
            صوت الأذان
          </h2>
          <Switch
            aria-label="صوت الأذان"
            checked={prefs.adhanSound !== false}
            onCheckedChange={(adhanSound) => setPrefs({ ...prefs, adhanSound })}
          />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {ADHAN_VOICES.map((v, idx) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={voice === v.id}
              onClick={() => handleVoiceSelect(v.id)}
              className={`rounded-2xl border px-3 py-2.5 text-right transition ${
                ADHAN_VOICES.length % 2 === 1 && idx === 0 ? "col-span-2" : ""
              } ${
                voice === v.id
                  ? "border-primary bg-mint text-primary"
                  : "border-border bg-card text-foreground"
              }`}
            >
              <span className="block text-sm font-semibold">{v.label}</span>
              <span className="block text-[11px] text-muted-foreground">{v.subtitle}</span>
            </button>
          ))}
        </div>

        <Button
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={() => {
            if (hasSakinaAlarm()) {
              void SakinaAlarm.previewAdhan({
                heading: "صلاة الظهر",
                prayer: "dhuhr",
                sound: prefs.adhanSound !== false,
              }).catch(() => showAdhan("dhuhr", true, prefs.adhanSound !== false));
              return;
            }
            showAdhan("dhuhr", true, prefs.adhanSound !== false);
          }}
        >
          <MonitorSmartphone />
          معاينة شاشة الأذان
        </Button>
        <p className="mt-2 text-xs text-muted-foreground">
          يعرض نفس شاشة الأذان التي تظهر عندما يكون التطبيق ساكناً أو مغلقاً.
        </p>
      </section>

      <section className="border-t py-5">
        <h2 className="flex items-center gap-2 font-semibold">
          <CalendarHeart className="size-5 text-primary" />
          تنبيهات السنن
        </h2>
        <div className="mt-3 divide-y">
          <div className="flex items-center justify-between py-3">
            <div>
              <label htmlFor="sunnah-kahf" className="text-sm font-medium">
                سورة الكهف
              </label>
              <p className="text-xs text-muted-foreground">كل جمعة · ٠٩:٠٠</p>
            </div>
            <Switch
              id="sunnah-kahf"
              checked={sunnah.kahf}
              onCheckedChange={(kahf) => setPrefs({ ...prefs, sunnah: { ...sunnah, kahf } })}
            />
          </div>
          <div className="flex items-center justify-between py-3">
            <div>
              <label htmlFor="sunnah-fasting" className="text-sm font-medium">
                صيام الاثنين والخميس
              </label>
              <p className="text-xs text-muted-foreground">مساء الأحد والأربعاء</p>
            </div>
            <Switch
              id="sunnah-fasting"
              checked={sunnah.fasting}
              onCheckedChange={(fasting) => setPrefs({ ...prefs, sunnah: { ...sunnah, fasting } })}
            />
          </div>
          <div className="flex items-center justify-between py-3">
            <div>
              <label htmlFor="sunnah-white-days" className="text-sm font-medium">
                صيام الأيام البيض
              </label>
              <p className="text-xs text-muted-foreground">ليلة ١٣ من كل شهر هجري</p>
            </div>
            <Switch
              id="sunnah-white-days"
              checked={sunnah.whiteDays}
              onCheckedChange={(whiteDays) =>
                setPrefs({ ...prefs, sunnah: { ...sunnah, whiteDays } })
              }
            />
          </div>
        </div>
      </section>

      <section className="border-t py-5">
        <h2 className="flex items-center gap-2 font-semibold">
          <AlarmClock className="size-5 text-primary" />
          أوقات الأذكار
        </h2>
        <div className="mt-3 divide-y">
          {prefs.adhkar.map((item, i) => (
            <div key={item.key} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <label htmlFor={`dhikr-${item.key}`} className="text-sm">
                {adhkarNames[item.key]}
              </label>
              <div className="flex items-center gap-3">
                <Input
                  type="time"
                  dir="ltr"
                  aria-label={`وقت ${adhkarNames[item.key]}`}
                  value={item.time}
                  className="w-28 bg-card"
                  onChange={(e) =>
                    setPrefs({
                      ...prefs,
                      adhkar: prefs.adhkar.map((d, j) =>
                        j === i ? { ...d, time: e.target.value } : d,
                      ),
                    })
                  }
                />
                <Switch
                  id={`dhikr-${item.key}`}
                  checked={item.enabled}
                  onCheckedChange={(enabled) =>
                    setPrefs({
                      ...prefs,
                      adhkar: prefs.adhkar.map((d, j) => (j === i ? { ...d, enabled } : d)),
                    })
                  }
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t py-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-semibold">
            <Sparkles className="size-5 text-primary" />
            أذكار دورية
          </h2>
          <Switch
            aria-label="أذكار من حين لآخر"
            checked={(prefs.periodic ?? defaultPeriodic).enabled}
            onCheckedChange={(enabled) =>
              setPrefs({ ...prefs, periodic: { ...(prefs.periodic ?? defaultPeriodic), enabled } })
            }
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {intervalOptions.map((h) => (
            <button
              key={h}
              type="button"
              data-active={(prefs.periodic ?? defaultPeriodic).everyHours === h}
              onClick={() =>
                setPrefs({
                  ...prefs,
                  periodic: { ...(prefs.periodic ?? defaultPeriodic), everyHours: h },
                })
              }
              className="chip text-xs"
            >
              كل {h === 1 ? "ساعة" : h === 2 ? "ساعتين" : `${toAr(h)} ساعات`}
            </button>
          ))}
        </div>
      </section>

      {native && !ios && (
        <Button
          variant="outline"
          className="mb-4 w-full"
          onClick={async () => {
            try {
              await openSettings(() => LocalNotifications.changeExactNotificationSetting());
            } catch {
              setMessage("راجع إعداد المنبهات في هاتفك.");
            }
          }}
        >
          <AlarmClock />
          السماح بالتنبيه الدقيق
        </Button>
      )}

      {native && !fullScreen && (
        <Button
          variant="outline"
          className="mb-4 w-full"
          onClick={() => void openSettings(() => SakinaAlarm.openFullScreenSettings())}
        >
          <MonitorSmartphone />
          السماح بشاشة الأذان
        </Button>
      )}

      {native && !overlay && (
        <Button
          variant="outline"
          className="mb-4 w-full"
          onClick={() => void openSettings(() => SakinaAlarm.openOverlaySettings()).catch(() => {})}
        >
          <MonitorSmartphone />
          الظهور فوق التطبيقات
        </Button>
      )}

      {native && !battery.unrestricted && (
        <Button
          variant="outline"
          className="mb-4 w-full"
          onClick={() => void openSettings(() => SakinaAlarm.openBatterySettings()).catch(() => {})}
        >
          <BatteryCharging />
          إيقاف توفير البطارية
        </Button>
      )}

      {native && battery.hasAutostart && (
        <Button
          variant="outline"
          className="mb-4 w-full"
          onClick={() =>
            void openSettings(() => SakinaAlarm.openAutostartSettings()).catch(() => {})
          }
        >
          <Rocket />
          السماح بالتشغيل التلقائي
        </Button>
      )}

      <Button className="w-full" disabled={busy} onClick={() => void save()}>
        <Save />
        {busy ? "جارٍ الحفظ…" : "حفظ التذكيرات"}
      </Button>
      {message && (
        <p role="status" className="mt-4 text-sm leading-7 text-primary">
          {message}
        </p>
      )}

      <LocationPicker
        open={pickerOpen}
        currentCity={prefs.location?.city ?? "مكة المكرمة"}
        onClose={() => setPickerOpen(false)}
        onSelect={handlePickLocation}
      />
    </main>
  );
}
