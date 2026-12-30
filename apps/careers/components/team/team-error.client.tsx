"use client";

import { AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Note } from "@/components/ui";
import type { TeamActionError, TeamResult } from "@/lib/team-action.server";

/** Why the server said no, next to what was tried. */
export function TeamError({ result }: { result: TeamResult | null }) {
  const t = useTranslations("team.errors");
  return result && !result.ok ? (
    <Note role="alert" tone="danger" icon={AlertCircle}>
      {t(result.error)}
    </Note>
  ) : null;
}

/** The same as a toast, for a change made with one tap. True when it worked. */
export function useTeamToast() {
  const t = useTranslations("team.errors");
  return (result: { ok: true } | { ok: false; error: TeamActionError }, done?: string): boolean => {
    if (!result.ok) toast.error(t(result.error));
    else if (done) toast.success(done);
    return result.ok;
  };
}
