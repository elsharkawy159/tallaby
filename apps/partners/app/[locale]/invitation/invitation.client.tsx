"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { openInvitation } from "@/actions/auth";
import { AuthErrorNote } from "@/components/auth/auth-message.client";
import { AUTH_LINK } from "@/components/auth/auth-parts";
import { GoogleSignIn } from "@/components/auth/google-sign-in.client";
import { LoginForm } from "@/components/auth/login-form.client";
import { Note } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { INVITATION_PAGE, signInHref } from "@/lib/auth/next-path.lib";
import { useHash } from "@/lib/use-hash.client";
import { useServerAction } from "@/lib/use-server-action.client";

/** Google leaves this page, so the token waits in this tab, and nowhere a server sees it. */
const KEPT = "partners-invitation";

function keep(token: string | null) {
  try {
    if (token) sessionStorage.setItem(KEPT, token);
  } catch {
    // The browser keeps nothing: after Google the page asks them to open the email again.
  }
}

function takeKept(): string {
  try {
    const token = sessionStorage.getItem(KEPT) ?? "";
    sessionStorage.removeItem(KEPT);
    return token;
  } catch {
    return "";
  }
}

export function InvitationForm() {
  const t = useTranslations("auth");
  const hash = useHash();
  // The token that waited, for signing in here after all.
  const [kept, setKept] = useState("");
  const { pending, result, run } = useServerAction(openInvitation, { error: "generic" }, (_, token) => setKept(token));
  useEffect(() => {
    const back = takeKept();
    if (back && window.location.hash.length < 2) run(back);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page opens
  }, []);
  const token = hash === "" ? kept : hash;

  if (pending) return <Note role="status">{t("invitation.opening")}</Note>;
  // Without its token: opened by hand.
  if (token === "")
    return (
      <>
        <Note>{t("invitation.noToken")}</Note>
        <p className="text-center text-[13.5px]">
          <Link href={signInHref("/forgot-password", INVITATION_PAGE)} className={AUTH_LINK}>
            {t("login.forgot")}
          </Link>
        </p>
      </>
    );
  return (
    <>
      <AuthErrorNote error={result?.error} />
      <GoogleSignIn next={INVITATION_PAGE} onLeave={() => keep(token)} />
      <LoginForm key={token} invitation={token} />
    </>
  );
}
