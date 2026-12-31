"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { choosePassword } from "@/actions/auth";
import { AUTH_LINK } from "@/components/auth/auth-parts";
import { AuthErrorNote } from "@/components/auth/auth-message.client";
import { Button, Field } from "@/components/ui";
import { PasswordInput } from "@/components/ui/password-input.client";
import { Link } from "@/i18n/navigation";
import { INVITATION_PAGE, signInHref } from "@/lib/auth/next-path.lib";
import { useFields } from "@/lib/use-fields.client";
import { useHash } from "@/lib/use-hash.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

/** A newer link opened in the same tab starts over: what happened to the old one says nothing about it. */
export function SetPasswordForm() {
  const link = useHash();
  return <PasswordForm key={link} link={link} />;
}

function PasswordForm({ link }: { link: string | null }) {
  const t = useTranslations("auth");
  const { id } = useFields();
  // The link opened but the password was refused: the next try doesn't open it again, as it works once.
  const [opened, setOpened] = useState(false);
  const { pending, result, run } = useServerAction(choosePassword, { error: "generic", opened: false }, (answer) => {
    if (answer.opened) setOpened(true);
  });
  // Somebody who has a password by now signs in with the invitation's own token, the part after the dot.
  const invitation = link?.split(".")[1];
  // Nothing more to send: the link doesn't open, or the invitation ended while they chose a password.
  const over = result?.error === "invitation_used" ? "invitation_used" : !opened && (link === "" || result?.error === "link_used") ? "link_used" : null;
  return (
    <>
      {over ? (
        <AuthErrorNote error={over} />
      ) : (
        <form method="post" onSubmit={onSubmitFields((field) => run(field("password"), link ?? "", opened))} className="flex flex-col gap-4">
          <Field label={t("password")} htmlFor={id("password")} note={t("passwordNote")}>
            <PasswordInput id={id("password")} name="password" autoComplete="new-password" minLength={8} required />
          </Field>
          <AuthErrorNote error={result?.error} />
          <Button type="submit" size="wide" disabled={pending || link === null} aria-busy={pending}>
            {t("reset.submit")}
          </Button>
        </form>
      )}
      <p className="flex flex-wrap justify-center gap-x-5 text-[13.5px]">
        <Link href={invitation ? `${INVITATION_PAGE}#${invitation}` : "/login"} className={AUTH_LINK}>
          {t("login.submit")}
        </Link>
        <Link href={signInHref("/forgot-password", INVITATION_PAGE)} className={AUTH_LINK}>
          {t("login.forgot")}
        </Link>
      </p>
    </>
  );
}
