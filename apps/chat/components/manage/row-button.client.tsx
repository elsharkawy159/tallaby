"use client";

import { SetupErrorNote, type SetupError } from "@/components/setup/setup-error.client";
import { Button } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { useServerAction } from "@/lib/use-server-action.client";

type Result = { ok: true } | { ok: false; error: SetupError };

/** One small action on a row, then the page again. `ask`: a question first, for what can't be undone. */
export function RowButton({ action, ask, children }: { action: () => Promise<Result>; ask?: string; children: React.ReactNode }) {
  const router = useRouter();
  const { pending, result, run } = useServerAction<[], Result>(action, { ok: false, error: "generic" }, ({ ok }) => ok && router.refresh());
  return (
    <>
      <Button variant="mini" size="sm" disabled={pending} aria-busy={pending} onClick={() => (!ask || window.confirm(ask)) && run()}>
        {children}
      </Button>
      {result && !result.ok && <SetupErrorNote error={result.error} />}
    </>
  );
}
