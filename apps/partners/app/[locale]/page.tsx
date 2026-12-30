import type { Metadata } from "next";
import { connection } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import { commissionPiastres, REFERRAL_RATE_PERCENT } from "@workspace/lib/referrals";
import { isSwitchOnForRender } from "@workspace/lib/stores/switches/server";
import { partnersOrigin } from "@workspace/lib/storefront/platform-hosts";
import { AuthLegal } from "@/components/auth/auth-legal";
import { Logo } from "@/components/shell/logo";
import { LanguageSwitch, ThemeSwitch } from "@/components/shell/switches.client";
import { Button, Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { localePath, resolveLocale } from "@/i18n/routing";
import { formatEgp } from "@/lib/i18n/format.lib";
import { programNumbers } from "@/lib/program.lib";

/** Whether joining is open decides the buttons and whether search engines may list it, so it is read first. */
export const instant = false;

async function joiningOpen() {
  await connection();
  return isSwitchOnForRender("partners_open");
}

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale, open] = await Promise.all([getTranslations("landing"), getLocale().then(resolveLocale), joiningOpen()]);
  const at = (language: "ar" | "en") => `${partnersOrigin()}${localePath("/", language)}`;
  const title = t("metaTitle");
  const description = t("lead", programNumbers(locale));
  return {
    title: { absolute: title },
    description,
    robots: { index: open, follow: true },
    alternates: { canonical: at(locale), languages: { ar: at("ar"), en: at("en"), "x-default": at("ar") } },
    openGraph: { type: "website", url: at(locale), title, description, locale: locale === "ar" ? "ar_EG" : "en_US" },
  };
}

/** What a merchant pays in the example, in EGP. The same as on tallaby.com. */
const EXAMPLE = "1000";

/** The short page for people who aren't signed in. The full landing page comes with the launch. */
export default async function HomePage() {
  const [t, tCommon, locale, open] = await Promise.all([getTranslations("landing"), getTranslations("common"), getLocale(), joiningOpen()]);
  const numbers = programNumbers(locale);
  const paid = commissionPiastres(EXAMPLE);
  return (
    <div className="flex min-h-dvh flex-col [background:var(--s-wash),var(--background)]">
      <header className="mx-auto flex h-[72px] w-full max-w-[1080px] items-center gap-2 px-[clamp(18px,4vw,40px)]">
        <Logo alt={tCommon("brand")} />
        <div className="ms-auto flex items-center">
          <LanguageSwitch />
          <ThemeSwitch />
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1080px] flex-1 content-center items-center gap-x-16 gap-y-10 px-[clamp(18px,4vw,40px)] py-10 min-[900px]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div>
          <h1 className="text-[clamp(30px,4.6vw,46px)] leading-[1.35] font-bold text-balance text-(--s-ink)">{t("title", numbers)}</h1>
          <p className="mt-4 max-w-[520px] text-[16px] leading-[1.9] text-pretty text-(--s-muted)">{t("lead", numbers)}</p>
          {!open && <p className="mt-6 max-w-[520px] text-[14.5px] leading-[1.8] font-semibold text-pretty text-(--s-text)">{t("soon")}</p>}
          <div className="mt-7 flex flex-wrap gap-2.5">
            {open && (
              <Button asChild className="h-[52px] px-7 text-[15px]">
                <Link href="/signup">{t("join")}</Link>
              </Button>
            )}
            <Button asChild variant={open ? "outline" : "amber"} className="h-[52px] px-7 text-[15px]">
              <Link href="/login">{t("signIn")}</Link>
            </Button>
          </div>
        </div>

        {/* One payment, drawn to scale: the partner's part of the bar is exactly the rate. */}
        <Card className="p-[clamp(20px,3vw,32px)]">
          <p className="text-[13.5px] text-(--s-muted)">{t("example.paid")}</p>
          <p className="text-[clamp(26px,3.4vw,34px)] leading-[1.4] font-bold text-(--s-ink)">{formatEgp(Number(EXAMPLE) * 100, locale)}</p>
          <div aria-hidden className="mt-5 flex h-16 gap-1.5">
            <span style={{ width: `${REFERRAL_RATE_PERCENT}%` }} className="rounded-2xl bg-accent" />
            <span className="flex-1 rounded-2xl bg-(--s-field-strong)" />
          </div>
          <p className="mt-4 text-[13.5px] text-(--s-muted)">{t("example.yours")}</p>
          <p className="text-[clamp(26px,3.4vw,34px)] leading-[1.4] font-bold text-accent-ink">{formatEgp(paid, locale)}</p>
          <p className="mt-3 border-t border-(--s-line) pt-3 text-[13px] leading-[1.8] text-pretty text-(--s-subtle)">{t("example.note", numbers)}</p>
        </Card>
      </main>

      <footer className="px-4 pb-6">
        <AuthLegal />
      </footer>
    </div>
  );
}
