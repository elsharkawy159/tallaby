"use client";

import { useTransition } from "react";
import { useTeamToast } from "@/components/team/team-error.client";
import { useRouter } from "@/i18n/navigation";
import type { TeamResult } from "@/lib/team-action.server";

/** Runs one change, says how it went and shows the page as it is now. */
export function useChange() {
  const router = useRouter();
  const answer = useTeamToast();
  const [pending, start] = useTransition();
  const run = (work: () => Promise<TeamResult>, done: string, after?: () => void) =>
    start(async () => {
      const result = await work().catch(() => ({ ok: false, error: "generic" }) as const);
      if (!answer(result, done)) return;
      after?.();
      router.refresh();
    });
  return { pending, run };
}
