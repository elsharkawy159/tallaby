import type { Metadata } from "next";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { isSwitchOnForRender } from "@workspace/lib/stores/switches/server";
import { AuthLegal } from "@/components/auth/auth-legal";
import { FreshPage } from "@/components/fresh-page.client";
import { Note } from "@/components/ui";
import { SignUp } from "./signup.client";

/** Whether joining is open is known before the page shows, so its note never pushes the form down. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.signup");
  return { title: t("submit") };
}

export default async function SignUpPage() {
  await connection();
  const [t, open] = await Promise.all([getTranslations("auth.signup"), isSwitchOnForRender("partners_open")]);
  return (
    <FreshPage>
      <SignUp note={open ? null : <Note>{t("closed")}</Note>} legal={<AuthLegal />} />
    </FreshPage>
  );
}
