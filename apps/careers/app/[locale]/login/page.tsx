import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { FreshPage } from "@/components/fresh-page.client";
import { Logo } from "@/components/shell/logo";
import { LanguageSwitch, ThemeSwitch } from "@/components/shell/switches.client";
import { Card, Note } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { AddressParams } from "@/lib/site/jobs.lib";
import { LoginForm } from "./login-form.client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth");
  return { title: t("title") };
}

type Props = { searchParams: Promise<AddressParams> };

async function Ended({ searchParams }: Props) {
  if ((await searchParams).notice !== "ended") return null;
  const t = await getTranslations("auth");
  return (
    <Note role="status" tone="amber">
      {t("ended")}
    </Note>
  );
}

/** For the hiring team only. Applicants need no account. */
export default async function LoginPage({ searchParams }: Props) {
  const [t, tCommon] = await Promise.all([getTranslations("auth"), getTranslations("common")]);
  return (
    <main className="flex min-h-dvh flex-col [background:var(--s-wash),var(--background)] px-4 py-5">
      <div className="mx-auto flex w-full max-w-[1100px] items-center justify-between gap-2">
        <Link href="/">
          <Logo alt={tCommon("brand")} />
        </Link>
        <div className="flex items-center">
          <LanguageSwitch />
          <ThemeSwitch />
        </div>
      </div>
      <FreshPage>
        <Card className="m-auto flex w-full max-w-[420px] flex-col gap-5 p-6 max-[600px]:p-4">
          <header>
            <h1 className="text-[22px] font-bold text-(--s-ink)">{t("title")}</h1>
            <p className="mt-1 text-sm leading-[1.8] text-(--s-muted)">{t("subtitle")}</p>
          </header>
          <Suspense fallback={null}>
            <Ended searchParams={searchParams} />
          </Suspense>
          <LoginForm />
          <p className="text-center text-[13px] text-(--s-muted)">
            {t("applicant")}{" "}
            <Link href="/my-applications" className="inline-flex min-h-10 items-center font-semibold text-(--s-link) hover:underline">
              {t("applicantLink")}
            </Link>
          </p>
        </Card>
      </FreshPage>
    </main>
  );
}
