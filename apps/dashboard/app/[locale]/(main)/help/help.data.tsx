import { shellEgpRate } from "@/components/layout/shell.server";
import { Link } from "@/i18n/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { FREE_ORDER_FEE_USD_CENTS, GROWTH_MONTHLY_USD_CENTS, PRO_MONTHLY_USD_CENTS, TOP_UP_MAX_USD_CENTS, TOP_UP_MIN_USD_CENTS } from "@workspace/lib/billing";
import { formatUsdPrice } from "@/lib/i18n/format";
import { ChevronRight, Compass, PlayCircle } from "lucide-react";
import { loadBillingState } from "@/lib/billing/billing-state.server";
import { PageContainer, PageHeader, Row, Rows, SectionCard, Tag } from "@/components/seller-ui";
import { requireSeller } from "@/lib/auth/require-seller.server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { storeBuilderEnabled } from "@/components/dashboard/sidebar.config";
import { HELP_SHORTCUTS, HELP_TOPICS, HELP_VIDEOS, ON_DELIVERY_ANSWER_FAQS, USD_ANSWER_FAQS, resolveHelpLink } from "./help.lib";
import { readRenderSwitch as isSwitchOn } from "@/lib/stores/platform-switches.server";
import { ContactDesk, FaqBrowser, type FaqTopicView } from "./help.client";

/**
 * Help & support: a direct line to the team, a searchable FAQ whose answers
 * link into the seller's own pages, and the (coming) video tutorials.
 * The selected store only fills navigation links (never a write target).
 */
export async function HelpData() {
  const [seller, { selected }, t, tNav, billing, locale, feeOnDelivery, egpRate] = await Promise.all([
    requireSeller(),
    getSellerStores(),
    getTranslations("help"),
    getTranslations("nav"),
    loadBillingState(),
    getLocale(),
    isSwitchOn("fee_on_delivery"),
    shellEgpRate(),
  ]);
  // Prices in the answers show in EGP at the live rate (owner, 2026-11-09), in dollars for a seller abroad.
  const usdPrice = (cents: number) => formatUsdPrice(cents, locale, egpRate);
  const prices = { fee: usdPrice(FREE_ORDER_FEE_USD_CENTS), growth: usdPrice(GROWTH_MONTHLY_USD_CENTS), pro: usdPrice(PRO_MONTHLY_USD_CENTS), min: usdPrice(TOP_UP_MIN_USD_CENTS), max: usdPrice(TOP_UP_MAX_USD_CENTS) };
  const ctx = { storeId: selected?.id ?? null, builder: storeBuilderEnabled(seller.sellerId) };

  const answerKey = (key: string) =>
    !billing.usdLive || !USD_ANSWER_FAQS.has(key)
      ? `faqs.${key}.answer`
      : feeOnDelivery && ON_DELIVERY_ANSWER_FAQS.has(key)
        ? `faqs.${key}.answerOnDelivery`
        : `faqs.${key}.answerUsd`;

  const topics: FaqTopicView[] = HELP_TOPICS.map((topic) => ({
    key: topic.key,
    title: t(`topics.${topic.key}`),
    faqs: topic.faqs.map((faq) => {
      const link = resolveHelpLink(faq.link, ctx);
      return {
        key: faq.key,
        question: t(`faqs.${faq.key}.question`),
        answer: t(answerKey(faq.key), prices),
        link: link ? { href: link.href, label: t("openPage", { page: tNav(link.nav) }) } : null,
      };
    }),
  }));
  const shortcuts = HELP_SHORTCUTS.flatMap((s) => {
    const link = resolveHelpLink(s, ctx);
    return link ? [{ href: link.href, label: tNav(link.nav) }] : [];
  });

  return (
    <PageContainer>
      <PageHeader title={t("contactTitle")} description={t("contactSubtitle")} />
      <ContactDesk storeName={selected?.name ?? null} />

      <div className="grid grid-cols-[minmax(0,1fr)_20rem] items-start gap-3.5 max-[1020px]:grid-cols-1">
        <FaqBrowser topics={topics} />

        <aside className="flex min-w-0 flex-col gap-3.5">
          <SectionCard icon={Compass} title={t("shortcutsTitle")} description={t("shortcutsSubtitle")}>
            <Rows>
              {shortcuts.map((s) => (
                <Link key={s.href + s.label} href={s.href} className="no-underline [&+&]:border-t [&+&]:border-(--s-line-soft)">
                  <Row title={s.label} end={<ChevronRight className="size-4 text-(--s-subtle) rtl:rotate-180" aria-hidden />} />
                </Link>
              ))}
            </Rows>
          </SectionCard>

          <SectionCard
            icon={PlayCircle}
            tone="neutral"
            title={
              <>
                {t("videosTitle")}
                <Tag>{t("comingSoon")}</Tag>
              </>
            }
            description={t("videosSubtitle")}
          >
            <ul className="flex flex-col gap-2" aria-label={t("videosPlanned")}>
              {HELP_VIDEOS.map((key) => (
                <li key={key} className="flex items-center gap-2.5 text-[13px] text-(--s-muted)">
                  <PlayCircle className="size-4 shrink-0 text-(--s-faint)" aria-hidden />
                  {t(`videos.${key}`)}
                </li>
              ))}
            </ul>
          </SectionCard>
        </aside>
      </div>
    </PageContainer>
  );
}
