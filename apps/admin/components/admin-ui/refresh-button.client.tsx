"use client";

import { useCallback, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import { Button } from "@workspace/ui/components/button";

/** Loads the page's data again on click, and every `everyMinutes` when it is set. */
export function RefreshButton({ everyMinutes }: { everyMinutes?: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const refresh = useCallback(() => startTransition(() => router.refresh()), [router]);

  useEffect(() => {
    if (!everyMinutes) return;
    // A refresh re-runs every query on the page, so a hidden tab skips it.
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, everyMinutes * 60_000);
    return () => clearInterval(interval);
  }, [everyMinutes, refresh]);

  return (
    <Button variant="outline" size="sm" onClick={refresh} disabled={pending}>
      <RefreshCw className={cn("size-4", pending && "animate-spin")} aria-hidden />
      Refresh
    </Button>
  );
}
