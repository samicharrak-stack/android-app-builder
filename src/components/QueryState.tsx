import { RefreshCw, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export function QueryState({ error, retry }: { error?: boolean; retry: () => void }) {
  return error ? (
    <div className="flex flex-col items-center gap-3 py-12 text-center" role="alert">
      <AlertCircle className="size-7 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">تعذّر فتح المحتوى المحلي. حاول مرة أخرى.</p>
      <Button variant="outline" onClick={retry}>
        <RefreshCw />
        إعادة المحاولة
      </Button>
    </div>
  ) : (
    <div className="space-y-3 py-6" aria-label="جارٍ التحميل" role="status">
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-20 animate-pulse rounded-2xl bg-muted" />
      ))}
    </div>
  );
}
