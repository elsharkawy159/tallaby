"use client";

import { useState } from "react";
import { MailCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { resendConfirmation, signUp } from "@/actions/auth";
import { AuthLink } from "@/components/auth/auth-link.client";
import { AuthErrorNote } from "@/components/auth/auth-message.client";
import { AUTH_LINK, AuthHeading } from "@/components/auth/auth-parts";
import { GoogleSignIn } from "@/components/auth/google-sign-in.client";
import { ResendLink } from "@/components/auth/resend-link.client";
import { Button, Field, TextInput } from "@/components/ui";
import { PasswordInput } from "@/components/ui/password-input.client";
import { Link } from "@/i18n/navigation";
import { currentNext } from "@/lib/auth/current-next.client";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

export function SignUp({ legal }: { legal: React.ReactNode }) {
  const t = useTranslations("auth");
  const { id } = useFields();
  const { pending, result, run } = useServerAction(signUp, { error: "generic" });
  const [email, setEmail] = useState("");
  const submit = onSubmitFields((field) => {
    setEmail(field("email").trim());
    run({ email: field("email"), password: field("password"), next: currentNext() });
  });

  if (result && !result.error) {
    return (
      <>
        <AuthHeading icon={MailCheck} tone="success" title={t("signup.sentTitle")} subtitle={t.rich("signup.sent", { email: () => <bdi className="font-semibold text-(--s-text)">{email}</bdi> })} />
        <ResendLink email={email} send={(address) => resendConfirmation(address, currentNext())} />
        <Link href="/login" className={`${AUTH_LINK} justify-center text-[13.5px]`}>
          {t("backToLogin")}
        </Link>
      </>
    );
  }

  return (
    <>
      <AuthHeading title={t("signup.title")} subtitle={t("signup.subtitle")} />
      <GoogleSignIn />
      <form method="post" onSubmit={submit} className="flex flex-col gap-4">
        <Field label={t("email")} htmlFor={id("email")}>
          <TextInput id={id("email")} name="email" type="email" autoComplete="email" dir="ltr" required className="rtl:text-right" />
        </Field>
        <Field label={t("password")} htmlFor={id("password")} note={t("passwordNote")}>
          <PasswordInput id={id("password")} name="password" autoComplete="new-password" minLength={8} required />
        </Field>
        <AuthErrorNote error={result?.error} />
        <Button type="submit" size="wide" disabled={pending} aria-busy={pending}>
          {t("signup.submit")}
        </Button>
      </form>
      <p className="text-center text-[13.5px] text-(--s-muted)">
        {t("signup.haveAccount")}{" "}
        <AuthLink page="/login">{t("signup.logIn")}</AuthLink>
        <br />
        {t("sellerNote")}
      </p>
      {legal}
    </>
  );
}
