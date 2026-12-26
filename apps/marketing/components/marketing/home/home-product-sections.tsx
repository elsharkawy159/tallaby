import * as React from "react";
import {
  Bell,
  Check,
  CircleCheck,
  CreditCard,
  GripVertical,
  Image as ImageIcon,
  LayoutGrid,
  Mail,
  Move,
  Package,
  QrCode,
  Ruler,
  Search,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tag,
  Wallet,
  WandSparkles,
  Zap,
} from "lucide-react";
import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { siGoogleanalytics, siGooglesearchconsole, siGooglesheets, siGoogletagmanager, siMeta, siShopify, siSnapchat, siTiktok, siWhatsapp } from "simple-icons";
import { APPS, localize, type AppId } from "@workspace/apps";
import { cn } from "@workspace/ui/lib/utils";
import { Link } from "@/i18n/navigation";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { ForwardArrow } from "@/components/marketing/site/direction-icons";
import { Container, Kicker, Ltr, Num, Section, SectionHeading } from "@/components/marketing/site/layout-primitives";
import { Reveal } from "@/components/marketing/site/reveal.client";
import { SignupTrigger } from "@/components/marketing/signup/signup-trigger.client";
import { storeBuilderEnabled } from "@/lib/store-build/intake-request.server";
import { appsUrl } from "@/lib/apps-site/apps-urls.lib";
import { getTallabyPayFacts } from "@/lib/marketing/tallaby-pay.server";
import { ChatGptMark, ClaudeMark } from "./ai-brand-marks";
import { HOME_BENTO_GRID, HOME_SLIDE, HomeCard, HomeHeading, loop, MockChip, MockRow } from "./home-card";
import { HomeDeposit } from "./home-deposit.client";
import { HOME_SHOT_THEMES, HomeThemeShot } from "./home-theme-shot";
import { McpChatDemo } from "./mcp-chat-demo";

/** "Soon": a feature that isn't live yet. Never drop it from a card that isn't built. */
async function SoonBadge() {
  const t = await getTranslations("home.common");
  return <Kicker className="bg-tint-amber text-xs text-ink-900">{t("soon")}</Kicker>;
}

async function NewBadge() {
  const t = await getTranslations("home.common");
  return <Kicker className="text-xs">{t("new")}</Kicker>;
}

function PayMark({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <span className={cn("grid h-6 w-10 place-items-center rounded-md border border-line bg-surface px-1", className)}>
      <Image src={src} alt={alt} width={36} height={20} unoptimized className="max-h-4 w-auto object-contain" />
    </span>
  );
}

/* ------------------------------------------------------------------ Tallaby Pay */

/**
 * Tallaby Pay (ROADMAP.md F-100, live since 2026-11-20). Shown only while the
 * `tallaby_pay_live` switch is on, with the fee read from the settings
 * checkout uses. Methods and payouts follow packages/apps/src/manifests/tallaby-pay.ts
 * and packages/lib/src/tallaby-pay/payouts.lib.ts. "Customer pays the fee"
 * waits for migration 0178, so it isn't claimed here.
 */
