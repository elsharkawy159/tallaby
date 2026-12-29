import { getLocale, getTranslations } from "next-intl/server";
import { Gem, ReceiptText, Wallet } from "lucide-react";
import { resolvePlanInterval } from "@workspace/lib/billing/plan-transition";
import { Link } from "@/i18n/navigation";
import {
  EmptyState,
  Note,
  ResponsiveTable,
  Row,
  Rows,
  SectionCard,
  SellerButton,
  SellerCard,
  SellerCardHeader,
  Tag,
  type Column,
} from "@/components/seller-ui";
import { formatPiastres } from "@/lib/i18n/format";
import { loadOverdraftPiastres, loadPlanState } from "../plan/plan-state.server";
import { buildPlanPage, buildRenewModel, nextRenewal } from "../plan/plan.lib";
import { RenewPlanButton } from "../plan/renew-plan.client";
import { walletMoney } from "../../wallet/store-wallet.lib";
import { ENTRIES_PAGE_SIZE, entryCursor, getStoreWalletBalance } from "../../wallet/store-wallet.server";
import { BillingDetailsForm } from "./billing-details.client";
import { listInvoices, loadBillingParty, type InvoiceRow } from "./billing-data.server";
import { invoiceDate, invoiceHref, invoiceNumber } from "./billing.lib";
import { invoiceItem } from "./invoice-item.server";

/** Billing › Overview: the plan, when it renews and for how much, and the wallet that pays for it. */
export async function BillingOverview({ sellerId }: { sellerId: string }) {
  const [state, wallet, overdraftPiastres, t, tPlan, locale] = await Promise.all([
    loadPlanState(sellerId),
    getStoreWalletBalance(sellerId),
    loadOverdraftPiastres(sellerId),
    getTranslations("billing"),
    getTranslations("planLive"),
    getLocale(),
  ]);
  const walletPiastres = Math.round((wallet?.balance ?? 0) * 100);
  const options = { locale, walletPiastres, overdraftPiastres };
  const model = buildPlanPage(state, { ...options, interval: resolvePlanInterval(state.planInterval) });
  const renew = buildRenewModel(state, options);
  const next = nextRenewal(state, options);

  return (
    <>
      <SectionCard
        icon={Gem}
        title={
          <>
            {t("plan.title")}
            <Tag tone="info">{tPlan(`plans.${model.current}`)}</Tag>
          </>
        }
        description={
          <>
            {model.current === "free"
              ? tPlan("yourPlanFree")
              : tPlan("yourPlanPaid", { plan: tPlan(`plans.${model.current}`), interval: model.currentInterval ?? "monthly" })}
            {model.periodLine && <> {tPlan(model.periodLine.key, { date: model.periodLine.date })}</>}
          </>
        }
      >
        {next && (
          <Rows>
            <Row title={t("renewal.date")} end={<span className="text-sm text-(--s-muted)">{next.dateText}</span>} />
            <Row
              title={t("renewal.amount")}
              description={t("renewal.for", { plan: tPlan(`plans.${next.plan}`), interval: next.interval })}
              end={<bdi className="text-sm font-bold text-(--s-ink) tabular-nums">{next.amountText}</bdi>}
            />
          </Rows>
        )}
        {next?.topUp && (
          <Note tone="amber" className="text-[13px]">
            {t("renewal.short", { amount: next.topUp.missingText })}
          </Note>
        )}
        <div className="flex flex-wrap gap-2">
          {renew && <RenewPlanButton model={renew} walletPiastres={walletPiastres} />}
          <SellerButton asChild variant="outline">
            <Link href="/settings/plan">{t(model.current === "free" ? "plan.see" : "plan.change")}</Link>
          </SellerButton>
        </div>
      </SectionCard>

      <SectionCard
        icon={Wallet}
        title={t("wallet.title")}
        description={t("wallet.description")}
        action={<bdi className="font-montserrat text-lg font-bold text-(--s-ink) tabular-nums">{formatPiastres(walletPiastres, locale)}</bdi>}
      >
        <div className="flex flex-wrap gap-2">
          <SellerButton asChild variant="outline">
            <Link href="/wallet?topup=1">{t("wallet.topUp")}</Link>
          </SellerButton>
          <SellerButton asChild variant="outline">
            <Link href="/wallet/transactions">{t("wallet.transactions")}</Link>
          </SellerButton>
        </div>
      </SectionCard>
    </>
  );
}

/** Billing › Invoices: what the wallet paid Tallaby for, newest first; each opens as a page to print. */
export async function BillingInvoices({ sellerId, before }: { sellerId: string; before: string | null }) {
  const [rows, t, locale] = await Promise.all([listInvoices(sellerId, before), getTranslations("billing"), getLocale()]);
  const invoices = rows.slice(0, ENTRIES_PAGE_SIZE);
  const next = rows.length > ENTRIES_PAGE_SIZE ? entryCursor(invoices[invoices.length - 1]!) : null;
  const items = new Map(await Promise.all(invoices.map(async (row) => [row.id, await invoiceItem(row, locale)] as const)));

  const columns: Column<InvoiceRow>[] = [
    {
      key: "item",
      header: t("invoices.item"),
      phone: "title",
      cell: (row) => (
        <>
          <span className="block font-semibold text-(--s-text)">{items.get(row.id)!.name}</span>
          {items.get(row.id)!.period && <span className="block text-xs font-normal text-(--s-subtle)">{items.get(row.id)!.period}</span>}
        </>
      ),
    },
    { key: "number", header: t("invoices.number"), phone: "hide", cell: (row) => <bdi className="tabular-nums">{invoiceNumber(row)}</bdi> },
    { key: "date", header: t("invoices.date"), phone: "sub", cell: (row) => invoiceDate(row.createdAt, locale) },
    {
      key: "status",
      header: t("invoices.status"),
      phone: "endSub",
      cell: (row) => <Tag tone={row.refunded ? "muted" : "success"}>{t(row.refunded ? "invoices.refunded" : "invoices.paid")}</Tag>,
    },
    {
      key: "amount",
      header: t("invoices.amount"),
      phone: "end",
      cell: (row) => <bdi className="font-semibold tabular-nums">{walletMoney(Math.abs(Number(row.amount)), row.currency, locale)}</bdi>,
    },
  ];

  return (
    <SellerCard aria-labelledby="billing-invoices-title">
      <SellerCardHeader id="billing-invoices-title" className="pb-4" title={t("invoices.title")} description={t("invoices.description")} />
      {invoices.length === 0 ? (
        <EmptyState icon={ReceiptText} title={t("invoices.empty")} description={t("invoices.emptyHint")} />
      ) : (
        <ResponsiveTable
          label={t("invoices.title")}
          columns={columns}
          rows={invoices}
          rowKey={(row) => row.id}
          rowHref={(row) => invoiceHref(row.id)}
          rowLabel={(row) => t("invoices.open", { number: invoiceNumber(row) })}
        />
      )}
      {next && (
        <div className="flex justify-center py-4">
          <SellerButton asChild variant="mini" size="xs">
            <Link href={`/settings/billing?${new URLSearchParams({ tab: "invoices", before: next })}`}>
              {t("invoices.older")}
            </Link>
          </SellerButton>
        </div>
      )}
    </SellerCard>
  );
}

export async function BillingDetailsTab({ sellerId }: { sellerId: string }) {
  const { details, businessName } = await loadBillingParty(sellerId);
  return <BillingDetailsForm initial={details} businessName={businessName} />;
}
