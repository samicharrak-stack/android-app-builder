import { useEffect, useRef, useState } from "react";
import { Download, Share2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  deliverImage,
  downloadImage,
  onImageDelivery,
  type ImageRequest,
} from "@/lib/image-delivery";

export function AyahImagePreview() {
  const [request, setRequest] = useState<ImageRequest | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const active = useRef<ImageRequest | null>(null);
  useEffect(
    () =>
      onImageDelivery((next) => {
        active.current?.resolve("cancelled");
        active.current = next;
        setFile(null);
        setError("");
        setRequest(next);
      }),
    [],
  );
  useEffect(() => {
    if (!request) return;
    let disposed = false;
    let objectUrl = "";
    void request
      .prepare()
      .then((image) => {
        if (disposed) return;
        objectUrl = URL.createObjectURL(image);
        setFile(image);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (!disposed) setError("تعذّر تجهيز الصورة. أغلق النافذة وحاول مجددًا.");
      });
    return () => {
      disposed = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setUrl("");
    };
  }, [request]);
  const finish = (result: "shared" | "downloaded" | "cancelled") => {
    request?.resolve(result);
    active.current = null;
    setRequest(null);
  };
  return (
    <Dialog
      open={!!request}
      onOpenChange={(open) => {
        if (!open && !busy) finish("cancelled");
      }}
    >
      <DialogContent
        className="max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-sm overflow-y-auto rounded-3xl"
        dir="rtl"
      >
        <DialogTitle>صورة الآية</DialogTitle>
        <DialogDescription>
          جهزنا لك بطاقة جميلة. على الهاتف اختر المشاركة ثم حفظ الصورة أو حفظ في الملفات.
        </DialogDescription>
        {url && (
          <img src={url} alt="معاينة بطاقة الآية" className="mx-auto max-h-[48dvh] rounded-2xl" />
        )}
        {!file && !error && <p role="status">جارٍ تجهيز الصورة…</p>}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button
          disabled={!file || busy}
          onClick={() => {
            if (!file) return;
            setBusy(true);
            setError("");
            void deliverImage(file)
              .then((result) => {
                if (result !== "cancelled") finish(result);
              })
              .catch(() =>
                setError(
                  "تعذّرت المشاركة. جرّب زر تنزيل الصورة أدناه، أو اضغط مطولًا على الصورة لحفظها.",
                ),
              )
              .finally(() => setBusy(false));
          }}
        >
          <Share2 />
          حفظ أو مشاركة الصورة
        </Button>
        <Button
          variant="outline"
          disabled={!file || busy}
          onClick={() => {
            if (file) finish(downloadImage(file));
          }}
        >
          <Download />
          تنزيل الصورة
        </Button>
      </DialogContent>
    </Dialog>
  );
}
