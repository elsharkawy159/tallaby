"use client";

import { useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { choosePassword } from "@/actions/auth";
import { AUTH_LINK } from "@/components/auth/auth-parts";
import { AuthErrorNote } from "@/components/auth/auth-message.client";
import { Button, Field } from "@/components/ui";
import { PasswordInput } from "@/components/ui/password-input.client";
import { Link } from "@/i18n/navigation";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

const onHash = (changed: () => void) => {
  window.addEventListener("hashchange", changed);
  return () => window.removeEventListener("hashchange", changed);
};

export function SetPasswordForm() {
  const t = useTranslations("auth");
  const { id } = useFields();
  // Null on the server, which never gets this part of the address.
  const token = useSyncExternalStore(onHash, () => window.location.hash.slice(1), () => null);
  // The link opened but the password was refused: the next try goes without it, as it works once.
  const [opened, setOpened] = useState(false);
  const { pending, result, run } = useServerAction(choosePassword, { error: "generic", opened: false }, (answer) => {
    if (answer.opened) setOpened(true);
  });
  const useless = !opened && (token === "" || result?.error === "link_used");
  return (
    <>
      {useless ? (
        <AuthErrorNote error="link_used" />
      ) : (
        <form method="post" onSubmit={onSubmitFields((field) => run(field("password"), opened ? null : token))} className="flex flex-col gap-4">
          <Field label={t("password")} htmlFor={id("password")} note={t("passwordNote")}>
            <PasswordInput id={id("password")} name="password" autoComplete="new-password" minLength={8} required />
          </Field>
          <AuthErrorNote error={result?.error} />
          <Button type="submit" size="wide" disabled={pending || token === null} aria-busy={pending}>
            {t("reset.submit")}
          </Button>
        </form>
      )}
      <p className="flex flex-wrap justify-center gap-x-5 text-[13.5px]">
        <Link href="/login" className={AUTH_LINK}>
          {t("login.submit")}
        </Link>
        <Link href="/forgot-password" className={AUTH_LINK}>
          {t("login.forgot")}
        </Link>
      </p>
    </>
  );
}
