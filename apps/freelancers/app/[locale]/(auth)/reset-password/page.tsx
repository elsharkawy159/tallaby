import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthHeading } from "@/components/auth/auth-parts";
import { FreshPage } from "@/components/fresh-page.client";
import { ResetPasswordForm } from "./reset-password.client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.reset");
  return { title: t("title") };
}

/** Opened by the reset email. The callback signed them in; without a session the proxy sends them to /login, and the save checks again. */
export default async function ResetPasswordPage() {
  const t = await getTranslations("auth.reset");
  return (
    <FreshPage>
      <AuthHeading title={t("title")} subtitle={t("subtitle")} />
      <ResetPasswordForm />
    </FreshPage>
  );
}
