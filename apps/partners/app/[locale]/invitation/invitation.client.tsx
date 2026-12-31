"use client";

import { useTranslations } from "next-intl";
import { AUTH_LINK } from "@/components/auth/auth-parts";
import { GoogleSignIn } from "@/components/auth/google-sign-in.client";
import { LoginForm } from "@/components/auth/login-form.client";
import { Note } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { INVITATION_PAGE, signInHref } from "@/lib/auth/next-path.lib";
import { useHash } from "@/lib/use-hash.client";

export function InvitationForm() {
  const t = useTranslations("auth");
  const token = useHash();
  // Without its token: opened by hand, or back from Google with a login that has a password too.
  if (token === "")
    return (
      <>
        <Note>{t("invitation.noToken")}</Note>
        <p className="text-center text-[13.5px]">
          <Link href={signInHref("/forgot-password", null, true)} className={AUTH_LINK}>
            {t("login.forgot")}
          </Link>
        </p>
      </>
    );
  return (
    <>
      <GoogleSignIn next={INVITATION_PAGE} />
      <LoginForm key={token} invitation={token} />
    </>
  );
}
