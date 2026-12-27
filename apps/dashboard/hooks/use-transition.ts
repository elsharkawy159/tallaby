"use client";

import { useCallback, useTransition as useReactTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { runRequest } from "@/lib/lost-request.lib";

/**
 * React's useTransition, for anything that calls the server. With React's own,
 * a dropped connection replaces the page with the error page, and what the
 * seller typed is gone. Here it is a message and the form stays. `undo` puts
 * back what the screen already changed before the answer.
 */
export function useTransition() {
  const t = useTranslations("common.lostRequest");
  const [isPending, start] = useReactTransition();
  const startTransition = useCallback(
    (run: () => void | Promise<void>, undo?: () => void) =>
      start(() =>
        runRequest(run, (reason) => {
          undo?.();
          toast.error(t(reason));
        }),
      ),
    [start, t],
  );
  return [isPending, startTransition] as const;
}
