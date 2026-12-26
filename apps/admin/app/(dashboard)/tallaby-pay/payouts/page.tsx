import { Suspense } from "react";
import Link from "next/link";
import { pageCount } from "@workspace/lib/admin";
import { parseAdminPage } from "@workspace/lib/tallaby-pay";
import type { TallabyPayAdminPayoutRow } from "@workspace/lib/tallaby-pay/server";
import {
  AdminTable,
  EmptyState,
  NameLink,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  ReviewCard,
  ReviewGrid,
  StatusBadge,
  UrlTabs,
  dateTime,
  money,
  number,
  type AdminTableColumn,
} from "@/components/admin-ui";
import { AdminPager, buildHref } from "../../_components/admin-pager";
import { PayLoadError } from "../tallaby-pay.chunks";
import { loadTallabyPayPayoutHistory, loadTallabyPayPayoutQueue } from "../tallaby-pay.data";
import { destinationLines, isNegativeAmount, payoutView, writtenReason } from "../tallaby-pay.lib";
import { PayoutQueueActions, ReversePayoutAction } from "./payouts.client";

export const metadata = { title: "Withdrawals" };
export const instant = true;

interface PageProps {
  searchParams: Promise<{ view?: string; page?: string }>;
}

/** Withdrawal requests waiting to be paid, and the handled ones, with Reverse for a transfer that came back. */
export default function TallabyPayPayoutsPage({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TallabyPayPayoutsContent searchParams={searchParams} />
    </Suspense>
  );
}

/** URL params: `view` (history), `page` (of the history). */
async function TallabyPayPayoutsContent({ searchParams }: PageProps) {
  const params = await searchParams;
  const view = payoutView(params);
  const page = parseAdminPage(params.page);
  return (
    <>
      <UrlTabs
        baseHref="/tallaby-pay/payouts"
        param="view"
        active={view}
        tabs={[
          { key: "waiting", label: "Waiting to be paid" },
          { key: "history", label: "History" },
        ]}
      />
      <Suspense key={`${view}-${page}`} fallback={<PageSkeleton />}>
        {view === "waiting" ? <PayoutQueue /> : <PayoutHistory page={page} />}
      </Suspense>
    </>
  );
}

/* ── Waiting ───────────────────────────────────────────────────────────── */

/** Why Mark paid would be refused for this request, or null. The server checks both again under its lock. */
function payBlock(row: TallabyPayAdminPayoutRow): string | null {
  if (row.wallet.status !== "active") return "Earnings are frozen: unfreeze them in Wallets, or reject.";
  if (Number(row.wallet.available) < Number(row.amount)) return "Available earnings are below this amount now (a refund since). Reject it.";
  return null;
}

async function PayoutQueue() {
  const result = await loadTallabyPayPayoutQueue();
  if (!result.data) return <PayLoadError error={result.error} />;
  if (result.data.length === 0) {
    return (
      <Panel>
        <EmptyState title="No withdrawal is waiting." />
      </Panel>
    );
  }
  return (
    <>
      <p className="text-[13px] text-muted-foreground">
        Send the money to the destination shown, in the verified legal name, then mark it paid with the transfer reference.
      </p>
      <ReviewGrid>
        {result.data.map((row) => (
          <PayoutCard key={row.id} row={row} />
        ))}
      </ReviewGrid>
    </>
  );
}

