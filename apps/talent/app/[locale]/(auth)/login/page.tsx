import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AUTH_LINK, AuthHeading } from "@/components/auth/auth-parts";
import { GoogleSignIn } from "@/components/auth/google-sign-in.client";
import { FreshPage } from "@/components/fresh-page.client";
import { Note } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { AuthLegal } from "@/components/auth/auth-legal";
import { LoginForm } from "./login-form.client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.login");
  return { title: t("submit") };
}

type Props = { searchParams: Promise<{ notice?: string | string[] }> };
const NOTICES = ["link", "sign_in", "password_saved"] as const;

/** What the sign-in link or the password page sent them here with. */
async function Notice({ searchParams }: Props) {
  const { notice } = await searchParams;
  const known = NOTICES.find((key) => key === notice);
  if (!known) return null;
  const t = await getTranslations("auth.notices");
  return (
    <Note role="status" tone={known === "password_saved" ? "success" : "amber"}>
      {t(known)}
    </Note>
  );
}

export default async function LoginPage({ searchParams }: Props) {
  const t = await getTranslations("auth");
  return (
    <FreshPage>
      <AuthHeading title={t("login.title")} subtitle={t("login.subtitle")} />
      <Suspense fallback={null}>
        <Notice searchParams={searchParams} />
      </Suspense>
      <GoogleSignIn />
      <LoginForm />
      <p className="text-center text-[13.5px] text-(--s-muted)">
        {t("login.noAccount")}{" "}
        <Link href="/signup" className={AUTH_LINK}>
          {t("login.signUp")}
        </Link>
        <br />
        {t("sellerNote")}
      </p>
      <AuthLegal />
    </FreshPage>
  );
}
