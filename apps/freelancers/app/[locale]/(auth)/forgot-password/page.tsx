import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ForgotPassword } from "./forgot-password.client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.forgot");
  return { title: t("title") };
}

export default function ForgotPasswordPage() {
  return <ForgotPassword />;
}