function PayoutCard({ row }: { row: TallabyPayAdminPayoutRow }) {
  const block = payBlock(row);
  // The request needed a verified identity; a later rejection or revocation is a reason to reject it.
  const kycWarning = row.kyc?.status === "verified" ? null : "The identity is no longer verified. Check before paying.";
  return (
    <ReviewCard
      title={<NameLink href={`/stores/${row.storeId}`} name={row.storeName} />}
      subtitle={
        <>
          <NameLink href={`/sellers/${row.sellerId}`} name={row.sellerName} />
          {row.sellerEmail && <span className="block truncate">{row.sellerEmail}</span>}
        </>
      }
      aside={money(row.amount)}
      asideNote={dateTime(row.createdAt)}
      facts={[
        ...(row.destination
          ? destinationLines(row.destination).map((line) => ({
              label: line.label,
              value: line.mono ? <span className="font-mono">{line.value}</span> : line.value,
            }))
          : []),
        {
          label: "Identity",
          value: (
            <span className="flex flex-wrap items-center gap-x-1.5">
              {row.kyc ? <StatusBadge kind="request" status={row.kyc.status} /> : "Not sent"}
              {row.kyc && <bdi>{row.kyc.legalName}</bdi>}
            </span>
          ),
        },
        {
          label: "Available",
          value: (
            <span className={isNegativeAmount(row.wallet.available) ? "text-destructive-foreground tabular-nums" : "tabular-nums"}>
              {money(row.wallet.available)}
            </span>
          ),
        },
        { label: "Pending", value: <span className="tabular-nums">{money(row.wallet.pending)}</span> },
        {
          label: "Refunded sales",
          value: (
            <Link href={`/tallaby-pay/sales?store=${row.storeId}&status=refunded`} className="tabular-nums hover:underline">
              {number(row.refundedSales)}
            </Link>
          ),
        },
      ]}
      warning={row.destination ? (block ?? kycWarning) : "The saved destination can't be read. Reject and ask for a new request."}
      actions={
        <PayoutQueueActions
          payoutId={row.id}
          amount={row.amount}
          storeName={row.storeName}
          sellerName={row.sellerName}
          holderName={row.destination?.holderName ?? null}
          canPay={block === null}
        />
      }
    />
  );
}

/* ── History ───────────────────────────────────────────────────────────── */

const COLUMNS: AdminTableColumn[] = [
  { id: "store", header: "Store" },
  { id: "amount", header: "Amount", align: "end" },
  { id: "status", header: "Status" },
  { id: "note", header: "Reference or reason" },
  { id: "handled", header: "Handled" },
  { id: "actions", header: "", align: "end" },
];

function historyNote(row: TallabyPayAdminPayoutRow): string {
  if (row.status === "rejected") return row.rejectionReason ?? "—";
  if (row.status === "cancelled") return "By the seller";
  return [row.reference, row.status === "reversed" ? writtenReason(row.reversalReason) : null].filter(Boolean).join(" · ") || "—";
}

async function PayoutHistory({ page }: { page: number }) {
  const result = await loadTallabyPayPayoutHistory(page);
  if (!result.data) return <PayLoadError error={result.error} />;
  const { rows, total, pageSize } = result.data;
  return (
    <Panel>
      <PanelHeader title={`${number(total)} ${total === 1 ? "withdrawal" : "withdrawals"}`} description="Paid, rejected, reversed, or cancelled by the seller" />
      <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={COLUMNS}
          emptyMessage="No withdrawal was handled yet."
          rows={rows.map((row) => ({
            id: row.id,
            cells: {
              store: (
                <div className="min-w-0 sm:max-w-[260px]">
                  <NameLink href={`/stores/${row.storeId}`} name={row.storeName} className="font-medium" />
                  <NameLink href={`/sellers/${row.sellerId}`} name={row.sellerName} className="text-xs text-muted-foreground" />
                </div>
              ),
              amount: money(row.amount),
              status: <StatusBadge kind="payout" status={row.status} />,
              note: (
                <span dir="auto" className="block text-left whitespace-normal [overflow-wrap:anywhere] sm:max-w-[320px]">
                  {historyNote(row)}
                </span>
              ),
              handled: <span className="whitespace-nowrap">{dateTime(row.reversedAt ?? row.reviewedAt ?? row.createdAt)}</span>,
              actions: row.status === "paid" && (
                <ReversePayoutAction payoutId={row.id} amount={row.amount} storeName={row.storeName} sellerName={row.sellerName} />
              ),
            },
          }))}
        />
        <AdminPager
          page={page}
          pages={pageCount(total, pageSize)}
          href={(to) => buildHref("/tallaby-pay/payouts", { view: "history", page: to > 1 ? to : null })}
        />
      </PanelBody>
    </Panel>
  );
}
