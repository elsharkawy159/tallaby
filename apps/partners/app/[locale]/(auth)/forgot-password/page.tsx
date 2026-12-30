import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { FreshPage } from "@/components/fresh-page.client";
import { ForgotPassword } from "./forgot-password.client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.forgot");
  return { title: t("title") };
}

export default function ForgotPasswordPage() {
  return (
    <FreshPage>
      <ForgotPassword />
    </FreshPage>
  );
}
