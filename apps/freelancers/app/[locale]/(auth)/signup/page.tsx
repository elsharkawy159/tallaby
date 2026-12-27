import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthLegal } from "@/components/auth/auth-legal";
import { SignUp } from "./signup.client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.signup");
  return { title: t("submit") };
}

export default function SignUpPage() {
  return <SignUp legal={<AuthLegal />} />;
}
