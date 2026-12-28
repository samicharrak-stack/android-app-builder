import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Volume2 } from "lucide-react";
import { compareRecitation, type RecitationDiffItem } from "@/lib/recitation-review";
import { Button } from "./ui/button";

import { getSpeechRecognitionCtor } from "@/lib/speech-recognition";
import { createContinuousRecitation } from "@/lib/continuous-recitation";

export function SelfRecitation({
  text,
  label,
  onListen,
}: {
  text: string;
  label: string;
  onListen: () => void;
}) {
  const [revealed, setRevealed] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    matches: boolean;
    differences: number;
    expectedWords: number;
    diff: RecitationDiffItem[];
  } | null>(null);

  const recognitionRef = useRef<ReturnType<typeof createContinuousRecitation> | null>(null);
  const transcriptRef = useRef("");

  const stopListening = () => {
    recognitionRef.current?.stop();
    setListening(false);
  };

  useEffect(() => {
    return () => {
      recognitionRef.current?.dispose();
    };
  }, []);

  const toggleVoice = () => {
    if (listening) {
      stopListening();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError("المتصفح لا يدعم التعرّف الصوتي. استخدم الكشف والمراجعة الذاتية.");
      return;
    }

    setError("");
    setResult(null);
    setTranscript("");
    transcriptRef.current = "";

    recognitionRef.current?.dispose();
    const rec = createContinuousRecitation(Ctor, {
      transcript: (value) => {
        transcriptRef.current = value;
        setTranscript(value);
      },
      error: (message) => {
        setError(message);
        setListening(false);
      },
      ended: (value) => {
        setListening(false);
        if (value.trim()) setResult(compareRecitation(text, value));
      },
    });
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  return (
    <section
      aria-label={`تسميع ${label}`}
      className="self-recitation my-3 rounded-3xl border border-primary/20 bg-card p-5 shadow-soft"
    >
      <p className="mb-3 text-sm font-semibold text-primary">{label}</p>

      {revealed ? (
        <p className="font-quran text-2xl leading-loose">{text}</p>
      ) : (
        <p className="rounded-xl bg-secondary p-5 text-center text-sm text-muted-foreground">
          الآيات مخفية — سمّع بصوتك أو من حفظك ثم اكشفها للمراجعة
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setRevealed((v) => !v)}>
          {revealed ? "إخفاء الآية" : "كشف الآية"}
        </Button>
        <Button variant="outline" onClick={onListen}>
          <Volume2 className="size-4" />
          استمع
        </Button>
        <Button
          variant={listening ? "default" : "outline"}
          onClick={toggleVoice}
          aria-pressed={listening}
        >
          {listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
          {listening ? "إيقاف" : "تسميع بالصوت"}
        </Button>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        مقارنة الكلمات للمراجعة فقط، وليست تقييمًا للتجويد. قد تحتاج خدمة الصوت إلى الإنترنت.
      </p>
      {listening && (
        <p role="status" className="mt-3 font-semibold text-primary">
          الميكروفون يعمل — تابع قراءة الآيات، ثم اضغط إيقاف عند الانتهاء
        </p>
      )}

      {error && (
        <p role="status" className="mt-3 text-xs text-destructive">
          {error}
        </p>
      )}

      {transcript && !result && (
        <p className="mt-3 rounded-xl bg-muted/60 px-3 py-2 text-sm leading-relaxed text-muted-foreground">
          {transcript}
        </p>
      )}

      {result && (
        <div className="mt-3 space-y-2 rounded-xl border border-border bg-background/70 p-3">
          <p
            role="status"
            className={`text-xs font-semibold ${
              result.matches
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-amber-700 dark:text-amber-400"
            }`}
          >
            {result.matches
              ? "أحسنت، التلاوة مطابقة للآيات."
              : `تم رصد ${result.differences} فرق نصي. راجع الكلمات الملوّنة:`}
          </p>
          <div className="flex flex-wrap gap-1.5 text-sm leading-relaxed">
            {result.diff.map((item, idx) => (
              <span
                key={`${item.word}-${idx}`}
                className={
                  item.status === "match"
                    ? "rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-emerald-700 dark:text-emerald-300"
                    : item.status === "missing"
                      ? "rounded-md bg-amber-500/15 px-1.5 py-0.5 text-amber-800 underline decoration-dotted dark:text-amber-300"
                      : "rounded-md bg-rose-500/15 px-1.5 py-0.5 text-rose-700 line-through dark:text-rose-300"
                }
              >
                {item.word}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
