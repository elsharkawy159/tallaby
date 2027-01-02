import * as React from "react";
import { Banknote, Bike, Check, Sparkles } from "lucide-react";
import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { Container, Num, Section, SectionHeading } from "@/components/marketing/site/layout-primitives";
import { Reveal } from "@/components/marketing/site/reveal.client";
import { SignupTrigger, SlugClaimForm } from "@/components/marketing/signup/signup-trigger.client";
import { Link } from "@/i18n/navigation";
import { getTallabyPayFacts } from "@/lib/marketing/tallaby-pay.server";
import { loop } from "./home-bento";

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

/** A service a store connects to: its logo, or an icon for our own options, with its name. */
function ServiceChip({ src, icon: Icon, label }: { src?: string; icon?: React.ComponentType<{ className?: string }>; label: string }) {
  return (
    <li className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface ps-1.5 pe-3.5 text-[13px] font-semibold whitespace-nowrap text-ink-700">
      {src ? (
        <Image src={src} alt="" width={28} height={28} className="size-7 rounded-full object-contain" />
      ) : Icon ? (
        <span className="grid size-7 place-items-center rounded-full bg-tint text-ink-brand">
          <Icon className="size-4" />
        </span>
      ) : null}
      {label}
    </li>
  );
}

/** One step: what it looks like in a stage of one height for all three, then its number on the line that joins them, and its words. */
function Step({ index, last, title, body, children }: { index: number; last?: boolean; title: string; body: string; children: React.ReactNode }) {
  return (
    <Reveal as="li" className="flex min-w-0 flex-col">
      <div data-loops className="relative flex flex-col justify-center overflow-hidden rounded-card-lg border border-line bg-tint p-5 min-[1081px]:h-[330px]">
        {children}
      </div>
      <div className="relative mt-6 flex items-center" aria-hidden>
        <Num className="grid size-10 flex-none place-items-center rounded-full bg-amber-500 text-[17px] font-bold text-amber-ink">{index}</Num>
        {last ? null : <span className="ms-3 -me-3 hidden h-0.5 flex-1 rounded-full bg-line-strong min-[1081px]:block" />}
      </div>
      <h3 className="mt-4 text-[20px] leading-snug font-bold text-ink-900">{title}</h3>
      <p className="mt-1.5 max-w-[420px] text-[15px] text-pretty text-ink-500">{body}</p>
    </Reveal>
  );
}

/** The themes in step 2, middle one picked: real screenshots from public/template-previews. */
const STEP_THEMES = ["noura", "yasmin", "jouri"] as const;

/**
 * "Create your store in 3 minutes" (2026-11-25; redrawn 2027-01-02): three steps
 * joined by a line. Step 1 is the real signup (the Google button look and the
 * link field both open the signup dialog). Payments list Tallaby Pay first,
 * while its switch is on.
 */
