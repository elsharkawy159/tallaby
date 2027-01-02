import * as React from "react";
import {
  ArrowUp,
  Bell,
  CircleCheck,
  CreditCard,
  GripVertical,
  LayoutGrid,
  Mail,
  MessageCircle,
  Monitor,
  MousePointerClick,
  QrCode,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  UserRound,
  Wallet,
  WandSparkles,
} from "lucide-react";
import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { siGoogleanalytics, siGooglesearchconsole, siGooglesheets, siGoogletagmanager, siMeta, siShopify, siSnapchat, siTiktok } from "simple-icons";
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
import { BentoBox, MockChip, loop } from "./home-bento";
import { McpChatDemo } from "./mcp-chat-demo";

async function NewBadge() {
  const t = await getTranslations("home.common");
  return <span className="rounded-full bg-tint px-2 py-0.5 text-[11px] font-bold text-ink-brand">{t("new")}</span>;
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
          <div aria-hidden data-loops className="relative mx-auto flex w-full max-w-[420px] flex-col gap-3">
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

/** The theme in the editor drawing: its own screenshots (public/template-previews), and where its hero sits on the 1200x1700 one. */
const EDITOR_THEME = { key: "yasmin", hero: { top: "4.9%", height: "30%" }, colors: ["#4f1b2e", "#c8b2a9", "#f0dfdb", "#fbf7f0"] } as const;
const EDITOR_SECTIONS = ["header", "hero", "categories", "products"] as const;

/** The editor with a real theme open: the section list (one being dragged), the picked hero, the AI prompt and the phone view. */
async function EditorMock() {
  const [t, locale] = await Promise.all([getTranslations("home.builder.mock"), getLocale()]);
  const shot = `/template-previews/${EDITOR_THEME.key}.${locale === "ar" ? "ar" : "en"}`;

  return (
    <div aria-hidden data-loops className="relative pb-10 min-[641px]:pe-8">
      <div className="overflow-hidden rounded-card-lg border border-line-strong bg-surface shadow-stage">
        <div className="flex h-14 items-center gap-3 border-b border-line px-4">
          <span className="text-[14px] font-bold text-ink-900">{t("editor")}</span>
          <span className="ms-auto hidden items-center gap-1 rounded-full bg-tint p-1 text-ink-brand min-[641px]:flex">
            <span className="grid h-7 w-9 place-items-center rounded-full bg-surface shadow-soft">
              <Monitor className="size-4" />
            </span>
            <span className="grid h-7 w-9 place-items-center">
              <Smartphone className="size-4" />
            </span>
          </span>
          <span className="rounded-full bg-amber-500 px-4 py-1.5 text-[13px] font-bold text-amber-ink max-[640px]:ms-auto">{t("publish")}</span>
        </div>
        <div className="grid min-[641px]:grid-cols-[168px_minmax(0,1fr)]">
          <div className="hidden flex-col gap-2 border-e border-line p-3 min-[641px]:flex">
            <span className="px-1 pb-1 text-[12px] font-bold text-ink-500">{t("sections")}</span>
            {EDITOR_SECTIONS.map((section) => (
              <span
                key={section}
                style={section === "products" ? loop(0, 3.5) : undefined}
                className={cn(
                  "flex h-10 items-center gap-1.5 rounded-xl px-2 text-[13px] font-semibold",
                  section === "hero" ? "bg-tint text-ink-brand" : "text-ink-700",
                  section === "products" && "mk-bob relative z-10 -me-6 border border-line bg-surface shadow-raise",
                )}
              >
                <GripVertical className="size-4 flex-none text-ink-400" />
                <span className="truncate">{t(section)}</span>
              </span>
            ))}
            <span className="mt-auto flex gap-1.5 px-1 pt-3">
              {EDITOR_THEME.colors.map((color) => (
                <span key={color} style={{ backgroundColor: color }} className="size-7 rounded-full border border-line-strong" />
              ))}
            </span>
          </div>
          <div className="relative h-[330px] overflow-hidden min-[641px]:h-[440px]">
            <div className="relative aspect-[1200/1700] w-full">
              <Image src={`${shot}.lg.webp`} alt="" width={1200} height={1700} unoptimized loading="lazy" className="size-full" />
              <span style={EDITOR_THEME.hero} className="absolute inset-x-1 border-2 border-amber-500">
                <span className="absolute -top-0.5 -start-0.5 rounded-ee-lg bg-amber-500 px-2.5 py-0.5 text-[12px] font-bold text-amber-ink">{t("hero")}</span>
              </span>
            </div>
          </div>
        </div>
      </div>
      <div className="absolute bottom-3 flex items-center gap-2.5 rounded-full border border-line-strong bg-surface py-2 ps-4 pe-2 shadow-raise max-[640px]:py-3 max-[640px]:pe-4 start-3 end-[124px] min-[641px]:start-[188px] min-[641px]:end-[192px]">
        <Sparkles className="size-[18px] flex-none text-amber-600" />
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink-700 min-[641px]:text-[14px]">{t("prompt")}</span>
        <span className="grid size-8 flex-none place-items-center rounded-full bg-teal-900 text-white max-[640px]:hidden">
          <ArrowUp className="size-4" />
        </span>
      </div>
      <div className="absolute end-1 bottom-0 w-[108px] overflow-hidden rounded-[22px] border-[5px] border-teal-900 bg-teal-900 shadow-stage min-[641px]:end-0 min-[641px]:w-[168px] min-[641px]:rounded-[30px] min-[641px]:border-[7px]">
        <Image src={`${shot}.mobile.webp`} alt="" width={600} height={1300} unoptimized loading="lazy" className="block h-auto w-full rounded-[17px] min-[641px]:rounded-[23px]" />
      </div>
    </div>
  );
}

/**
 * Design with AI and Drag & Drop. The AI Store Builder is on unless
 * STORE_BUILDER_AI_ENABLED=0 (owner, 2026-11-09; builder-access.server.ts in
 * the dashboard reads the same variable); off, its row isn't shown.
 * The editor is packages/store-editor; the live site changes only on Publish.
 */
export async function HomeBuilder() {
  const t = await getTranslations("home.builder");
  const rows = [
    ...(storeBuilderEnabled() ? [{ key: "ai", icon: WandSparkles }] : []),
    { key: "dnd", icon: MousePointerClick },
    { key: "publish", icon: CircleCheck },
  ];

  return (
    <Section id="design" aria-labelledby="design-title">
      <Container className="grid items-center gap-10 min-[1081px]:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] min-[1081px]:gap-14">
        <Reveal className="flex flex-col items-start">
          <SectionHeading id="design-title" kicker={t("kicker")} title={t.rich("title", { em: (chunks) => <em>{chunks}</em> })} description={t("lead")} className="mb-7" />
          <ul className="m-0 flex w-full list-none flex-col divide-y divide-line border-y border-line p-0">
            {rows.map((row) => (
              <li key={row.key} className="flex items-start gap-4 py-5">
                <span className="grid size-11 flex-none place-items-center rounded-[14px] bg-tint text-ink-brand">
                  <row.icon className="size-[22px]" aria-hidden />
                </span>
                <span className="flex flex-col gap-1">
                  <span className="text-[17px] leading-snug font-bold text-ink-900">{t(`rows.${row.key}.title`)}</span>
                  <span className="text-[15px] text-pretty text-ink-500">{t(`rows.${row.key}.body`)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Reveal>
        <EditorMock />
      </Container>
    </Section>
  );
}

/* ------------------------------------------------------------------ Your customers */

/**
 * Features the seller's customers feel. Each was checked in code (2026-11-25):
 * deposit (cod-deposit.lib.ts: 10/20/30/50%), order confirmation by email and
 * WhatsApp (F-127: free and on for every store; status messages are optional),
 * delivery record per phone (customers.lib.ts), the store app (ecommerce
 * manifest.ts), sign-in and the Tallaby wallet (checkout.data.tsx).
 */
export async function HomeCustomers() {
  const t = await getTranslations("home.customers");
  const percents = [10, 20, 30, 50];

  return (
    <Section id="customers" aria-labelledby="customers-title">
      <Container>
        <Reveal>
          <SectionHeading id="customers-title" kicker={t("kicker")} title={t("title")} description={t("lead")} centered />
        </Reveal>
        <div className="grid gap-3 min-[641px]:grid-cols-2 min-[641px]:gap-4 min-[1081px]:grid-cols-3">
          <BentoBox
            title={t("deposit.title")}
            body={t("deposit.body")}
            stage={
              <div className="flex w-full max-w-[260px] flex-col gap-2.5 rounded-xl border border-line bg-surface p-3 shadow-soft">
                <span className="flex justify-between text-[12px] font-bold text-ink-900">
                  {t("mock.depositNow")}
                  <Num>20%</Num>
                </span>
                <span className="h-2 overflow-hidden rounded-full bg-tint">
                  <span className="block h-full w-1/5 rounded-full bg-amber-500" />
                </span>
                <span className="flex gap-1.5">
                  {percents.map((percent) => (
                    <Num key={percent} className={cn("flex-1 rounded-lg border py-1 text-center text-[11px] font-bold", percent === 20 ? "border-amber-500 bg-amber-50 text-amber-ink" : "border-line text-ink-500")}>
                      {percent}%
                    </Num>
                  ))}
                </span>
              </div>
            }
          />
          <BentoBox
            title={t("confirm.title")}
            body={t("confirm.body")}
            stage={
              <div className="flex w-full max-w-[260px] flex-col gap-2">
                <span style={loop(0, 6)} className="mk-seq flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 shadow-soft">
                  <Mail className="size-4 text-ink-brand" />
                  <span className="text-[11.5px] font-semibold text-ink-700">{t("mock.emailSent")}</span>
                  <CircleCheck className="ms-auto size-4 text-[#16a34a]" />
                </span>
                <span style={loop(1, 6)} className="mk-seq flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 shadow-soft">
                  <MessageCircle className="size-4 text-ink-brand" />
                  <span className="text-[11.5px] font-semibold text-ink-700">{t("mock.whatsapp")}</span>
                  <CircleCheck className="ms-auto size-4 text-[#16a34a]" />
                </span>
              </div>
            }
          />
          <BentoBox
            title={t("record.title")}
            body={t("record.body")}
            stage={
              <div className="flex w-full max-w-[260px] flex-col gap-2 rounded-xl border border-line bg-surface p-3 shadow-soft">
                <span className="flex items-center gap-2">
                  <span className="grid size-7 place-items-center rounded-full bg-tint text-ink-brand">
                    <UserRound className="size-4" />
                  </span>
                  <Ltr className="font-latin text-[12px] font-semibold text-ink-700">010 •••• 4821</Ltr>
                </span>
                <span className="flex justify-between text-[11px] text-ink-500">
                  <span>{t("mock.delivered")}</span>
                  <Num className="font-bold text-[#16a34a]">9</Num>
                </span>
                <span className="flex justify-between text-[11px] text-ink-500">
                  <span>{t("mock.refused")}</span>
                  <Num className="font-bold text-[#dc2626]">1</Num>
                </span>
                <span className="h-2 overflow-hidden rounded-full bg-[#fee2e2]">
                  <span style={loop(0, 5)} className="mk-fill block h-full w-[90%] rounded-full bg-[#16a34a]" />
                </span>
                <Num className="self-end text-[13px] font-bold text-ink-900">90%</Num>
              </div>
            }
          />
          <BentoBox
            title={t("app.title")}
            body={t("app.body")}
            stage={
              <div className="relative flex h-[140px] w-[104px] flex-col items-center gap-2 rounded-[18px] border-4 border-teal-900 bg-surface p-2 pt-3 shadow-raise">
                <span className="grid grid-cols-3 gap-1.5">
                  {[0, 1, 2, 3, 4].map((tile) => (
                    <span key={tile} className="size-4 rounded-[5px] bg-tint" />
                  ))}
                  <span style={loop(0)} className="mk-pulse grid size-4 place-items-center rounded-[5px] bg-amber-500">
                    <ShoppingBag className="size-2.5 text-amber-ink" />
                  </span>
                </span>
                <span className="mt-auto rounded-full bg-teal-900 px-2 py-0.5 text-[9px] font-bold whitespace-nowrap text-white">{t("mock.install")}</span>
              </div>
            }
          />
          <BentoBox
            title={t("account.title")}
            body={t("account.body")}
            stage={
              <div className="flex w-full max-w-[250px] flex-col gap-2">
                <span className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 shadow-soft">
                  <UserRound className="size-4 text-ink-brand" />
                  <span className="text-[11.5px] font-semibold text-ink-700">{t("mock.signedIn")}</span>
                </span>
                <span style={loop(0.4)} className="mk-bob flex items-center gap-2 rounded-xl bg-teal-900 px-3 py-2.5 text-white shadow-raise">
                  <Wallet className="size-4 text-amber-300" />
                  <span className="text-[11.5px] font-semibold">{t("mock.wallet")}</span>
                  <span className="ms-auto text-[12px] font-bold">
                    <Num>250</Num> {t("mock.currency")}
                  </span>
                </span>
              </div>
            }
          />
          <BentoBox
            title={t("more.title")}
            body={t("more.body")}
            stage={
              <div className="flex flex-wrap justify-center gap-1.5">
                {(["fake", "block", "unfinished", "coupons", "reviews"] as const).map((item, index) => (
                  <MockChip key={item} style={loop(index * 0.4)} className="mk-bob">
                    {t(`mock.more.${item}`)}
                  </MockChip>
                ))}
              </div>
            }
          />
        </div>
      </Container>
    </Section>
  );
}

/* ------------------------------------------------------------------ Tallaby AI */

/**
 * Tallaby AI. Live: the AI assistants connection (MCP, product tools only,
 * apps/backend/src/mcp/tools), product autofill (dashboard /api/ai/product-autofill)
 * the AI Store Builder (flag above; its box is hidden while it is off), Edit
 * with AI and the SEO audit app. Only live features here. Keeps the old #ai anchor.
 */
export async function HomeTallabyAi() {
  const t = await getTranslations("home.ai");
  const newBadge = await NewBadge();
  const builderLive = storeBuilderEnabled();

  return (
    <Section id="ai" aria-labelledby="ai-title">
      <Container>
        <Reveal>
          <SectionHeading id="ai-title" kicker={t("kicker")} title={t.rich("title", { em: (chunks) => <em>{chunks}</em> })} description={t("lead")} centered />
        </Reveal>
        <div className="grid gap-3 min-[641px]:grid-cols-2 min-[641px]:gap-4 min-[1081px]:grid-cols-4">
          <BentoBox
            title={t("assistant.title")}
            badge={newBadge}
            body={t.rich("assistant.body", {
              claude: () => (
                <Ltr className="inline-flex items-center gap-1 align-baseline font-latin font-semibold text-ink-700">
                  <ClaudeMark className="size-[0.9em] flex-none self-center" />
                  Claude
                </Ltr>
              ),
              chatgpt: () => (
                <Ltr className="inline-flex items-center gap-1 align-baseline font-latin font-semibold text-ink-700">
                  <ChatGptMark className="size-[0.9em] flex-none self-center text-[#0d0d0d] dark:text-ink-900" />
                  ChatGPT
                </Ltr>
              ),
            })}
            stage={<McpChatDemo />}
            className="min-[641px]:col-span-2 min-[1081px]:row-span-2"
            stageClassName="h-[300px] items-stretch p-3 min-[1081px]:h-auto min-[1081px]:flex-1"
          />
          <BentoBox
            title={t("product.title")}
            body={t("product.body")}
            stage={
              <div className="flex w-full max-w-[260px] items-center gap-3 rounded-xl border border-line bg-surface p-3 shadow-soft">
                <span className="grid size-14 flex-none place-items-center rounded-lg bg-[linear-gradient(135deg,var(--color-amber-100),var(--color-teal-50))] dark:bg-[linear-gradient(135deg,rgb(253_173_40/0.16),var(--tint))]">
                  <ShoppingBag className="size-6 text-ink-brand" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                    <Sparkles className="size-3.5" />
                    {t("mock.writing")}
                  </span>
                  <span style={loop(0)} className="mk-shimmer h-2 w-full rounded-full bg-tint-strong" />
                  <span style={loop(0.25)} className="mk-shimmer h-2 w-4/5 rounded-full bg-tint-strong" />
                  <span className="flex gap-1">
                    {["AR", "EN", "SEO"].map((tag) => (
                      <Ltr key={tag} className="rounded bg-tint px-1.5 font-latin text-[10px] font-bold text-ink-brand">
                        {tag}
                      </Ltr>
                    ))}
                  </span>
                </span>
              </div>
            }
          />
          {builderLive ? (
            <BentoBox
              title={t("design.title")}
              body={t("design.body")}
              stage={
                <div className="flex w-full max-w-[250px] flex-col gap-2">
                  <span className="flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-2 shadow-soft">
                    <WandSparkles className="size-4 flex-none text-amber-600" />
                    <span className="truncate text-[11px] text-ink-600">{t("mock.prompt")}</span>
                  </span>
                  <span className="grid grid-cols-3 gap-1.5">
                    {[0, 1, 2].map((tile) => (
                      <span key={tile} style={loop(tile * 0.45, 6)} className={cn("mk-seq flex flex-col gap-1 rounded-lg border bg-surface p-1.5", tile === 1 ? "border-amber-500" : "border-line")}>
                        <span className={cn("h-2 rounded-sm", tile === 0 ? "bg-teal-700" : tile === 1 ? "bg-amber-500" : "bg-ink-700")} />
                        <span className="h-8 rounded-sm bg-tint" />
                      </span>
                    ))}
                  </span>
                </div>
              }
            />
          ) : null}
          <BentoBox
            title={t("edit.title")}
            body={t("edit.body")}
            stage={
              <div className="flex w-full max-w-[250px] flex-col gap-2.5">
                <span className="self-start rounded-2xl rounded-es-[4px] bg-teal-700 px-3.5 py-2.5 text-[12.5px] leading-[1.6] text-white">{t("mock.edit.ask")}</span>
                <span style={loop(0.6, 6)} className="mk-toast inline-flex items-center gap-1.5 self-end rounded-2xl rounded-ee-[4px] border border-line bg-surface px-3.5 py-2 text-[12.5px] font-semibold text-ink-700 shadow-soft">
                  <CircleCheck className="size-4 text-[#16a34a]" />
                  {t("mock.edit.done")}
                </span>
              </div>
            }
          />
          <BentoBox
            title={t("audit.title")}
            body={t("audit.body")}
            stage={
              <div className="flex w-full max-w-[250px] flex-col divide-y divide-line rounded-xl border border-line bg-surface px-3.5 shadow-soft">
                {(["photos", "titles", "descriptions"] as const).map((row, index) => (
                  <span key={row} className="flex items-center gap-2 py-2.5 text-[12.5px] font-semibold text-ink-700">
                    {t(`mock.audit.${row}`)}
                    {index === 2 ? (
                      <Num className="ms-auto rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-ink">4</Num>
                    ) : (
                      <CircleCheck className="ms-auto size-4 text-[#16a34a]" />
                    )}
                  </span>
                ))}
              </div>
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
