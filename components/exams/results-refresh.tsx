"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

/**
 * Keeps the server-rendered results fresh: re-runs the page's server component every `seconds`
 * while the tab is visible (and once when it becomes visible again), plus a manual button.
 * Simple and reliable: no websockets, no RLS-realtime setup, and the data path is the same one the page already trusts.
 */
export function ResultsRefresh({ isAr, seconds = 20 }: { isAr: boolean; seconds?: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [last, setLast] = useState<Date | null>(null);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      start(() => {
        router.refresh();
        setLast(new Date());
      });
    };
    const id = setInterval(refresh, seconds * 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router, seconds]);

  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground" aria-live="polite">
      <span>
        {isAr ? `تحديث تلقائي كل ${seconds} ثانية` : `Auto-refreshes every ${seconds}s`}
        {last ? ` · ${isAr ? "آخر تحديث" : "last"} ${last.toLocaleTimeString(isAr ? "ar-EG" : "en-GB")}` : ""}
      </span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() =>
          start(() => {
            router.refresh();
            setLast(new Date());
          })
        }
      >
        {pending ? (isAr ? "جارٍ التحديث…" : "Refreshing…") : isAr ? "تحديث الآن" : "Refresh now"}
      </Button>
    </div>
  );
}
