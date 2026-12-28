import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";

export type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<{ 0?: { transcript?: string } }> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
};
type SpeechCtor = new () => SpeechRecognitionLike;
type NativeSpeech = {
  start(options: { language: string; session: string }): Promise<void>;
  stop(): Promise<void>;
  cancel(): Promise<void>;
  addListener(
    event: "speech",
    listener: (data: {
      text?: string;
      error?: string;
      finished?: boolean;
      session?: string;
    }) => void,
  ): Promise<PluginListenerHandle>;
};
const speech = registerPlugin<NativeSpeech>("SakinaSpeech");

/** Android WebView has no Web Speech engine: use the device recognizer instead. */
class AndroidRecognition implements SpeechRecognitionLike {
  lang = "ar-SA";
  interimResults = true;
  continuous = false;
  onresult: SpeechRecognitionLike["onresult"] = null;
  onerror: SpeechRecognitionLike["onerror"] = null;
  onend: SpeechRecognitionLike["onend"] = null;
  private session = "";
  private listener: PluginListenerHandle | null = null;
  private cancelled = false;
  private finished = false;
  private started = false;
  private stopping = false;
  start() {
    void this.begin();
  }
  private async begin() {
    try {
      this.session = crypto.randomUUID();
      this.listener = await speech.addListener("speech", (data) => {
        if (this.cancelled || this.finished || data.session !== this.session) return;
        if (data.text) this.onresult?.({ results: [{ 0: { transcript: data.text } }] });
        if (data.error) this.onerror?.({ error: data.error });
        if (data.finished) this.finish();
      });
      if (this.cancelled) {
        await this.removeListener();
        return;
      }
      await speech.start({ language: this.lang, session: this.session });
      this.started = true;
      if (this.cancelled) await speech.cancel();
      else if (this.stopping) await speech.stop();
    } catch (error) {
      if (!this.cancelled) {
        const code =
          error && typeof error === "object" && "code" in error
            ? String(error.code)
            : "audio-capture";
        this.onerror?.({ error: code });
        this.finish();
      }
      await this.removeListener();
    }
  }
  stop() {
    this.stopping = true;
    if (this.started && !this.finished) void speech.stop().catch(() => this.finish());
  }
  abort() {
    this.cancelled = true;
    if (this.started && !this.finished) void speech.cancel().catch(() => {});
    void this.removeListener();
  }
  private finish() {
    if (this.finished) return;
    this.finished = true;
    this.onend?.();
    void this.removeListener();
  }
  private async removeListener() {
    const listener = this.listener;
    this.listener = null;
    if (listener) await listener.remove();
  }
}

export function getSpeechRecognitionCtor(): SpeechCtor | null {
  if (typeof window === "undefined") return null;
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android")
    return AndroidRecognition;
  const browser = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition ?? null;
}
export function speechErrorMessage(code?: string): string {
  if (code === "not-allowed" || code === "service-not-allowed")
    return "اسمح باستخدام الميكروفون من إعدادات الهاتف للتسميع الصوتي.";
  if (code === "no-speech") return "لم يُسمع صوت واضح. اقترب من الميكروفون وحاول مجدداً.";
  if (code === "unavailable")
    return "خدمة التعرّف الصوتي غير متوفرة. فعّل خدمة الكلام من Google على هاتفك.";
  if (code === "network") return "تعذّر الاتصال بخدمة التعرّف الصوتي. تحقق من اتصال الإنترنت.";
  if (code === "language-unavailable")
    return "فعّل اللغة العربية في خدمة التعرّف الصوتي على الهاتف.";
  return "تعذّر تشغيل التسميع. تحقق من إذن الميكروفون وحاول مجدداً.";
}
