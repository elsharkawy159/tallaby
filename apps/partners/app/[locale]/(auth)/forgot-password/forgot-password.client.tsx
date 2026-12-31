"use client";

import { useState } from "react";
import { MailCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { sendResetLink } from "@/actions/auth";
import { AuthLink } from "@/components/auth/auth-link.client";
import { AuthErrorNote } from "@/components/auth/auth-message.client";
import { AuthHeading } from "@/components/auth/auth-parts";
import { ResendLink } from "@/components/auth/resend-link.client";
import { Button, Field, TextInput } from "@/components/ui";
import { currentNext } from "@/lib/auth/current-next.client";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

export function ForgotPassword() {
  const t = useTranslations("auth");
  const { id } = useFields();
  const { pending, result, run } = useServerAction(sendResetLink, { error: "generic" });
  const [email, setEmail] = useState("");
  const submit = onSubmitFields((field) => {
    setEmail(field("email").trim());
    run(field("email"), currentNext());
  });
  const sent = result && !result.error;

  return (
    <>
      {sent ? (
        <>
          <AuthHeading icon={MailCheck} tone="success" title={t("forgot.sentTitle")} subtitle={t.rich("forgot.sent", { email: () => <bdi className="font-semibold text-(--s-text)">{email}</bdi> })} />
          <ResendLink email={email} send={(address) => sendResetLink(address, currentNext())} />
        </>
      ) : (
        <>
          <AuthHeading title={t("forgot.title")} subtitle={t("forgot.subtitle")} />
          <form method="post" onSubmit={submit} className="flex flex-col gap-4">
            <Field label={t("email")} htmlFor={id("email")}>
              <TextInput id={id("email")} name="email" type="email" autoComplete="email" dir="ltr" required className="rtl:text-right" />
            </Field>
            <AuthErrorNote error={result?.error} />
            <Button type="submit" size="wide" disabled={pending} aria-busy={pending}>
              {t("forgot.submit")}
            </Button>
          </form>
        </>
      )}
      <AuthLink page="/login" className="justify-center text-[13.5px]">
        {t("backToLogin")}
      </AuthLink>
    </>
  );
}
