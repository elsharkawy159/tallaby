"use client";

import { useTranslations } from "next-intl";
import { resetPassword } from "@/actions/auth";
import { AuthErrorNote } from "@/components/auth/auth-message.client";
import { Button, Field } from "@/components/ui";
import { PasswordInput } from "@/components/ui/password-input.client";
import { currentNext } from "@/lib/auth/current-next.client";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

export function ResetPasswordForm() {
  const t = useTranslations("auth");
  const { id } = useFields();
  const { pending, result, run } = useServerAction(resetPassword, { error: "generic" });
  return (
    <form method="post" onSubmit={onSubmitFields((field) => run(field("password"), currentNext()))} className="flex flex-col gap-4">
      <Field label={t("newPassword")} htmlFor={id("password")} note={t("passwordNote")}>
        <PasswordInput id={id("password")} name="password" autoComplete="new-password" minLength={8} required />
      </Field>
      <AuthErrorNote error={result?.error} />
      <Button type="submit" size="wide" disabled={pending} aria-busy={pending}>
        {t("reset.submit")}
      </Button>
    </form>
  );
}