export async function HomeTallabyPay() {
  const facts = await getTallabyPayFacts("minute");
  if (!facts?.live) return null;
  const t = await getTranslations("home.pay");
  const points = ["methods", "release", "egp"] as const;
  const methods = [
    { key: "card", icon: CreditCard, marks: [{ src: "/icons/payments/visa.svg", alt: "Visa" }, { src: "/icons/payments/mastercard.svg", alt: "Mastercard" }] },
    { key: "wallet", icon: Smartphone, marks: [{ src: "/icons/payments/vodafone-cash.png", alt: "Vodafone Cash" }] },
    { key: "meeza", icon: CreditCard, marks: [{ src: "/icons/payments/meeza.svg", alt: "Meeza" }] },
    { key: "cash", icon: Wallet, marks: [{ src: "/marketing/home/logos/fawry.svg", alt: "Fawry" }, { src: "/marketing/home/logos/aman.svg", alt: "Aman" }] },
  ] as const;

  return (
    <Section id="tallaby-pay" aria-labelledby="tallaby-pay-title">
      <Container>
        <div className="cta-glow relative grid items-center gap-8 overflow-hidden rounded-band bg-teal-900 px-5 py-10 text-ink-on-dark min-[641px]:px-10 min-[1081px]:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] min-[1081px]:gap-14 min-[1081px]:px-14 min-[1081px]:py-14">
          <Reveal className="relative flex flex-col items-start gap-4">
            <span className="inline-flex items-center gap-2">
              <Image src="/logo-mark.png" alt="" width={36} height={36} className="size-9 rounded-xl bg-surface p-1" />
              <Kicker className="border-white/15 bg-white/10 text-amber-300">{t("kicker")}</Kicker>
            </span>
            <h2 id="tallaby-pay-title" className="text-[clamp(28px,4vw,44px)] leading-[1.3] font-bold text-balance text-white en:leading-[1.15] en:tracking-[-0.01em] [&_em]:text-amber-300 [&_em]:not-italic">
              {t.rich("title", { em: (chunks) => <em>{chunks}</em> })}
            </h2>
            <p className="max-w-[560px] text-[17px] text-pretty text-white/75">{t("lead")}</p>
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {points.map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-[15px] text-white/90">
                  <CircleCheck className="mt-1 size-[18px] flex-none text-amber-300" aria-hidden />
                  <span>{t(`points.${point}`)}</span>
                </li>
              ))}
            </ul>
            <SignupTrigger className="mt-2">{t("cta")}</SignupTrigger>
          </Reveal>

          {/* A checkout's payment step and the seller's earnings, coded; sample figures. */}
          <div aria-hidden className="relative mx-auto flex w-full max-w-[420px] flex-col gap-3">
            <div className="flex flex-col gap-2 rounded-card bg-surface p-4 text-ink-700 shadow-stage">
              <span className="flex items-center justify-between text-[13px] font-bold text-ink-900">
                {t("mock.checkout")}
                <span className="inline-flex items-center gap-1 text-[11px] text-[#16a34a]">
                  <ShieldCheck className="size-3.5" />
                  Tallaby Pay
                </span>
              </span>
              {methods.map((method, index) => (
                <span key={method.key} className={cn("flex items-center gap-2.5 rounded-xl border px-3 py-2", index === 0 ? "border-amber-500 bg-amber-50" : "border-line")}>
                  <span className={cn("grid size-4 place-items-center rounded-full border-2", index === 0 ? "border-amber-600" : "border-line-strong")}>
                    {index === 0 ? <span className="size-1.5 rounded-full bg-amber-600" /> : null}
                  </span>
                  <method.icon className="size-4 text-ink-brand" />
                  <span className="text-[12.5px] font-semibold">{t(`mock.${method.key}`)}</span>
                  <span className="ms-auto flex gap-1">
                    {method.marks.map((mark) => (
                      <PayMark key={mark.alt} src={mark.src} alt="" />
                    ))}
                  </span>
                </span>
              ))}
              <span className="mk-shimmer mt-1 flex items-center justify-center gap-2 rounded-xl bg-amber-500 py-2.5 text-[13px] font-bold text-amber-ink">
                {t("mock.pay")} <Num>1,340</Num> {t("mock.currency")}
              </span>
            </div>
            <div style={loop(0.8, 6)} className="mk-toast flex items-center gap-3 rounded-card-sm bg-surface/95 p-3 text-ink-700 shadow-raise min-[641px]:ms-10">
              <span className="grid size-9 place-items-center rounded-full bg-[#dcfce7] text-[#16a34a]">
                <CircleCheck className="size-5" />
              </span>
              <span className="flex flex-col">
                <span className="text-[12.5px] font-bold text-ink-900">{t("mock.delivered")}</span>
                <span className="text-[11.5px] text-ink-500">{t("mock.available")}</span>
              </span>
            </div>
          </div>
        </div>
      </Container>
    </Section>
  );
}

/* ------------------------------------------------------------------ Builder */

/**
 * Design with AI and Drag & Drop. The AI Store Builder is on unless
 * STORE_BUILDER_AI_ENABLED=0 (owner, 2026-11-09; builder-access.server.ts in
 * the dashboard reads the same variable); off, its row shows "Soon".
 * The editor is packages/store-editor; the live site changes only on Publish.
 */
