import { speechErrorMessage, type SpeechRecognitionLike } from "./speech-recognition";

/** Keep one user session across the short utterances emitted by browser and Android engines. */
export function createContinuousRecitation(
  Ctor: new () => SpeechRecognitionLike,
  callbacks: {
    transcript: (text: string) => void;
    error: (message: string) => void;
    ended: (text: string) => void;
  },
) {
  let wanted = false;
  let disposed = false;
  let current: SpeechRecognitionLike | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let committed = "";
  let utterance = "";
  const text = () => [committed, utterance].filter(Boolean).join(" ").trim();
  const begin = () => {
    if (!wanted || disposed) return;
    const rec = new Ctor();
    current = rec;
    utterance = "";
    rec.lang = "ar-SA";
    rec.interimResults = true;
    rec.continuous = true;
    rec.onresult = (event) => {
      if (disposed || current !== rec) return;
      utterance = Array.from(event.results, (r) => r[0]?.transcript ?? "")
        .join(" ")
        .trim();
      callbacks.transcript(text());
    };
    rec.onerror = (event) => {
      if (disposed || current !== rec) return;
      // A silence timeout is an utterance boundary, not a request to stop the user's session.
      if (event.error === "no-speech") return;
      wanted = false;
      callbacks.error(speechErrorMessage(event.error));
    };
    rec.onend = () => {
      if (disposed || current !== rec) return;
      committed = text();
      utterance = "";
      current = null;
      rec.onresult = rec.onerror = rec.onend = null;
      if (wanted) timer = setTimeout(begin, 300);
      else callbacks.ended(committed);
    };
    try {
      rec.start();
    } catch {
      wanted = false;
      current = null;
      callbacks.error("تعذّر تشغيل الميكروفون.");
      callbacks.ended(text());
    }
  };
  return {
    start() {
      if (wanted || disposed) return;
      wanted = true;
      begin();
    },
    stop() {
      wanted = false;
      clearTimeout(timer);
      if (current) {
        try {
          current.stop();
        } catch {
          callbacks.ended(text());
        }
      } else callbacks.ended(text());
    },
    dispose() {
      disposed = true;
      wanted = false;
      clearTimeout(timer);
      if (current) {
        current.onresult = current.onerror = current.onend = null;
        try {
          if (current.abort) current.abort();
          else current.stop();
        } catch {
          /* already ended */
        }
      }
      current = null;
    },
  };
}
