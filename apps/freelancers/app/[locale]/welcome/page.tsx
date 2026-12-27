import type { Metadata } from "next";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { getClientCountry } from "@workspace/lib/http/client-ip";
import { toPhoneCountry } from "@workspace/lib/sellers/phone";
import { AuthHeading } from "@/components/auth/auth-parts";
import { Logo } from "@/components/shell/logo";
import { SignOutButton } from "@/components/shell/sign-out.client";
import { LanguageSwitch, ThemeSwitch } from "@/components/shell/switches.client";
import { Card } from "@/components/ui";
import { requireNewFreelancer } from "@/lib/auth/session.server";
import { countryOptions } from "@/lib/countries.server";
import { WelcomeForm } from "./welcome-form.client";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("welcome");
  return { title: t("title") };
}

/** The one step between a new account and the workspace. */
export default async function WelcomePage() {
  await requireNewFreelancer();
  const [t, tCommon, locale, requestHeaders] = await Promise.all([getTranslations("welcome"), getTranslations("common"), getLocale(), headers()]);
  return (
    <main className="flex min-h-dvh flex-col [background:var(--s-wash),var(--background)] px-4 py-5">
      <div className="mx-auto flex w-full max-w-[1100px] items-center justify-between gap-2">
        <Logo alt={tCommon("brand")} />
        <div className="flex items-center">
          <LanguageSwitch />
          <ThemeSwitch />
          <SignOutButton className="h-10 rounded-[11px] px-2.5 text-(--s-muted) hover:bg-(--s-hover) hover:text-(--s-ink) max-[600px]:[&_span]:sr-only" />
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-[520px] flex-1 flex-col justify-center gap-5 py-8">
        <AuthHeading title={t("title")} subtitle={t("subtitle")} />
        <Card className="p-(--s-pad-card) max-[600px]:p-4">
          <WelcomeForm countries={countryOptions(locale)} country={toPhoneCountry(getClientCountry(requestHeaders))} />
        </Card>
        <p className="text-center text-xs text-pretty text-(--s-faint)">{t("sellerNote")}</p>
      </div>
    </main>
  );
}
