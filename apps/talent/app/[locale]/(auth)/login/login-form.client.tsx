"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { logIn, resendConfirmation } from "@/actions/auth";
import { AuthErrorNote } from "@/components/auth/auth-message.client";
import { AUTH_LINK } from "@/components/auth/auth-parts";
import { ResendLink } from "@/components/auth/resend-link.client";
import { Button, Field, TextInput } from "@/components/ui";
import { PasswordInput } from "@/components/ui/password-input.client";
import { Link } from "@/i18n/navigation";
import { currentNext } from "@/lib/auth/current-next.client";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

export function LoginForm() {
  const t = useTranslations("auth");
  const { id } = useFields();
  const { pending, result, run } = useServerAction(logIn, { error: "generic" });
  const [tried, setTried] = useState("");
  const submit = onSubmitFields((field) => {
    setTried(field("email"));
    run({ email: field("email"), password: field("password"), next: currentNext() });
  });

  return (
    <>
      {/* method="post": a form sent before the page is ready must not put the password in the address. */}
      <form method="post" onSubmit={submit} className="flex flex-col gap-4">
        <Field label={t("email")} htmlFor={id("email")}>
          <TextInput id={id("email")} name="email" type="email" autoComplete="email" dir="ltr" required className="rtl:text-right" />
        </Field>
        <Field
          label={t("password")}
          htmlFor={id("password")}
          hint={
            <Link href="/forgot-password" className={`${AUTH_LINK} -my-3`}>
              {t("login.forgot")}
            </Link>
          }
        >
          <PasswordInput id={id("password")} name="password" autoComplete="current-password" required />
        </Field>
        <AuthErrorNote error={result?.error} />
        <Button type="submit" size="wide" disabled={pending} aria-busy={pending}>
          {t("login.submit")}
        </Button>
      </form>
      {result?.error === "not_confirmed" && <ResendLink key={tried} email={tried} send={(email) => resendConfirmation(email, currentNext())} />}
    </>
  );
}
