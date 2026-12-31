import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthHeading } from "@/components/auth/auth-parts";
import { FreshPage } from "@/components/fresh-page.client";
import { SingleFrame } from "@/components/shell/single-frame";
import { InvitationForm } from "./invitation.client";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("auth.invitation"))("title") };
}

/**
 * Opened by the invitation of an employee who has an account already (F-202d), signed in or
 * not: they always sign in here, as a session from before doesn't show whose it is. It never says
 * what the invitation is for, as anybody can open this address.
 */
export default async function InvitationPage() {
  const t = await getTranslations("auth.invitation");
  return (
    <SingleFrame signedOut>
      <FreshPage>
        <AuthHeading title={t("title")} subtitle={t("subtitle")} />
        <InvitationForm />
      </FreshPage>
    </SingleFrame>
  );
}
