"use client";

import { useTranslations } from "next-intl";
import { pay, type PayResult } from "@/actions/plan";
import { SetupErrorNote } from "@/components/setup/setup-error.client";
import { Button } from "@/components/ui";
import { useServerAction } from "@/lib/use-server-action.client";

export function PayButton({ item, primary, children }: { item: string; primary?: boolean; children: React.ReactNode }) {
  const t = useTranslations("plan");
  const { pending, result, run } = useServerAction<[string], PayResult>(pay, { ok: false, error: "generic" }, (answer) => answer.ok && window.location.assign(answer.url));
  const opening = pending || result?.ok === true;
  return (
    <>
      <Button variant={primary ? "amber" : "outline"} disabled={opening} aria-busy={opening} onClick={() => run(item)}>
        {opening ? t("opening") : children}
      </Button>
      {result && !result.ok && <SetupErrorNote error={result.error} />}
    </>
  );
}
