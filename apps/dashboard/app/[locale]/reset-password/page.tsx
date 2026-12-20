import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/supabase/server";
import { ResetPasswordForm } from "./reset-password.client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.newPassword");
  return { title: t("title"), robots: { index: false } };
}

/**
 * Opened by the password reset email (through /api/auth/callback, which signs the user in with the
 * link's code). Without that session the link was used, expired or opened in another browser.
 */
export default async function ResetPasswordPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect({ href: "/login?reset=expired", locale: await getLocale() });
  return <ResetPasswordForm />;
}
