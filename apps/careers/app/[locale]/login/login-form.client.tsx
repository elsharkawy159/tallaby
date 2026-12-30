"use client";

import { AlertCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { TALLABY_DASHBOARD_ORIGIN } from "@workspace/lib/support/contact";
import { logIn } from "@/actions/auth";
import { Button, Field, Note, TextInput } from "@/components/ui";
import { PasswordInput } from "@/components/ui/password-input.client";
import { localePath, resolveLocale } from "@/i18n/routing";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

export function LoginForm() {
  const t = useTranslations("auth");
  const locale = resolveLocale(useLocale());
  const { pending, result, run } = useServerAction(logIn, { error: "generic" });
  const submit = onSubmitFields((field) => run({ email: field("email"), password: field("password"), next: new URLSearchParams(window.location.search).get("next") }));
  return (
    // method="post": a form sent before the page is ready must not put the password in the address.
    <form method="post" onSubmit={submit} className="flex flex-col gap-4">
      <Field label={t("email")} htmlFor="login-email">
        <TextInput id="login-email" name="email" type="email" autoComplete="email" dir="ltr" required className="rtl:text-right" />
      </Field>
      <Field
        label={t("password")}
        htmlFor="login-password"
        hint={
          <a href={`${TALLABY_DASHBOARD_ORIGIN}${localePath("/login", locale)}`} className="font-semibold text-(--s-link) hover:underline">
            {t("forgot")}
          </a>
        }
      >
        <PasswordInput id="login-password" name="password" autoComplete="current-password" required />
      </Field>
      {result?.error && (
        <Note role="alert" tone="danger" icon={AlertCircle}>
          {t(`errors.${result.error}`)}
        </Note>
      )}
      <Button type="submit" size="wide" disabled={pending} aria-busy={pending}>
        {t("submit")}
      </Button>
    </form>
  );
}
