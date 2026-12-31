import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthHeading } from "@/components/auth/auth-parts";
import { FreshPage } from "@/components/fresh-page.client";
import { SingleFrame } from "@/components/shell/single-frame";
import { SetPasswordForm } from "./set-password.client";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("auth.setPassword"))("title") };
}

/** Opened by an invitation, signed in or not. The one-time token is after the # of the address, so only the browser has it until the password is sent. */
export default async function SetPasswordPage() {
  const t = await getTranslations("auth.setPassword");
  return (
    <SingleFrame signedOut>
      <FreshPage>
        <AuthHeading title={t("title")} subtitle={t("subtitle")} />
        <SetPasswordForm />
      </FreshPage>
    </SingleFrame>
  );
}