export async function HomeBuilder() {
  const [t, locale] = await Promise.all([getTranslations("home.builder"), getLocale()]);
  const soon = storeBuilderEnabled() ? null : await SoonBadge();
  const sections = ["header", "hero", "products", "reviews", "footer"] as const;

  return (
    <Section id="design" aria-labelledby="design-title">
      <Container className="grid items-center gap-11 min-[1081px]:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)] min-[1081px]:gap-16">
        <Reveal className="flex min-w-0 flex-col items-start">
          <HomeHeading id="design-title" kicker={t("kicker")} title={t.rich("title", { em: (chunks) => <em>{chunks}</em> })} description={t("lead")} className="mb-6" />
          <ul className="m-0 flex w-full list-none flex-col gap-2.5 p-0">
            {[
              { key: "ai", icon: WandSparkles, badge: soon },
              { key: "dnd", icon: Move, badge: null },
              { key: "publish", icon: CircleCheck, badge: null },
            ].map((row) => (
              <li key={row.key} className="flex gap-3.5 rounded-card-sm border border-line bg-surface p-4">
                <span className="grid size-11 flex-none place-items-center rounded-[13px] bg-tint text-ink-brand">
                  <row.icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2 font-bold text-ink-900">
                    {t(`rows.${row.key}.title`)}
                    {row.badge}
                  </span>
                  <span className="text-[15px] text-pretty text-ink-500">{t(`rows.${row.key}.body`)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Reveal>

        {/* The editor: the section list, a real theme as the page with its hero picked, and the AI prompt. */}
        <div aria-hidden className="min-w-0 overflow-hidden rounded-[26px] border border-line bg-surface text-ink-900 shadow-stage">
          <div className="flex items-center gap-3 border-b border-line px-5 py-3.5 text-[15px] font-bold">
            {t("mock.editor")}
            <span className="ms-auto text-[13px] font-medium text-ink-500">{t("mock.draft")}</span>
            <span className="rounded-full bg-amber-600 px-5 py-1 text-sm text-teal-900">{t("mock.publish")}</span>
          </div>
          <div className="flex">
            <div className="hidden w-[148px] flex-none flex-col gap-2 bg-stage px-3.5 py-[18px] min-[901px]:flex">
              <span className="text-[13px] text-ink-500">{t("mock.sections")}</span>
              {sections.map((section) => (
                <MockRow key={section} className={cn("gap-2 border-[1.5px] px-3 py-2", section === "hero" && "border-amber-600")}>
                  <GripVertical className="size-3.5 flex-none" />
                  <span className="truncate">{t(`mock.${section}`)}</span>
                </MockRow>
              ))}
            </div>
            <div className="min-w-0 flex-1 p-4">
              <div className="relative">
                <HomeThemeShot theme={HOME_SHOT_THEMES.editor} locale={locale} large className="aspect-[1.32] rounded-[14px]" />
                <span className="absolute inset-x-0 top-0 h-[62%] rounded-[14px] border-[3px] border-dashed border-amber-600" />
                <span className="absolute end-3 top-3 rounded-full bg-amber-600 px-3.5 py-[3px] text-[13px] font-bold text-teal-900">{t("mock.hero")}</span>
              </div>
              <MockRow className="mt-3.5 rounded-full px-[18px] py-3">
                <Sparkles className="size-5 flex-none text-ink-accent" />
                <span className="truncate font-medium">{t("mock.prompt")}</span>
              </MockRow>
            </div>
          </div>
        </div>
      </Container>
    </Section>
  );
}

/* ------------------------------------------------------------------ Your customers */

/**
 * Features the seller's customers feel. Each was checked in code: deposit
 * (cod-deposit.lib.ts: 10/20/30/50%), order confirmation by email and WhatsApp
 * (F-127: free and on for every store; status messages are optional), delivery
 * record per phone (customers.lib.ts), the store app (ecommerce manifest.ts),
 * sign-in and the Tallaby wallet (checkout.data.tsx), and the offers (live
 * apps quantity_offers, cross_sell and automatic_discounts; 2026-12-26).
 */
export async function HomeCustomers() {
  const t = await getTranslations("home.customers");
  const offers = [
    { key: "quantity", icon: Package, value: "-20%" },
    { key: "together", icon: ShoppingBag, value: "-15%" },
    { key: "automatic", icon: Tag, value: "-10%" },
  ] as const;

  return (
    <Section id="customers" aria-labelledby="customers-title">
      <Container>
        <Reveal>
          <HomeHeading id="customers-title" kicker={t("kicker")} title={t("title")} description={t("lead")} centered />
        </Reveal>
        <div className={cn(HOME_SLIDE, "min-[901px]:grid-cols-2 min-[901px]:gap-5 min-[1081px]:grid-cols-3")}>
          <HomeCard
            title={t("deposit.title")}
            body={t("deposit.body")}
            interactive
            stage={<HomeDeposit labels={{ now: t("mock.depositNow"), group: t("mock.depositShare"), of: t("mock.of"), currency: t("mock.currency") }} />}
          />
          <HomeCard
            title={t("confirm.title")}
            body={t("confirm.body")}
            stage={
              <>
                <MockRow className="px-4 py-3.5">
                  <Mail className="size-5 flex-none" />
                  {t("mock.emailSent")}
                  <Check className="ms-auto size-5 flex-none text-ok" />
                </MockRow>
                <MockRow className="px-4 py-3.5">
                  <svg viewBox="0 0 24 24" className="size-5 flex-none">
                    <path d={siWhatsapp.path} fill={`#${siWhatsapp.hex}`} />
                  </svg>
                  {t("mock.whatsapp")}
                  <Check className="ms-auto size-5 flex-none text-ok" />
                </MockRow>
              </>
            }
          />
          <HomeCard
            title={t("record.title")}
            body={t("record.body")}
            stage={
              <MockRow className="flex-col items-stretch gap-0 px-[18px] py-4">
                <span className="flex items-center justify-between">
                  <Ltr className="font-latin">010 •••• 4821</Ltr>
                  <Num className="text-2xl leading-[1.3] font-bold">90%</Num>
                </span>
                <span className="mt-3.5 mb-2.5 grid grid-cols-10 gap-1">
                  {Array.from({ length: 10 }, (_, index) => (
                    <i key={index} className={cn("h-2.5 rounded-[4px]", index < 9 ? "bg-ok" : "bg-[#c62828] dark:bg-[#ff8a80]")} />
                  ))}
                </span>
                <span className="flex justify-between text-[13px]">
                  <span className="text-ok">
                    {t("mock.delivered")} <Num>9</Num>
                  </span>
                  <span className="text-[#c62828] dark:text-[#ff8a80]">
                    {t("mock.refused")} <Num>1</Num>
                  </span>
                </span>
              </MockRow>
            }
          />
          <HomeCard
            title={t("app.title")}
            body={t("app.body")}
            stageClassName="items-center justify-end overflow-hidden pb-0 min-[901px]:pb-0"
            stage={
              <div className="w-[190px] rounded-t-[30px] border-[7px] border-b-0 border-[#071b21] bg-surface px-[18px] pt-5 pb-4">
                <span className="grid grid-cols-3 justify-items-center gap-x-3.5 gap-y-3">
                  {[0, 1, 2, 3, 4, 5].map((tile) =>
                    tile === 4 ? (
                      <span key={tile} style={loop(0)} className="mk-pulse grid size-[38px] place-items-center rounded-[11px] bg-amber-600 text-teal-900">
                        <ShoppingBag className="size-5" />
                      </span>
                    ) : (
                      <span key={tile} className="size-[38px] rounded-[11px] bg-bar" />
                    ),
                  )}
                </span>
                <span className="mt-1 block text-center text-xs font-bold">{t("mock.yourStore")}</span>
              </div>
            }
          />
          <HomeCard
            title={t("account.title")}
            body={t("account.body")}
            stage={
              <>
                <div className="rounded-card-sm bg-teal-700 px-5 py-3 text-white">
                  <span className="flex justify-between text-sm">
                    {t("mock.wallet")}
                    <Wallet className="size-5 text-amber-600" />
                  </span>
                  <strong className="mt-1.5 block text-[26px] leading-[1.4] font-bold">
                    <Num>250</Num> {t("mock.currency")}
                  </strong>
                </div>
                <MockRow>
                  {t("mock.payWallet")}
                  <Check className="ms-auto size-5 flex-none text-ok" />
                </MockRow>
              </>
            }
          />
          <HomeCard
            title={t("offers.title")}
            body={t("offers.body")}
            stage={offers.map((offer) => (
              <MockRow key={offer.key}>
                <offer.icon className="size-5 flex-none text-ink-accent" />
                {t(`mock.offers.${offer.key}`)}
                <span className="ms-auto text-ink-accent">
                  <Ltr className="font-latin">{offer.value}</Ltr>
                </span>
              </MockRow>
            ))}
          />
        </div>
      </Container>
    </Section>
  );
}

/* ------------------------------------------------------------------ Tallaby AI */

/**
 * Tallaby AI. Live: the AI assistants connection (MCP,
 * apps/backend/src/mcp/tools), product autofill (dashboard /api/ai/product-autofill)
 * and the AI Store Builder (flag above). Not built: store evaluation and
 * AI blog writing, so they carry "Soon". Keeps the old #ai anchor.
 */
export async function HomeTallabyAi() {
  const [t, locale] = await Promise.all([getTranslations("home.ai"), getLocale()]);
  const soon = await SoonBadge();
  const newBadge = await NewBadge();
  const builderLive = storeBuilderEnabled();
  const review = [
    { key: "speed", icon: Zap },
    { key: "photos", icon: ImageIcon },
    { key: "seo", icon: Search },
  ] as const;

  return (
    <Section id="ai" aria-labelledby="ai-title">
      <Container>
        <Reveal>
          <HomeHeading id="ai-title" kicker={t("kicker")} title={t.rich("title", { em: (chunks) => <em>{chunks}</em> })} description={t("lead")} centered />
        </Reveal>
        <div className={HOME_BENTO_GRID}>
          <HomeCard big title={t("assistant.title")} badge={newBadge} body={t("assistant.body")} stage={<McpChatDemo />} />
          <HomeCard
            title={t("product.title")}
            body={t("product.body")}
            stage={
              <>
                <MockRow className="items-start py-3.5">
                  <Image src="/marketing/home/home-hero-bag.webp" alt="" width={58} height={58} unoptimized className="size-[58px] flex-none rounded-xl bg-tint-amber object-contain" />
                  <span className="min-w-0 leading-[1.7]">
                    <span className="block">{t("mock.product")}</span>
                    <span className="block text-[13px] font-medium text-ink-500">{t("mock.productText")}</span>
                  </span>
                </MockRow>
                <div dir="ltr" className="flex justify-center gap-2 font-latin">
                  {["AR", "EN", "SEO"].map((tag) => (
                    <MockChip key={tag}>{tag}</MockChip>
                  ))}
                </div>
              </>
            }
          />
          <HomeCard
            title={t("design.title")}
            badge={builderLive ? null : soon}
            body={t("design.body")}
            stage={
              <>
                <MockRow className="rounded-full">
                  <Sparkles className="size-5 flex-none text-ink-accent" />
                  <span className="truncate font-medium">{t("mock.prompt")}</span>
                </MockRow>
                <HomeThemeShot theme={HOME_SHOT_THEMES.ai} locale={locale} className="h-28" />
              </>
            }
          />
          <HomeCard
            soon
            title={t("review.title")}
            badge={soon}
            body={t("review.body")}
            stage={review.map((row) => (
              <MockRow key={row.key} className="text-ink-500">
                <row.icon className="size-5 flex-none" />
                {t(`mock.review.${row.key}`)}
              </MockRow>
            ))}
          />
          <HomeCard
            soon
            title={t("blog.title")}
            badge={soon}
            body={t("blog.body")}
            stage={
              <MockRow className="flex-col items-stretch gap-2.5 p-4 text-ink-500">
                {t("mock.blog")}
                <i className="h-2 rounded-full bg-bar" />
                <i className="h-2 w-[82%] rounded-full bg-bar" />
                <i className="h-2 w-[58%] rounded-full bg-bar" />
              </MockRow>
            }
          />
        </div>
      </Container>
    </Section>
  );
}

/* ------------------------------------------------------------------ Store apps */

/** Brand glyphs for apps whose manifest has no logo file (Simple Icons, as the dashboard's App Center). */
const APP_GLYPHS: Partial<Record<AppId, string>> = {
  meta_pixel: siMeta.path,
  meta_capi: siMeta.path,
  google_analytics: siGoogleanalytics.path,
  google_search_console: siGooglesearchconsole.path,
  google_tag_manager: siGoogletagmanager.path,
  shopify_import: siShopify.path,
  google_sheets: siGooglesheets.path,
  tiktok_pixel: siTiktok.path,
  snapchat_pixel: siSnapchat.path,
};

/** Our own apps: a lucide icon. */
const APP_ICONS: Partial<Record<AppId, React.ComponentType<{ className?: string }>>> = {
  ai_assistants: Sparkles,
  customer_notifications: Bell,
  size_chart: Ruler,
  product_feeds: LayoutGrid,
  qr_codes: QrCode,
};

/** Logo files copied from the dashboard's public/app-logos (the manifests' `icon.image`). */
const APP_LOGOS: Partial<Record<AppId, string>> = {
  tallaby_pay: "/logo-mark.png",
  bosta: "/marketing/home/logos/bosta.png",
  wassalha: "/marketing/home/logos/egypt-post.png",
  paymob: "/marketing/home/logos/paymob.png",
  kashier: "/marketing/home/logos/kashier.png",
  easykash: "/marketing/home/logos/easykash.png",
};

/** Columns of the apps grid on wide screens (min-[1081px]:grid-cols-4). */
const APPS_WIDE_COLUMNS = 4;

/**
 * The store apps grid, from the App Center registry (@workspace/apps): live apps
 * only, Tallaby Pay first and only while its switch is on. On wide screens the
 * first apps take two columns so the last row is full. No prices (owner,
 * 2026-11-05: each app's cost is shown in the dashboard before the seller
 * turns it on).
 */
export async function HomeApps() {
  const [t, locale, pay] = await Promise.all([getTranslations("home.apps"), getLocale(), getTallabyPayFacts("minute")]);
  const lang = locale === "en" ? "en" : "ar";
  // An app shows only with its own home line (home.apps.items.<id>): the manifests' summaries promise more than some apps do today.
  const apps = APPS.filter((app) => app.status === "live" && (app.id !== "tallaby_pay" || pay?.live) && t.has(`items.${app.id}`)).sort(
    (a, b) => Number(b.id === "tallaby_pay") - Number(a.id === "tallaby_pay"),
  );
  const wide = (APPS_WIDE_COLUMNS - (apps.length % APPS_WIDE_COLUMNS)) % APPS_WIDE_COLUMNS;

  return (
    <Section id="apps" aria-labelledby="apps-title">
      <Container>
        <Reveal>
          <SectionHeading id="apps-title" kicker={t("kicker")} title={t("title")} description={t("lead")} centered />
        </Reveal>
        <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 min-[641px]:grid-cols-3 min-[641px]:gap-4 min-[1081px]:grid-cols-4">
          {apps.map((app, index) => {
            const logo = APP_LOGOS[app.id];
            const glyph = APP_GLYPHS[app.id];
            const Icon = APP_ICONS[app.id];
            return (
              <li
                key={app.id}
                className={cn(
                  "flex min-w-0 flex-col items-start gap-2.5 rounded-card-sm border border-line bg-surface p-3 shadow-soft min-[641px]:p-4 min-[1081px]:flex-row min-[1081px]:gap-3",
                  index < wide && "min-[1081px]:col-span-2",
                )}
              >
                <span
                  className={cn("grid size-11 flex-none place-items-center overflow-hidden rounded-[12px]", logo && "border border-line bg-surface")}
                  style={logo ? undefined : { background: app.icon.background, color: app.icon.foreground }}
                >
                  {logo ? (
                    <Image src={logo} alt="" width={44} height={44} className="size-full object-contain p-1" />
                  ) : glyph ? (
                    <svg viewBox="0 0 24 24" aria-hidden className="size-[22px] fill-current">
                      <path d={glyph} />
                    </svg>
                  ) : Icon ? (
                    <Icon className="size-[22px]" />
                  ) : (
                    <span className="font-latin text-lg font-bold">{localize(app.name, "en").charAt(0)}</span>
                  )}
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[14.5px] leading-snug font-bold text-ink-900 min-[1081px]:truncate">{localize(app.name, lang)}</span>
                  <span className="line-clamp-3 text-[12.5px] min-[1081px]:line-clamp-2 text-pretty text-ink-500">{t(`items.${app.id}`)}</span>
                </span>
              </li>
            );
          })}
        </ul>
        <div className="mt-8 flex flex-col items-center gap-3 text-center">
          <p className="text-[13.5px] text-ink-500">{t("cost")}</p>
          <CtaButton asChild tone="outline">
            <a href={appsUrl(locale, "/")}>
              {t("more")}
              <ForwardArrow className="ms-2 size-4" />
            </a>
          </CtaButton>
        </div>
      </Container>
    </Section>
  );
}
