"use client";

import { useTranslations } from "next-intl";
import { signOutOthers } from "@/actions/auth";
import { AuthDone, AuthErrorNote } from "@/components/auth/auth-message.client";
import { Button } from "@/components/ui";
import { useServerAction } from "@/lib/use-server-action.client";

export function SignOutOthers() {
  const t = useTranslations("settings.devices");
  const { pending, result, run } = useServerAction(signOutOthers, { error: "generic" });
  return (
    <div className="flex flex-col items-start gap-3">
      <Button variant="outline" disabled={pending} aria-busy={pending} onClick={() => run()}>
        {t("submit")}
      </Button>
      <AuthErrorNote error={result?.error} />
      {result && !result.error && !pending && <AuthDone>{t("done")}</AuthDone>}
    </div>
  );
}
