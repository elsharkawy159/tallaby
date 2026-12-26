"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { Button } from "@workspace/ui/components/button";

/** A block whose data failed to load, with a retry. Log the error on the server; never pass it here. */
export function LoadError({ message = "This could not be loaded.", onRetry }: { message?: string; onRetry?: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-[14px] bg-destructive-soft px-4 py-3 text-sm">
      <TriangleAlert className="size-4 shrink-0 text-destructive-foreground" aria-hidden />
      <p className="min-w-0 flex-1">{message}</p>
      <Button size="sm" variant="neutral" disabled={pending} onClick={() => startTransition(() => (onRetry ? onRetry() : router.refresh()))}>
        Try again
      </Button>
    </div>
  );
}
