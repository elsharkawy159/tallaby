import { Suspense } from "react";
import { logServerError } from "@workspace/db/log";
import { REFERRAL_QUALIFYING_TOP_UP_PIASTRES } from "@workspace/lib/billing";
import { REFERRAL_MIN_PAYOUT_PIASTRES, REFERRAL_SIGNUP_BONUS_PIASTRES } from "@workspace/lib/referrals";
import {
  listReferralPayoutsForAdmin,
  listReferrersForAdmin,
  type AdminPayoutRow,
  type AdminReferrerRow,
} from "@workspace/lib/admin/server";
import {
  AdminPage,
  AdminTable,
  EmptyState,
  LoadError,
  NameLink,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  ReviewCard,
  ReviewGrid,
  StatusBadge,
  UrlTabs,
  dateTime,
  money,
  number,
  pickTab,
  type AdminTableColumn,
  type ReviewFact,
} from "@/components/admin-ui";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { ReferralPayoutActions } from "./referrals.client";

export const metadata = pageMetadata("/referrals");
export const instant = true;

const VIEWS = ["requests", "done", "referrers"] as const;
type View = (typeof VIEWS)[number];

interface PageProps {
  searchParams: Promise<{ view?: string }>;
}

/**
 * Tallaby affiliate program (F-37, 0117): pay or reject withdrawal requests
 * and review referrers. Never cached: money data.
 */
export default function ReferralsPage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title={menuPage("/referrals").title}
      description={
        <>
          Sellers earn {money(REFERRAL_SIGNUP_BONUS_PIASTRES / 100)} once for each seller they refer whose store top-ups reach{" "}
          {money(REFERRAL_QUALIFYING_TOP_UP_PIASTRES / 100)} (since 2026-11-12; earlier 20-25% commissions stay in their balance), paid in
          cash. They can ask for a withdrawal (whole balance, at least {money(REFERRAL_MIN_PAYOUT_PIASTRES / 100)}) at any time. Send the money, then mark the request
          paid with the transfer reference.
        </>
      }
    >
      <Suspense fallback={<PageSkeleton />}>
        <ReferralsContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

/** URL param: `view` (done | referrers; the waiting requests without it). */
async function ReferralsContent({ searchParams }: PageProps) {
  const view = pickTab((await searchParams).view, VIEWS);
  return (
    <>
      <UrlTabs
        baseHref="/referrals"
        param="view"
        active={view}
        tabs={[
          { key: "requests", label: "Withdrawal requests" },
          { key: "done", label: "Paid & rejected" },
          { key: "referrers", label: "Referrers" },
        ]}
      />
      <Suspense key={view} fallback={<PageSkeleton />}>
        <ReferralsView view={view} />
      </Suspense>
    </>
  );
}

async function ReferralsView({ view }: { view: View }) {
  await getCurrentAdminUser();
  let payouts: AdminPayoutRow[] = [];
  let referrers: AdminReferrerRow[] = [];
  try {
    if (view === "referrers") referrers = await listReferrersForAdmin();
    else payouts = await listReferralPayoutsForAdmin(view === "requests" ? "open" : "done");
  } catch (error) {
    logServerError("admin", "referrals list failed", { view }, error);
    return <LoadError message="Referrals could not be loaded." />;
  }
  if (view === "referrers") return <ReferrersTable rows={referrers} />;
  return view === "requests" ? <PayoutQueue rows={payouts} /> : <PayoutHistory rows={payouts} />;
}

/* ── Withdrawals ───────────────────────────────────────────────────────── */

function destinationFacts({ destination: d }: AdminPayoutRow): ReviewFact[] {
  if (!d) return [{ label: "Pay to", value: <span className="text-destructive-foreground">Unreadable destination</span> }];
  const mono = (value: string) => <span className="font-mono">{value}</span>;
  return [
    { label: "Method", value: d.method === "bank" ? "Bank transfer" : "Vodafone Cash" },
    { label: "Holder", value: d.holderName },
    ...(d.method === "bank"
      ? [
          { label: "Bank", value: d.bankName },
          { label: "Account", value: mono(d.accountNumber) },
        ]
      : [{ label: "Number", value: mono(d.phone) }]),
  ];
}

function PayoutQueue({ rows }: { rows: AdminPayoutRow[] }) {
  if (rows.length === 0) {
    return (
      <Panel>
        <EmptyState title="No withdrawal requests are waiting." />
      </Panel>
    );
  }
  return (
    <ReviewGrid>
      {rows.map((row) => (
        <ReviewCard
          key={row.id}
          title={<NameLink href={`/referrals/${row.sellerId}`} name={row.sellerName} />}
          subtitle={`Requested ${dateTime(row.createdAt)}`}
          aside={money(row.amount)}
          facts={[...destinationFacts(row), { label: "Seller phone", value: <span className="font-mono">{row.sellerPhone ?? "—"}</span> }]}
          actions={<ReferralPayoutActions payoutId={row.id} amount={row.amount} sellerName={row.sellerName} />}
        />
      ))}
    </ReviewGrid>
  );
}

