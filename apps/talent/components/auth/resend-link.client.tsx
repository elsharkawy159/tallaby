"use client";

import { useTranslations } from "next-intl";
import type { AuthResult } from "@/actions/auth";
import { Button } from "@/components/ui";
import { useServerAction } from "@/lib/use-server-action.client";
import { AuthDone, AuthErrorNote } from "./auth-message.client";

/** Sends the same email again. */
export function ResendLink({ email, send }: { email: string; send: (email: string) => Promise<AuthResult> }) {
  const t = useTranslations("auth");
  const { pending, result, run } = useServerAction(send, { error: "generic" });
  return (
    <div className="flex flex-col gap-3">
      <Button variant="outline" size="wide" disabled={pending} onClick={() => run(email)}>
        {t("resend")}
      </Button>
      <AuthErrorNote error={result?.error} />
      {result && !result.error && !pending && <AuthDone>{t("resent")}</AuthDone>}
    </div>
  );
}