export async function HomeSteps() {
  const [t, locale, pay] = await Promise.all([getTranslations("home.steps"), getLocale(), getTallabyPayFacts("minute")]);
  const payLive = Boolean(pay?.live);
  const shotLocale = locale === "ar" ? "ar" : "en";

  return (
    <Section id="how" aria-labelledby="how-title">
      <Container>
        <Reveal>
          <SectionHeading id="how-title" kicker={t("kicker")} title={t.rich("title", { em: (chunks) => <em>{chunks}</em> })} description={t("lead")} centered />
        </Reveal>
        <ol className="m-0 grid list-none gap-12 p-0 min-[1081px]:grid-cols-3 min-[1081px]:gap-6">
          <Step index={1} title={t("one.title")} body={t("one.body")}>
            <div className="rounded-card border border-line bg-surface p-4 shadow-raise min-[641px]:p-5">
              <SignupTrigger tone="outline" className="w-full gap-2.5 bg-surface">
                <GoogleMark />
                {t("one.google")}
              </SignupTrigger>
              <span className="my-3.5 flex items-center gap-3 text-[13px] text-ink-500">
                <span className="h-px flex-1 bg-line" />
                {t("one.or")}
                <span className="h-px flex-1 bg-line" />
              </span>
              <SlugClaimForm flat className="border border-line-strong sm:flex-col sm:items-stretch sm:gap-1.5 sm:rounded-[18px] [&_button]:w-full [&_button]:rounded-xl [&_label]:h-11 [&_label]:flex-none" submitLabel={t("one.claim")} />
            </div>
          </Step>

          <Step index={2} title={t("two.title")} body={t("two.body")}>
            <div aria-hidden className="relative mx-auto h-[290px] w-full max-w-[400px]">
              <div className="grid grid-cols-3 items-start gap-3">
                {STEP_THEMES.map((theme, index) => (
                  <span key={theme} className={cn("relative block", index !== 1 && "mt-6")}>
                    <span className={cn("block overflow-hidden rounded-xl border-2 bg-surface", index === 1 ? "h-[206px] border-amber-500 shadow-raise" : "h-[170px] border-line")}>
                      <Image src={`/template-previews/${theme}.${shotLocale}.mobile.webp`} alt="" width={600} height={1300} unoptimized loading="lazy" className="block h-auto w-full" />
                    </span>
                    {index === 1 ? (
                      <span className="absolute -top-2.5 -end-2.5 grid size-7 place-items-center rounded-full bg-amber-500 text-amber-ink">
                        <Check className="size-4" strokeWidth={3} />
                      </span>
                    ) : null}
                  </span>
                ))}
              </div>
              <div className="absolute inset-x-0 bottom-0 flex items-center gap-3.5 rounded-card-sm border border-line bg-surface p-3 shadow-raise">
                <Image src="/marketing/home/step-bouquet.webp" alt="" width={64} height={64} unoptimized loading="lazy" className="size-16 flex-none rounded-xl object-cover" />
                <span className="flex min-w-0 flex-1 flex-col gap-2">
                  <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                    <span className="truncate text-[14px] font-bold text-ink-900">{t("two.product")}</span>
                    <span className="inline-flex items-center gap-1 text-[12px] font-bold text-ink-accent">
                      <Sparkles className="size-3.5" />
                      {t("two.ai")}
                    </span>
                  </span>
                  <span style={loop(0)} className="mk-shimmer h-2 w-full rounded-full bg-tint-strong" />
                  <span style={loop(0.3)} className="mk-shimmer h-2 w-3/4 rounded-full bg-tint-strong" />
                </span>
              </div>
            </div>
          </Step>

          <Step index={3} last title={t("three.title")} body={t(payLive ? "three.body" : "three.bodyNoPay")}>
            <div className="flex flex-col gap-4">
              <div>
                <p className="mb-2 text-[13px] font-bold text-ink-700">{t("three.shipping")}</p>
                <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                  <ServiceChip src="/marketing/home/logos/bosta.png" label="Bosta" />
                  <ServiceChip src="/marketing/home/logos/egypt-post.png" label={t("three.wassalha")} />
                  <ServiceChip icon={Bike} label={t("three.riders")} />
                </ul>
              </div>
              <div>
                <p className="mb-2 text-[13px] font-bold text-ink-700">{t("three.payments")}</p>
                <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                  {payLive ? <ServiceChip src="/logo-mark.png" label={t("three.tallabyPay")} /> : null}
                  <ServiceChip src="/marketing/home/logos/paymob.png" label="Paymob" />
                  <ServiceChip src="/marketing/home/logos/kashier.png" label="Kashier" />
                  <ServiceChip icon={Banknote} label={t("three.cod")} />
                </ul>
              </div>
              <div aria-hidden style={loop(0.6, 6)} className="mk-toast flex items-center gap-2.5 rounded-card-sm bg-teal-900 px-4 py-3 text-[14px] text-white shadow-raise">
                <span className="grid size-6 place-items-center rounded-full bg-amber-500 text-amber-ink">
                  <Check className="size-4" strokeWidth={3} />
                </span>
                <span className="font-bold">{t("three.toast")}</span>
                <span className="ms-auto">
                  <Num>1,340</Num> {t("three.currency")}
                </span>
              </div>
            </div>
          </Step>
        </ol>
        <p className="mt-12 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-center text-[14px] text-ink-500">
          <span>{t("guides.label")}</span>
          <Link href="/solutions/create-online-store" className="font-bold text-ink-brand underline-offset-4 hover:underline">
            {t("guides.create")}
          </Link>
          <Link href="/solutions/free-online-store" className="font-bold text-ink-brand underline-offset-4 hover:underline">
            {t("guides.free")}
          </Link>
          <Link href="/solutions/online-store-egypt" className="font-bold text-ink-brand underline-offset-4 hover:underline">
            {t("guides.egypt")}
          </Link>
        </p>
      </Container>
    </Section>
  );
}