const HISTORY_COLUMNS: AdminTableColumn[] = [
  { id: "seller", header: "Seller" },
  { id: "amount", header: "Amount", align: "end" },
  { id: "status", header: "Status" },
  { id: "paidTo", header: "Pay to" },
  { id: "note", header: "Reference or reason" },
  { id: "requested", header: "Requested" },
  { id: "reviewed", header: "Handled" },
];

function PayoutHistory({ rows }: { rows: AdminPayoutRow[] }) {
  return (
    <Panel>
      <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={HISTORY_COLUMNS}
          emptyMessage="No paid or rejected requests yet."
          rows={rows.map((row) => ({
            id: row.id,
            cells: {
              seller: (
                <div className="min-w-0 sm:max-w-[220px]">
                  <NameLink href={`/referrals/${row.sellerId}`} name={row.sellerName} className="font-medium" />
                  <span className="block font-mono text-xs text-muted-foreground">{row.sellerPhone}</span>
                </div>
              ),
              amount: money(row.amount),
              status: <StatusBadge kind="payout" status={row.status} />,
              paidTo: (
                <div className="space-y-0.5 text-xs sm:max-w-[240px]">
                  {destinationFacts(row).map((fact) => (
                    <div key={fact.label} dir="auto" className="text-left whitespace-normal [overflow-wrap:anywhere]">
                      {fact.value}
                    </div>
                  ))}
                </div>
              ),
              note: (
                <span dir="auto" className="block text-left whitespace-normal [overflow-wrap:anywhere] sm:max-w-[260px]">
                  {row.rejectionReason ?? row.reference ?? "—"}
                </span>
              ),
              requested: <span className="whitespace-nowrap">{dateTime(row.createdAt)}</span>,
              reviewed: <span className="whitespace-nowrap">{dateTime(row.reviewedAt)}</span>,
            },
          }))}
        />
      </PanelBody>
    </Panel>
  );
}

/* ── Referrers ─────────────────────────────────────────────────────────── */

const REFERRER_COLUMNS: AdminTableColumn[] = [
  { id: "referrer", header: "Referrer" },
  { id: "code", header: "Code" },
  { id: "referred", header: "Referred", align: "end", sortable: true, descFirst: true },
  { id: "successful", header: "Successful", align: "end", sortable: true, descFirst: true },
  { id: "stores", header: "Stores", align: "end", sortable: true, descFirst: true },
  { id: "earned", header: "Earned", align: "end", sortable: true, descFirst: true },
  { id: "paid", header: "Paid", align: "end", sortable: true, descFirst: true },
  { id: "balance", header: "Balance", align: "end", sortable: true, descFirst: true },
  { id: "status", header: "Status" },
];

function ReferrersTable({ rows }: { rows: AdminReferrerRow[] }) {
  return (
    <Panel>
      <PanelHeader title={`${number(rows.length)} ${rows.length === 1 ? "referrer" : "referrers"}`} />
      <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={REFERRER_COLUMNS}
          defaultSort={{ id: "earned", desc: true }}
          emptyMessage="No seller has referred anyone yet."
          rows={rows.map((row) => ({
            id: row.sellerId,
            sortValues: {
              referred: row.referred,
              successful: row.successfulReferrals,
              stores: row.stores,
              earned: Number(row.earned),
              paid: Number(row.paid),
              balance: Number(row.balance),
            },
            cells: {
              referrer: (
                <div className="min-w-0 sm:max-w-[260px]">
                  <NameLink href={`/referrals/${row.sellerId}`} name={row.name} className="font-medium" />
                </div>
              ),
              code: <span className="font-mono text-xs">{row.code ?? "—"}</span>,
              referred: number(row.referred),
              successful: number(row.successfulReferrals),
              stores: number(row.stores),
              earned: money(row.earned),
              paid: money(row.paid),
              balance: money(row.balance),
              status: (
                <div className="flex flex-wrap gap-1 max-sm:justify-end">
                  <StatusBadge kind="seller" status={row.status ?? "pending"} />
                  {row.suspicious > 0 && <Pill tone="danger">{number(row.suspicious)} same phone</Pill>}
                </div>
              ),
            },
          }))}
        />
      </PanelBody>
    </Panel>
  );
}
