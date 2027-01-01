"use client";

import { RotateCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { changeLink, readAgain } from "@/actions/setup";
import { SetupErrorNote } from "@/components/setup/setup-error.client";
import { Button } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { useServerAction } from "@/lib/use-server-action.client";

export function SiteActions({ siteId, canRead, canChange }: { siteId: string; canRead: boolean; canChange: boolean }) {
  const t = useTranslations("setup.found");
  const router = useRouter();
  const read = useServerAction(readAgain, { ok: false, error: "generic" }, ({ ok }) => ok && router.refresh());
  const change = useServerAction(changeLink, { ok: false, error: "generic" });
  const pending = read.pending || change.pending;
  const error = [read.result, change.result].find((result) => result && !result.ok);
  return (
    <>
      {canRead && (
        <Button variant="outline" disabled={pending} onClick={() => read.run(siteId)}>
          <RotateCw aria-hidden />
          {t("again")}
        </Button>
      )}
      {canChange && (
        <Button variant="mini" disabled={pending} onClick={() => change.run(siteId)}>
          {t("change")}
        </Button>
      )}
      {error && !error.ok && <SetupErrorNote error={error.error} />}
    </>
  );
}
