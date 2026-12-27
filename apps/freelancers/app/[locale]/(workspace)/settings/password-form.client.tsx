"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { updatePassword } from "@/actions/auth";
import { AuthDone, AuthErrorNote } from "@/components/auth/auth-message.client";
import { Button, Field } from "@/components/ui";
import { PasswordInput } from "@/components/ui/password-input.client";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

export function PasswordForm() {
  const t = useTranslations("settings.password");
  const tAuth = useTranslations("auth");
  const { id } = useFields();
  const form = useRef<HTMLFormElement>(null);
  const { pending, result, run } = useServerAction(async (password: string) => {
    const answer = await updatePassword(password);
    if (!answer.error) form.current?.reset();
    return answer;
  }, { error: "generic" });
  return (
    <form ref={form} method="post" onSubmit={onSubmitFields((field) => run(field("password")))} className="flex max-w-[420px] flex-col gap-3">
      <Field label={tAuth("newPassword")} htmlFor={id("password")} note={tAuth("passwordNote")}>
        <PasswordInput id={id("password")} name="password" autoComplete="new-password" minLength={8} required />
      </Field>
      <AuthErrorNote error={result?.error} />
      {result && !result.error && !pending && <AuthDone>{t(result.othersSignedOut ? "saved" : "savedHereOnly")}</AuthDone>}
      <Button type="submit" variant="solid" disabled={pending} aria-busy={pending} className="self-start">
        {t("submit")}
      </Button>
    </form>
  );
}
