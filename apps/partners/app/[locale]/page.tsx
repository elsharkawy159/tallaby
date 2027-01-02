import type { Metadata } from "next";
import { connection } from "next/server";
import { Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { DEFAULT_PARTNER_TERMS } from "@workspace/lib/partners";
import { isSwitchOnForRender } from "@workspace/lib/stores/switches/server";
import { partnersOrigin } from "@workspace/lib/storefront/platform-hosts";
import { AuthLegal } from "@/components/auth/auth-legal";
import { Calculator } from "@/components/calculator.client";
import { DashboardPreview } from "@/components/landing/dashboard-preview";
import { MerchantYear } from "@/components/landing/merchant-year";
import { LANDING_WIDTH, LandingHeading, LandingSection } from "@/components/landing/section";
import { Logo } from "@/components/shell/logo";
import { LanguageSwitch, ThemeSwitch } from "@/components/shell/switches.client";
import { Button, Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { localePath, resolveLocale } from "@/i18n/routing";
import { calculatorPlans } from "@/lib/calculator.lib";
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

const MENU = ["how", "calculator", "dashboard", "faq"] as const;
const STEPS = ["share", "pays", "withdraw"] as const;
const POINTS = ["link", "merchants", "followUp", "money"] as const;
const PEOPLE = ["agencies", "freelancers", "mediaBuyers", "developers", "creators"] as const;
const QUESTIONS = ["free", "once", "stops", "price", "link", "payout"] as const;

/** The page for people who aren't signed in: what the program pays, how it works, and how to join. */
export default async function HomePage() {
  const [t, tCommon, locale, open] = await Promise.all([getTranslations("landing"), getTranslations("common"), getLocale(), joiningOpen()]);
  const numbers = programNumbers(locale);

  /** Joining is the main action only while it is open. Until then a store's owner can sign in and join. */
  const actions = (
    <>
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
    </>
  );

  return (
    <div className="min-h-dvh bg-background">
      <div data-dark-frame className="bg-[#0d3743] text-(--s-body) [--s-muted:#b3c8ce]">
        <header className={`${LANDING_WIDTH} flex h-[72px] items-center gap-2`}>
          <Logo alt={tCommon("brand")} onDark />
          <nav aria-label={t("menu.label")} className="ms-8 flex gap-6 text-[14px] font-semibold max-[900px]:hidden">
            {MENU.map((id) => (
              <a key={id} href={`#${id}`} className="text-(--s-muted) transition-colors duration-150 hover:text-(--s-ink)">
                {t(`menu.${id}`)}
              </a>
            ))}
          </nav>
          <div className="ms-auto flex items-center">
            <LanguageSwitch />
            <ThemeSwitch />
          </div>
        </header>
        <div className={`${LANDING_WIDTH} grid items-center gap-x-16 gap-y-12 pt-[clamp(28px,5vw,64px)] pb-[clamp(48px,7vw,88px)] min-[900px]:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]`}>
          <div>
            <h1 className="text-[clamp(31px,4.8vw,52px)] leading-[1.35] font-bold text-balance text-(--s-ink)">{t("title", numbers)}</h1>
            <p className="mt-5 max-w-[520px] text-[17px] leading-[1.9] text-pretty text-(--s-muted)">{t("lead", numbers)}</p>
            {actions}
          </div>
          <MerchantYear />
        </div>
      </div>

      <main>
        <LandingSection id="how" title={t("how.title")}>
          <ol className="m-0 grid list-none gap-x-12 gap-y-9 p-0 min-[800px]:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step} className="border-t-2 border-(--s-ink) pt-5">
                <span aria-hidden className="text-[15px] font-bold text-accent-ink">{index + 1}</span>
                <h3 className="mt-1 text-[19px] leading-[1.6] font-bold text-(--s-ink)">{t(`how.${step}.title`)}</h3>
                <p className="mt-1.5 text-[15px] leading-[1.9] text-pretty text-(--s-muted)">{t(`how.${step}.body`, numbers)}</p>
              </li>
            ))}
          </ol>
        </LandingSection>

        <section id="calculator" aria-labelledby="calculator-title" className="scroll-mt-6 bg-(--s-hover) py-[clamp(52px,8vw,88px)]">
          <div className={`${LANDING_WIDTH} grid items-center gap-x-16 gap-y-8 min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]`}>
            <LandingHeading id="calculator-title" title={t("calculator.title")} lead={t("calculator.lead", numbers)} />
            <Card className="flex flex-col gap-4 bg-(--s-surface) p-[clamp(18px,3vw,30px)]">
              <Calculator plans={calculatorPlans()} terms={DEFAULT_PARTNER_TERMS} />
            </Card>
          </div>
        </section>

        <section id="dashboard" aria-labelledby="dashboard-title" className="scroll-mt-6 py-[clamp(52px,8vw,96px)]">
          <div className={`${LANDING_WIDTH} grid items-center gap-x-16 gap-y-10 min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]`}>
            <div>
              <LandingHeading id="dashboard-title" title={t("dashboard.title")} lead={t("dashboard.lead")} />
              <dl className="m-0 mt-7 flex flex-col gap-5">
                {POINTS.map((point) => (
                  <div key={point}>
                    <dt className="text-[16px] font-bold text-(--s-ink)">{t(`dashboard.${point}.title`)}</dt>
                    <dd className="m-0 mt-0.5 text-[15px] leading-[1.8] text-pretty text-(--s-muted)">{t(`dashboard.${point}.body`, numbers)}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <DashboardPreview />
          </div>
        </section>

        <LandingSection id="people" title={t("people.title")} className="pt-0 min-[800px]:pt-0">
          <dl className="m-0 border-t border-(--s-field-strong)">
            {PEOPLE.map((who) => (
              <div key={who} className="grid gap-x-12 gap-y-1 border-b border-(--s-field-strong) py-5 min-[700px]:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] min-[700px]:items-baseline">
                <dt className="text-[18px] font-bold text-(--s-ink)">{t(`people.${who}.title`)}</dt>
                <dd className="m-0 text-[15.5px] leading-[1.8] text-pretty text-(--s-muted)">{t(`people.${who}.body`)}</dd>
              </div>
            ))}
          </dl>
        </LandingSection>

        <section id="faq" aria-labelledby="faq-title" className="scroll-mt-6 pb-[clamp(52px,8vw,96px)]">
          <div className={`${LANDING_WIDTH} grid gap-x-16 gap-y-7 min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]`}>
            <LandingHeading id="faq-title" title={t("faq.title")} />
            <div>
              {QUESTIONS.map((question) => (
                <details key={question} className="group border-b border-(--s-field-strong)">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4.5 text-[16px] leading-[1.7] font-bold text-(--s-ink) [&::-webkit-details-marker]:hidden">
                    {t(`faq.${question}.q`)}
                    <Plus aria-hidden className="size-5 shrink-0 text-(--s-subtle) transition-transform duration-150 group-open:rotate-45" />
                  </summary>
                  <p className="max-w-[640px] pb-5 text-[15px] leading-[1.9] text-pretty text-(--s-muted)">{t(`faq.${question}.a`, numbers)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <div data-dark-frame className="bg-[#0d3743] text-(--s-body) [--s-faint:#a3bac1] [--s-muted:#b3c8ce]">
        <section aria-labelledby="start-title" className={`${LANDING_WIDTH} py-[clamp(52px,8vw,88px)]`}>
          <LandingHeading id="start-title" title={t("start.title")} lead={t("start.lead", numbers)} />
          {actions}
        </section>
        <footer className={LANDING_WIDTH}>
          <div className="border-t border-white/15 py-6">
            <AuthLegal />
          </div>
        </footer>
      </div>
    </div>
  );
}
