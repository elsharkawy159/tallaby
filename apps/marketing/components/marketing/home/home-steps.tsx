import * as React from "react";
import { Banknote, Bike, type LucideIcon } from "lucide-react";
import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { Container, Num, Section } from "@/components/marketing/site/layout-primitives";
import { Reveal } from "@/components/marketing/site/reveal.client";
import { SignupTrigger, SlugClaimForm } from "@/components/marketing/signup/signup-trigger.client";
import { Link } from "@/i18n/navigation";
import { getTallabyPayFacts } from "@/lib/marketing/tallaby-pay.server";
import { HOME_SLIDE, HomeHeading, HomeStage, loop, MockRow } from "./home-card";
import { HOME_SHOT_THEMES, HomeThemeShot } from "./home-theme-shot";

/** Google's "G" mark, for the sign-in button look (it opens the real signup, which offers Google). */
function GoogleMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={cn("size-[18px]", className)}>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** A shipping or payment tile: a real brand file, our own mark, or an icon for our own features. */
function LogoTile({ src, icon: Icon, label }: { src?: string; icon?: LucideIcon; label: string }) {
  return (
    <span className="flex min-w-0 flex-col items-center gap-1 rounded-xl border border-line bg-surface px-1 pt-[11px] pb-[7px] text-center text-xs font-semibold">
      {src ? (
        <Image src={src} alt="" width={32} height={32} className="size-8 rounded-lg object-contain" />
      ) : Icon ? (
        <span className="grid size-8 place-items-center rounded-lg bg-tint text-ink-brand">
          <Icon className="size-[18px]" />
        </span>
      ) : null}
      <span className="line-clamp-2 w-full leading-tight text-balance">{label}</span>
    </span>
  );
}

function StepCard({ index, title, body, interactive, children }: { index: number; title: string; body: string; interactive?: boolean; children: React.ReactNode }) {
  return (
    <li className="flex min-w-0 flex-col">
      <Num className="mb-5 grid size-[52px] flex-none place-items-center self-center rounded-full bg-amber-600 text-xl font-extrabold text-teal-900">{index}</Num>
      <div className="flex flex-1 flex-col rounded-card-lg border border-line bg-surface p-5 shadow-soft dark:shadow-none">
        <HomeStage aria-hidden={interactive ? undefined : true} className="min-h-[268px]">
          {children}
        </HomeStage>
        <h3 className="mt-[18px] text-lg leading-normal font-bold text-ink-900">{title}</h3>
        <p className="mt-1 text-[15px] text-pretty text-ink-500">{body}</p>
      </div>
    </li>
  );
}

/**
 * "Create your store in 3 minutes" (2026-11-25, redesigned 2026-12-26): three numbered cards on a
 * dashed line, each with a small mock-up, then the call to action. Step 1 is the real signup (the
 * Google button look and the link field both open the signup dialog). Tallaby Pay's tile shows only
 * while its switch is on.
 */
export async function HomeSteps() {
  const [t, locale, pay] = await Promise.all([getTranslations("home.steps"), getLocale(), getTallabyPayFacts("minute")]);
  const guides = [
    { key: "create", href: "/solutions/create-online-store" },
    { key: "free", href: "/solutions/free-online-store" },
    { key: "egypt", href: "/solutions/online-store-egypt" },
  ] as const;

  return (
    <Section id="how" aria-labelledby="how-title">
      <Container>
        <Reveal>
          <HomeHeading id="how-title" kicker={t("kicker")} title={t.rich("title", { em: (chunks) => <em>{chunks}</em> })} description={t("lead")} centered />
        </Reveal>
        <div className="relative">
          <div aria-hidden className="absolute inset-x-[16%] top-[26px] hidden border-t-2 border-dashed border-amber-600 min-[901px]:block" />
          <ol className={cn(HOME_SLIDE, "relative m-0 list-none gap-5 min-[901px]:grid-cols-3 min-[901px]:p-0")}>
            <StepCard index={1} title={t("one.title")} body={t("one.body")} interactive>
              <SignupTrigger tone="outline" className="w-full gap-2.5 border-line bg-surface text-sm">
                <GoogleMark />
                {t("one.google")}
              </SignupTrigger>
              <span className="text-center text-[13px] text-ink-500">{t("one.or")}</span>
              {/* Stacked at every width: the whole link fits, and the button stays under it. */}
              <SlugClaimForm flat className="border-2 border-amber-600 sm:flex-col sm:items-stretch sm:gap-1.5 sm:rounded-[18px] sm:[&_button]:w-full sm:[&_label]:h-11 sm:[&_label]:flex-none" submitLabel={t("one.claim")} />
            </StepCard>

            <StepCard index={2} title={t("two.title")} body={t("two.body")}>
              <div className="grid grid-cols-3 gap-2.5">
                {HOME_SHOT_THEMES.steps.map((theme, index) => (
                  <HomeThemeShot key={theme} theme={theme} locale={locale} className={cn("h-[118px]", index === 0 && "border-[3px] border-amber-600")} />
                ))}
              </div>
              <MockRow>
                <Image src="/marketing/home/home-hero-bag.webp" alt="" width={52} height={52} unoptimized className="size-[52px] flex-none object-contain" />
                <span className="min-w-0 leading-relaxed">
                  <span className="block">{t("two.product")}</span>
                  <span className="text-[13px] text-ink-brand">{t("two.ai")}</span>
                </span>
              </MockRow>
            </StepCard>

            <StepCard index={3} title={t("three.title")} body={t("three.body")}>
              <div className="grid grid-cols-3 gap-2.5">
                <LogoTile src="/marketing/home/logos/bosta.png" label="Bosta" />
                <LogoTile src="/marketing/home/logos/egypt-post.png" label={t("three.wassalha")} />
                {pay?.live ? <LogoTile src="/logo-mark.png" label={t("three.tallabyPay")} /> : <LogoTile icon={Banknote} label={t("three.cod")} />}
                <LogoTile src="/marketing/home/logos/paymob.png" label="Paymob" />
                <LogoTile src="/marketing/home/logos/kashier.png" label="Kashier" />
                <LogoTile icon={Bike} label={t("three.riders")} />
              </div>
              <div className="flex items-center gap-2.5 rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white">
                <span style={loop(0)} className="mk-pulse size-2 flex-none rounded-full bg-[#5fd38a]" />
                {t("three.toast")}
                <span className="ms-auto">
                  <Num>1,340</Num> {t("three.currency")}
                </span>
              </div>
            </StepCard>
          </ol>
        </div>
        <div className="mt-9 text-center">
          <SignupTrigger className="h-14 px-[38px] text-[17px]">{t("cta")}</SignupTrigger>
          <p className="mt-3 text-sm text-ink-500">{t("ctaNote")}</p>
        </div>
        <p className="mt-[22px] flex flex-wrap items-center justify-center gap-x-[22px] gap-y-1.5 text-center text-sm text-ink-500">
          <span>{t("guides.label")}</span>
          {guides.map((guide) => (
            <Link key={guide.key} href={guide.href} className="font-semibold text-ink-brand underline-offset-4 hover:underline">
              {t(`guides.${guide.key}`)}
            </Link>
          ))}
        </p>
      </Container>
    </Section>
  );
}
