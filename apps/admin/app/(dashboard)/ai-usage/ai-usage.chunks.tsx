import Link from "next/link";
import { Activity, CircleDollarSign, Coins, Divide, Package, Sparkles, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import {
  AdminTable,
  NameLink,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  StatCard,
  StatGrid,
  StatusBadge,
  dateTime,
  number,
  type AdminTableColumn,
  type AdminTableRow,
} from "@/components/admin-ui";
import { sellerHref } from "../_components/entity/entity-href.lib";
import { aiFeatureLabel, averageCostMicro, errorRate, formatAiCost, formatMargin, formatMicroUsd, formatTokens } from "./ai-usage.lib";
import type {
  AiMarginRow,
  AiProductCounts,
  AiUsageCallRow,
  AiUsageFeatureRow,
  AiUsageSellerRow,
  AiUsageTotals,
} from "./ai-usage.types";

/** One table with its title. */
function TablePanel({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <Panel>
      <PanelHeader title={title} description={description} />
      <PanelBody className="px-0 pt-2 pb-3 sm:px-2">{children}</PanelBody>
    </Panel>
  );
}

/** Says once on the page that EGP costs are estimates. Nothing without a rate: costs are then USD only. */
export function AiCostEstimateNote({ marketRate }: { marketRate: number | null }) {
  if (!marketRate) return null;
  return (
    <p className="text-xs text-muted-foreground">
      EGP costs are estimates at today's market rate ($1 = {marketRate.toFixed(2)} EGP). Providers bill in USD.
    </p>
  );
}

/** Calls, cost, average per call, tokens, errors and AI-made products for the range. */
export function AiUsageKpis({
  totals,
  products,
  marketRate,
  today,
}: {
  totals: AiUsageTotals;
  products: AiProductCounts;
  marketRate: number | null;
  /** Seller page only: successful calls since Cairo midnight. */
  today?: number;
}) {
  const average = averageCostMicro(totals.costMicroUsd, totals.ok);
  return (
    <StatGrid>
      <StatCard
        label="AI calls"
        value={totals.ok}
        icon={Activity}
        hint={`${today === undefined ? "" : `+${number(today)} today, `}${number(totals.blocked)} blocked by the daily cap`}
      />
      <StatCard
        label="Cost"
        value={formatAiCost(totals.costMicroUsd, marketRate)}
        icon={CircleDollarSign}
        hint={`For ${number(totals.ok)} calls in this range`}
      />
      <StatCard
        label="Average cost per call"
        value={average === null ? "—" : formatAiCost(average, marketRate)}
        icon={Divide}
        hint={today === undefined ? "Across all stores" : "This seller's calls"}
      />
      <StatCard
        label="Tokens"
        value={formatTokens(totals.inputTokens + totals.outputTokens)}
        icon={Coins}
        hint={`${formatTokens(totals.inputTokens)} in (${formatTokens(totals.cachedInputTokens)} cached) · ${formatTokens(totals.outputTokens)} out`}
      />
      <StatCard
        label="Errors"
        value={totals.errors}
        icon={TriangleAlert}
        hint={`${errorRate(totals.ok, totals.errors)} of calls${totals.avgLatencyMs != null ? ` · ${(totals.avgLatencyMs / 1000).toFixed(1)} s average` : ""}`}
      />
      <StatCard
        label="Products made with AI"
        value={products.added + products.edited}
        icon={Package}
        hint={`${number(products.added)} added · ${number(products.edited)} edited (all time)`}
      />
      {totals.sellers > 0 && (
        <StatCard label="Sellers using AI" value={totals.sellers} icon={Sparkles} hint="With at least one call in this range" />
      )}
    </StatGrid>
  );
}

const FEATURE_COLUMNS: AdminTableColumn[] = [
  { id: "feature", header: "Feature", sortable: true },
  { id: "model", header: "Model", sortable: true },
  { id: "ok", header: "Calls", sortable: true, descFirst: true, align: "end" },
  { id: "errors", header: "Errors", sortable: true, descFirst: true, align: "end" },
  { id: "blocked", header: "Blocked", sortable: true, descFirst: true, align: "end" },
  { id: "tokens", header: "Tokens", sortable: true, descFirst: true, align: "end" },
  { id: "cost", header: "Cost", sortable: true, descFirst: true, align: "end" },
];

export function AiFeaturesCard({ features, marketRate }: { features: AiUsageFeatureRow[]; marketRate: number | null }) {
  const rows: AdminTableRow[] = features.map((row) => ({
    id: `${row.feature}:${row.model}`,
    cells: {
      feature: aiFeatureLabel(row.feature),
      model: <span className="font-mono text-xs">{row.model}</span>,
      ok: row.ok,
      errors: row.errors,
      blocked: row.blocked,
      tokens: formatTokens(row.tokens),
      cost: formatAiCost(row.costMicroUsd, marketRate),
    },
    sortValues: { model: row.model, tokens: row.tokens, cost: row.costMicroUsd },
  }));
  return (
    <TablePanel title="By feature and model">
      <AdminTable columns={FEATURE_COLUMNS} rows={rows} emptyMessage="No AI calls in this range." />
    </TablePanel>
  );
}

const SELLER_COLUMNS: AdminTableColumn[] = [
  { id: "seller", header: "Seller", sortable: true },
  { id: "ok", header: "Calls", sortable: true, descFirst: true, align: "end" },
  { id: "today", header: "Today", sortable: true, descFirst: true, align: "end" },
  { id: "errors", header: "Errors", sortable: true, descFirst: true, align: "end" },
  { id: "blocked", header: "Blocked", sortable: true, descFirst: true, align: "end" },
  { id: "tokens", header: "Tokens", sortable: true, descFirst: true, align: "end" },
  { id: "cost", header: "Cost", sortable: true, descFirst: true, align: "end" },
  { id: "products", header: "AI products", sortable: true, descFirst: true, align: "end" },
  { id: "last", header: "Last used", sortable: true, descFirst: true },
];

export function AiSellersCard({ sellers, marketRate }: { sellers: AiUsageSellerRow[]; marketRate: number | null }) {
  const rows: AdminTableRow[] = sellers.map((row) => ({
    id: row.sellerId,
    cells: {
      seller: (
        <NameLink href={sellerHref(row.sellerId, "ai")} name={row.name} className="font-medium sm:max-w-56" />
      ),
      ok: row.ok,
      today: row.okToday,
      errors: row.errors,
      blocked: row.blocked,
      tokens: formatTokens(row.tokens),
      cost: formatAiCost(row.costMicroUsd, marketRate),
      products:
        row.aiProducts > 0 ? (
          <Link href={`/products?seller=${row.sellerId}&ai=ai`} className="hover:underline">
            {row.aiProducts}
          </Link>
        ) : (
          0
        ),
      last: <span className="whitespace-nowrap">{dateTime(row.lastUsedAt)}</span>,
    },
    sortValues: {
      seller: row.name,
      tokens: row.tokens,
      cost: row.costMicroUsd,
      products: row.aiProducts,
      last: row.lastUsedAt ?? "",
    },
  }));
  return (
    <TablePanel title="By seller">
      <AdminTable columns={SELLER_COLUMNS} rows={rows} emptyMessage="No seller used AI in this range." />
    </TablePanel>
  );
}

const CALL_COLUMNS: AdminTableColumn[] = [
  { id: "when", header: "When" },
  { id: "feature", header: "Feature" },
  { id: "status", header: "Status" },
  { id: "tokens", header: "Tokens in / out", align: "end" },
  { id: "cost", header: "Cost", align: "end" },
  { id: "latency", header: "Time", align: "end" },
];

/** The seller's latest calls (newest first). No prompt text is ever stored. */
export function AiRecentCallsCard({ calls, marketRate }: { calls: AiUsageCallRow[]; marketRate: number | null }) {
  const rows: AdminTableRow[] = calls.map((call) => ({
    id: call.id,
    cells: {
      when: <span className="whitespace-nowrap">{dateTime(call.createdAt)}</span>,
      feature: (
        <span>
          {aiFeatureLabel(call.feature)} <span className="font-mono text-xs text-muted-foreground">{call.model}</span>
        </span>
      ),
      status: (
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <StatusBadge kind="aiCall" status={call.status} />
          {call.errorCode && <span className="font-mono text-xs text-muted-foreground">{call.errorCode}</span>}
        </span>
      ),
      tokens:
        call.inputTokens == null && call.outputTokens == null
          ? "—"
          : `${formatTokens(call.inputTokens ?? 0)} / ${formatTokens(call.outputTokens ?? 0)}`,
      cost: formatAiCost(call.costMicroUsd, marketRate),
      latency: call.latencyMs == null ? "—" : `${(call.latencyMs / 1000).toFixed(1)} s`,
    },
  }));
  return (
    <TablePanel title="Latest calls">
      <AdminTable columns={CALL_COLUMNS} rows={rows} emptyMessage="No AI calls in this range." />
    </TablePanel>
  );
}

const MARGIN_COLUMNS: AdminTableColumn[] = [
  { id: "feature", header: "Feature", sortable: true },
  { id: "calls", header: "Calls", sortable: true, descFirst: true, align: "end" },
  { id: "p50", header: "Typical per call", sortable: true, descFirst: true, align: "end" },
  { id: "p90", header: "9 in 10 calls under", sortable: true, descFirst: true, align: "end" },
  { id: "max", header: "Highest per call", sortable: true, descFirst: true, align: "end" },
  { id: "points", header: "Net points", sortable: true, descFirst: true, align: "end" },
  { id: "monthly", header: "Monthly points used", sortable: true, descFirst: true, align: "end" },
  { id: "revenue", header: "Paid revenue", sortable: true, descFirst: true, align: "end" },
  { id: "cost", header: "Model cost", sortable: true, descFirst: true, align: "end" },
  { id: "margin", header: "Paid margin", sortable: true, descFirst: true, align: "end" },
  { id: "price", header: "Price (points)", sortable: true, descFirst: true, align: "end" },
  { id: "needed", header: "Needed by rule", sortable: true, descFirst: true, align: "end" },
];

const microOrDash = (micro: number | null) => (micro === null ? "—" : formatMicroUsd(micro));

/** Cost per call, net points, revenue and margin per feature, with the price against what the rule needs. */
export function AiMarginsCard({ rows: margins }: { rows: AiMarginRow[] }) {
  const rows: AdminTableRow[] = margins.map((row) => ({
    id: row.feature,
    cells: {
      feature: aiFeatureLabel(row.feature),
      calls: row.calls,
      p50: microOrDash(row.p50),
      p90: microOrDash(row.p90),
      max: microOrDash(row.max),
      points: number(row.netPoints),
      monthly: number(row.monthlyPoints),
      revenue: formatMicroUsd(row.revenueMicroUsd),
      cost: formatMicroUsd(row.costMicroUsd),
      margin: formatMargin(row.margin),
      price: row.price,
      needed: row.needed === null ? "—" : row.underpriced ? <Pill tone="danger">{row.needed}</Pill> : row.needed,
    },
    sortValues: {
      calls: row.calls,
      p50: row.p50 ?? -1,
      p90: row.p90 ?? -1,
      max: row.max ?? -1,
      points: row.netPoints,
      monthly: row.monthlyPoints,
      revenue: row.revenueMicroUsd,
      cost: row.costMicroUsd,
      margin: row.margin ?? -1,
      price: row.price,
      needed: row.needed ?? -1,
    },
  }));
  return (
    <TablePanel
      title="Points and margin"
      description={
        <>
          Cost columns are per model call. The price rule is per action, and one action can make several calls (router, edit, retry),
          so read a red &quot;Needed by rule&quot; as a prompt to check, not a verdict. Net points are use minus refunds. Monthly
          points come from the free monthly allowance and earn nothing; paid revenue is bought points only, at $0.01 each, and paid
          margin is paid revenue divided by model cost, errors included.
        </>
      }
    >
      <AdminTable columns={MARGIN_COLUMNS} rows={rows} emptyMessage="No AI usage or points in this range." />
    </TablePanel>
  );
}
