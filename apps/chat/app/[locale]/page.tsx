import type { Metadata } from "next";
import { Banknote, ChartColumn, Clock, FileText, Gauge, Languages, MessageCircleQuestion, MessagesSquare, Palette, Plus, RefreshCw, ShieldCheck, ShoppingBag, Smile, Tag, Truck, type LucideIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { CHAT_PACKS, CHAT_PLAN_IDS, CHAT_PLANS, CHAT_TRIAL } from "@workspace/chat-agent";
import { chatOrigin } from "@workspace/lib/storefront/platform-hosts";
import { AuthLegal } from "@/components/auth/auth-legal";
import { ChatPreview } from "@/components/landing/chat-preview";
import { JsonLd } from "@/components/landing/json-ld";
import { StartLinkForm } from "@/components/landing/link-form";
import { PlanCard } from "@/components/plan-card";
import { Logo } from "@/components/shell/logo";
import { LanguageSwitch } from "@/components/shell/switches.client";
import { Button, Card, IconTile } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { localePath, resolveLocale } from "@/i18n/routing";
import { sessionUserId } from "@/lib/auth/session.server";
import { priceText } from "@/lib/price-text.lib";

const STEPS = ["s1", "s2", "s3", "s4"] as const;
const FAQ = ["q1", "q2", "q3", "q4", "q5", "q6", "q7"] as const;
const SHOPPERS: [key: string, icon: LucideIcon][] = [["products", ShoppingBag], ["policies", Truck], ["language", Languages], ["handoff", MessagesSquare], ["prices", Tag], ["safe", ShieldCheck]];
const CONTROL: [key: string, icon: LucideIcon][] = [["knowledge", MessageCircleQuestion], ["documents", FileText], ["products", ShoppingBag], ["look", Palette], ["limits", Gauge], ["chats", ChartColumn], ["fresh", RefreshCw], ["tone", Smile]];

const number = new Intl.NumberFormat("en");
const pageUrl = (locale: "ar" | "en") => `${chatOrigin()}${localePath("/", locale)}`;


export async function generateMetadata(): Promise<Metadata> {
  const [t, tCommon, locale] = await Promise.all([getTranslations("landing"), getTranslations("common"), getLocale().then(resolveLocale)]);
  const title = t("metaTitle");
  const description = t("metaDescription");
  const image = { url: `${chatOrigin()}/og.${locale}.png`, width: 1200, height: 630, alt: t("ogAlt") };
  return {
    title: { absolute: title },
    description,
    robots: { index: true, follow: true },
    alternates: { canonical: pageUrl(locale), languages: { ar: pageUrl("ar"), en: pageUrl("en"), "x-default": pageUrl("ar") } },
    openGraph: { type: "website", url: pageUrl(locale), siteName: tCommon("brand"), title, description, locale: locale === "ar" ? "ar_EG" : "en_US", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

function Heading({ id, title, lead }: { id: string; title: string; lead?: string }) {
  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-2 text-center">
      <h2 id={id} className="text-[clamp(22px,3vw,30px)] leading-[1.45] font-bold text-balance text-(--s-ink)">
        {title}
      </h2>
      {lead && <p className="text-[15px] leading-[1.8] text-pretty text-(--s-muted)">{lead}</p>}
    </div>
  );
}

function Feature({ icon, title, body }: { icon: LucideIcon; title: string; body: string }) {
  return (
    <Card className="flex h-full flex-col items-start gap-3 p-(--s-pad-card)">
      <IconTile icon={icon} />
      <h3 className="text-[15px] leading-[1.6] font-bold text-(--s-ink)">{title}</h3>
      <p className="text-[13.5px] leading-[1.8] text-pretty text-(--s-muted)">{body}</p>
    </Card>
  );
}

export default async function HomePage({ searchParams }: PageProps<"/[locale]">) {
  const [t, tCommon, locale, { site }] = await Promise.all([getTranslations("landing"), getTranslations("common"), getLocale().then(resolveLocale), searchParams]);
  const typed = typeof site === "string" ? site.slice(0, 300) : undefined;
  // Only for the header's button. When Supabase can't say, the page still shows.
  const signedIn = Boolean(await sessionUserId().catch(() => null));
  const money = (piastres: number) => priceText(piastres / 100, "EGP", locale);
  const values = { days: CHAT_TRIAL.days, replies: CHAT_TRIAL.replies, unverified: CHAT_TRIAL.unverifiedReplies };
  const faq = FAQ.map((key) => ({ key, question: t(`faq.${key}.q`), answer: t(`faq.${key}.a`, values) }));
  const section = "flex scroll-mt-6 flex-col gap-8";

  return (
    <div className="flex min-h-dvh flex-col [background:var(--s-wash),var(--background)]">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "SoftwareApplication",
              name: tCommon("brand"),
              description: t("metaDescription"),
              url: pageUrl(locale),
              inLanguage: locale,
              applicationCategory: "BusinessApplication",
              operatingSystem: "Web",
              publisher: { "@type": "Organization", name: "Tallaby", url: "https://tallaby.com" },
              offers: CHAT_PLAN_IDS.map((id) => ({ "@type": "Offer", name: t(`plans.${id}`), price: CHAT_PLANS[id].pricePiastres / 100, priceCurrency: "EGP" })),
            },
            { "@type": "FAQPage", inLanguage: locale, mainEntity: faq.map(({ question, answer }) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })) },
          ],
        }}
      />

      <header className="mx-auto flex h-[72px] w-full max-w-[1120px] items-center gap-2 px-[clamp(18px,4vw,40px)]">
        <Logo alt={tCommon("brand")} />
        <div className="ms-auto flex items-center gap-1">
          <LanguageSwitch />
          <Button asChild variant="mini" size="sm">
            <Link href={signedIn ? "/start" : "/login"}>{t(signedIn ? "dashboard" : "signIn")}</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-[clamp(64px,10vw,112px)] px-[clamp(18px,4vw,40px)] pt-[clamp(24px,5vw,64px)] pb-20">
        <section className="grid items-center gap-12 min-[900px]:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div className="flex max-w-[560px] flex-col gap-5 max-[899px]:mx-auto max-[899px]:items-center max-[899px]:text-center">
            <h1 className="text-[clamp(30px,4.6vw,48px)] leading-[1.35] font-bold text-balance text-(--s-ink)">{t("title")}</h1>
            <p className="text-[16px] leading-[1.9] text-pretty text-(--s-muted)">{t("lead")}</p>
            <div className="mt-2 w-full max-w-[460px]">
              <StartLinkForm id="site" typed={typed} />
            </div>
          </div>
          <ChatPreview />
        </section>

        <section aria-labelledby="steps" className={section}>
          <Heading id="steps" title={t("steps.title")} lead={t("steps.lead")} />
          <ol className="grid gap-4 min-[620px]:grid-cols-2 min-[980px]:grid-cols-4">
            {STEPS.map((key, index) => (
              <li key={key}>
                <Card className="flex h-full flex-col gap-3 p-(--s-pad-card)">
                  <span aria-hidden className="grid size-9 place-items-center rounded-full bg-(--s-solid) text-sm font-bold text-(--s-solid-fg)">
                    {index + 1}
                  </span>
                  <h3 className="text-[15px] leading-[1.6] font-bold text-(--s-ink)">{t(`steps.${key}.title`)}</h3>
                  <p className="text-[13.5px] leading-[1.8] text-pretty text-(--s-muted)">{t(`steps.${key}.body`)}</p>
                </Card>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="shoppers" className={section}>
          <Heading id="shoppers" title={t("shoppers.title")} lead={t("shoppers.lead")} />
          <ul className="grid gap-4 min-[620px]:grid-cols-2 min-[980px]:grid-cols-3">
            {SHOPPERS.map(([key, icon]) => (
              <li key={key}>
                <Feature icon={icon} title={t(`shoppers.${key}.title`)} body={t(`shoppers.${key}.body`)} />
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="control" className={section}>
          <Heading id="control" title={t("control.title")} lead={t("control.lead")} />
          <ul className="grid gap-4 min-[620px]:grid-cols-2 min-[980px]:grid-cols-4">
            {CONTROL.map(([key, icon]) => (
              <li key={key}>
                <Feature icon={icon} title={t(`control.${key}.title`)} body={t(`control.${key}.body`)} />
              </li>
            ))}
          </ul>
          <div className="mx-auto flex max-w-[640px] flex-col gap-1.5 text-center">
            <h3 className="text-[15px] font-bold text-(--s-ink)">{t("platforms.title")}</h3>
            <p className="text-[13.5px] leading-[1.8] text-pretty text-(--s-muted)">{t("platforms.body")}</p>
          </div>
        </section>

        <section aria-labelledby="plans" className={section}>
          <Heading id="plans" title={t("plansTitle")} lead={t("plansLead", values)} />
          <ul className="grid gap-4 min-[760px]:grid-cols-3">
            {CHAT_PLAN_IDS.map((id) => (
              <li key={id}>
                <PlanCard id={id} full />
              </li>
            ))}
          </ul>
          <div className="flex flex-col items-center gap-2 text-center text-[13.5px] leading-[1.8] text-(--s-muted)">
            <p className="flex items-start gap-2">
              <Plus aria-hidden className="mt-1 size-4 shrink-0" />
              {t("packs", { small: number.format(CHAT_PACKS.replies_1000.replies), smallPrice: money(CHAT_PACKS.replies_1000.pricePiastres), large: number.format(CHAT_PACKS.replies_5000.replies), largePrice: money(CHAT_PACKS.replies_5000.pricePiastres) })}
            </p>
            <p className="flex items-start gap-2">
              <Banknote aria-hidden className="mt-1 size-4 shrink-0" />
              {t("payment")}
            </p>
          </div>
        </section>

        <section aria-labelledby="faq" className={section}>
          <Heading id="faq" title={t("faq.title")} />
          <div className="mx-auto flex w-full max-w-[720px] flex-col gap-3">
            {faq.map(({ key, question, answer }) => (
              <Card key={key}>
                <details className="group">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-(--s-pad-card) py-3 [&::-webkit-details-marker]:hidden">
                    <h3 className="text-[14.5px] leading-[1.7] font-bold text-(--s-ink)">{question}</h3>
                    <Plus aria-hidden className="size-4 shrink-0 text-(--s-subtle) transition-transform group-open:rotate-45" />
                  </summary>
                  <p className="px-(--s-pad-card) pb-4 text-[13.5px] leading-[1.9] text-pretty text-(--s-muted)">{answer}</p>
                </details>
              </Card>
            ))}
          </div>
        </section>

        <section aria-labelledby="final" data-dark-frame className="flex flex-col items-center gap-5 rounded-[32px] bg-(--tallaby-teal-900) px-5 py-[clamp(40px,7vw,72px)] text-center max-[600px]:rounded-3xl">
          <Clock aria-hidden className="size-8 text-accent" />
          <h2 id="final" className="text-[clamp(22px,3vw,30px)] leading-[1.45] font-bold text-balance text-white">
            {t("final.title")}
          </h2>
          <p className="max-w-[480px] text-[15px] leading-[1.8] text-(--s-muted)">{t("final.body")}</p>
          <div className="w-full max-w-[460px]">
            <StartLinkForm id="site-again" typed={typed} />
          </div>
        </section>
      </main>

      <footer className="flex flex-col items-center gap-2 px-4 pb-6">
        <a href={`https://tallaby.com${localePath("/", locale)}`} className="text-[13px] font-semibold text-(--s-link) hover:underline">
          tallaby.com
        </a>
        <AuthLegal />
      </footer>
    </div>
  );
}
