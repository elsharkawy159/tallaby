import type { Metadata } from "next";
import { CheckCircle2, CircleAlert, Clock, CreditCard, MessageSquarePlus, Receipt } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { CHAT_PACK_IDS, CHAT_PACKS, CHAT_PLAN_IDS, GRACE_DAYS, isPlanItem, listOwnSites, readChatBilling, readChatPayment } from "@workspace/chat-agent";
import { SiteStatusLine } from "@/components/manage/site-status";
import { PlanCard } from "@/components/plan-card";
import { Refresh } from "@/components/setup/refresh.client";
import { Note, PageHeader, SectionCard, StatusBadge } from "@/components/ui";
import { Link, redirect } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/session.server";
import { priceText } from "@/lib/price-text.lib";
import { PayButton } from "./pay-button.client";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("plan"))("title") };
}

const RESULTS = { waiting: ["amber", Clock], paid: ["success", CheckCircle2], credit: ["success", CheckCircle2], failed: ["danger", CircleAlert] } as const;
const number = new Intl.NumberFormat("en");

/** What is paid, what each plan costs now, and where Paymob sends people back to. That address only shows a state: it can't make a payment count. */
export default async function PlanPage({ searchParams }: PageProps<"/[locale]/plan">) {
  const userId = await requireUser();
  const [t, tPlans, format, locale, sites, billing, { payment: asked }] = await Promise.all([getTranslations("plan"), getTranslations("landing.plans"), getFormatter(), getLocale(), listOwnSites(userId), readChatBilling(userId), searchParams]);
  const site = sites[0];
  if (!site || !billing) return redirect({ href: "/start/new", locale });

  const payment = typeof asked === "string" ? await readChatPayment(billing.accountId, asked) : null;
  const money = (piastres: number) => priceText(piastres / 100, "EGP", locale);
  // A plan ends at midnight: its last day is the one before.
  const lastDay = (until: Date | string) => format.dateTime(new Date(new Date(until).getTime() - 1), { day: "numeric", month: "long", timeZone: "Africa/Cairo" });
  const { plan, active, late, paidUntil, credit, packRepliesLeft, quotes, payments } = billing;
  const [tone, Icon] = RESULTS[payment?.state ?? "waiting"];
  return (
    <>
      <PageHeader title={t("title")} description={t("lead")} />
      <Link href={`/sites/${site.scope.siteId}`} className="flex min-h-11 items-center self-start text-[13px] font-semibold text-(--s-link) hover:underline">
        {t("back")}
      </Link>
      {payment && (
        <Note role="status" tone={tone} icon={Icon}>
          {t(`result.${payment.state}`)}
          {payment.state === "waiting" && <Refresh seconds={5} />}
        </Note>
      )}

      <SectionCard icon={CreditCard} title={plan && active ? t("now", { plan: tPlans(plan) }) : t("none")}>
        <SiteStatusLine scope={site.scope} plans={false} />
        {late && paidUntil && <p className="text-[13.5px]">{t("late", { day: lastDay(paidUntil), days: GRACE_DAYS })}</p>}
        {packRepliesLeft > 0 && <p className="text-[13.5px]">{t("packsLeft", { count: number.format(packRepliesLeft) })}</p>}
        {credit > 0 && <p className="text-[13.5px]">{t("credit", { amount: money(credit) })}</p>}
      </SectionCard>

      <section aria-labelledby="plans" className="flex flex-col gap-3">
        <div>
          <h2 id="plans" className="text-(length:--s-fs-section) font-bold text-(--s-ink)">
            {t("plans")}
          </h2>
          <p className="text-[13px] text-(--s-subtle)">{t("plansBody")}</p>
        </div>
        <ul className="grid gap-4 min-[760px]:grid-cols-3">
          {CHAT_PLAN_IDS.map((id) => {
            const quote = quotes[id];
            const current = active && plan === id;
            return (
              <li key={id}>
                <PlanCard id={id} badge={current && <StatusBadge tone="success">{t("current")}</StatusBadge>}>
                  {quote.ok ? (
                    <>
                      {quote.amount !== quote.price && (
                        <p className="text-[12.5px] text-(--s-muted)">
                          <b className="text-(--s-ink)">{t("pay", { amount: money(quote.amount) })}</b> {t("off", { amount: money(Math.min(quote.price, quote.unused + quote.credit)) })}
                        </p>
                      )}
                      <PayButton item={id} primary={!active || quote.kind === "renew"}>
                        {t(quote.amount === 0 ? "useCredit" : quote.kind)}
                      </PayButton>
                    </>
                  ) : (
                    <p className="text-[12.5px] text-(--s-muted)">{t("smaller")}</p>
                  )}
                </PlanCard>
              </li>
            );
          })}
        </ul>
      </section>

      {active && (
        <SectionCard icon={MessageSquarePlus} title={t("packs")} description={t("packsBody")}>
          <ul className="flex flex-col divide-y divide-(--s-line)">
            {CHAT_PACK_IDS.map((id) => (
              <li key={id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <span className="text-[13.5px]">
                  <b className="text-(--s-ink)">{t("pack", { count: number.format(CHAT_PACKS[id].replies) })}</b> · {money(CHAT_PACKS[id].pricePiastres)}
                </span>
                <PayButton item={id}>{t("buy")}</PayButton>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      {payments.length > 0 && (
        <SectionCard icon={Receipt} title={t("history")}>
          <ul className="flex flex-col divide-y divide-(--s-line) text-[13.5px]">
            {payments.map(({ id, item, amount, paidAt, paidUntil: until }) => (
              <li key={id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0">
                <span>
                  <b className="text-(--s-ink)">{isPlanItem(item) ? t("now", { plan: tPlans(item) }) : t("pack", { count: number.format(CHAT_PACKS[item].replies) })}</b>
                  {isPlanItem(item) && <span className="text-(--s-muted)"> · {until ? t("until", { day: lastDay(until) }) : t("kept")}</span>}
                </span>
                <span className="text-(--s-muted)">
                  {money(amount)} · {format.dateTime(new Date(paidAt), { dateStyle: "medium", timeZone: "Africa/Cairo" })}
                </span>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
    </>
  );
}
