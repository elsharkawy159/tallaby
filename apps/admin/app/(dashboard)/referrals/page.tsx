import { Suspense, type ReactNode } from "react";
import { logServerError } from "@workspace/db/log";
import { DEFAULT_PARTNER_TERMS } from "@workspace/lib/partners";
import { REFERRAL_MIN_PAYOUT_PIASTRES } from "@workspace/lib/referrals";
import {
  listPartnerIdentitiesForAdmin,
  listPartnersForAdmin,
  listReferralPayoutsForAdmin,
  type AdminIdentityRow,
  type AdminPartnerRow,
  type AdminPayoutRow,
} from "@workspace/lib/admin/server";
import {
  AdminPage,
  AdminTable,
  EmptyState,
  FilterBar,
  LoadError,
  NameLink,
  NoAccess,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  ReviewCard,
  ReviewGrid,
  StatusBadge,
  UrlTabs,
  date,
  dateTime,
  money,
  number,
  pickTab,
  type AdminTableColumn,
  type ReviewFact,
} from "@/components/admin-ui";
import { checkAdminPermission, getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { OwnAccountNote, PartnerIdentityActions, ReferralPayoutActions } from "./referrals.client";
import { othersShort, shortTerms } from "./terms.lib";

export const metadata = pageMetadata("/referrals");
export const instant = true;

const VIEWS = ["requests", "ids", "done", "partners"] as const;
type View = (typeof VIEWS)[number];

interface PageProps {
  searchParams: Promise<{ view?: string; terms?: string }>;
}

/**
 * Tallaby Partners (F-37, F-202a): pay or reject withdrawal requests, check
 * IDs and look at who brings merchants. Never cached: money data.
 */
export default function PartnersPage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title={menuPage("/referrals").title}
      description={
        <>
          Partners earn {DEFAULT_PARTNER_TERMS.percent}% of what each merchant they bring pays Tallaby, for {DEFAULT_PARTNER_TERMS.months} months from that
          merchant&apos;s sign-up, unless they have their own terms. They withdraw their whole balance, from {money(REFERRAL_MIN_PAYOUT_PIASTRES / 100)}. Send the money first, then mark the request paid.
        </>
      }
    >
      <Suspense fallback={<PageSkeleton />}>
        <PartnersContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

/** URL params: `view` (ids | done | partners; the waiting requests without it; `referrers` is the old name of `partners`) and, for the partners, `terms=own`. */
async function PartnersContent({ searchParams }: PageProps) {
  const { view: asked, terms } = await searchParams;
  const ownTerms = terms === "own";
  const view = pickTab(asked === "referrers" ? "partners" : asked, VIEWS);
  return (
    <>
      <UrlTabs
        baseHref="/referrals"
        param="view"
        active={view}
        tabs={[
          { key: "requests", label: "Withdrawal requests" },
          { key: "ids", label: "ID checks" },
          { key: "done", label: "Paid & rejected" },
          { key: "partners", label: "Partners" },
        ]}
      />
      <Suspense key={`${view}:${ownTerms}`} fallback={<PageSkeleton />}>
        <PartnersView view={view} ownTerms={ownTerms} />
      </Suspense>
    </>
  );
}

async function PartnersView({ view, ownTerms }: { view: View; ownTerms: boolean }) {
  const { id: adminId } = await getCurrentAdminUser();
  // Full payout accounts and ID numbers: only for who may decide on them.
  if (view !== "partners" && !(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  let content: () => ReactNode;
  try {
    if (view === "partners") {
      const { rows, total } = await listPartnersForAdmin(undefined, undefined, ownTerms);
      content = () => <PartnersTable rows={rows} total={total} ownTerms={ownTerms} />;
    } else if (view === "ids") {
      const rows = await listPartnerIdentitiesForAdmin();
      content = () => <IdentityQueue rows={rows} adminId={adminId} />;
    } else {
      const rows = await listReferralPayoutsForAdmin(view === "requests" ? "open" : "done");
      content = () => (view === "requests" ? <PayoutQueue rows={rows} adminId={adminId} /> : <PayoutHistory rows={rows} />);
    }
  } catch (error) {
    logServerError("admin", "partners list failed", { view }, error);
    return <LoadError message="Partners could not be loaded." />;
  }
  return content();
}

/* ── Withdrawals ───────────────────────────────────────────────────────── */

function destinationFacts({ destination: d, destinationRemoved }: AdminPayoutRow): ReviewFact[] {
  if (destinationRemoved) return [{ label: "Pay to", value: "Deleted when the account closed" }];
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

/** What to look at before sending money. */
function payoutWarning(row: AdminPayoutRow): string | null {
  const notes = [
    row.missing && `The balance is ${money(row.missing)} short: commissions were cancelled after this request.`,
    row.partnerStatus === "closed" && "This account is closed.",
    row.partnerStatus === "suspended" && "This partner is suspended.",
    row.checkedName === null ? "No checked name." : row.nameMatches === false && "The holder isn't the checked name.",
  ].filter(Boolean);
  return notes.length ? notes.join(" ") : null;
}

function PayoutQueue({ rows, adminId }: { rows: AdminPayoutRow[]; adminId: string }) {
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
          title={<NameLink href={`/referrals/${row.partnerId}`} name={row.partnerName} />}
          subtitle={`Requested ${dateTime(row.createdAt)}`}
          aside={money(row.amount)}
          facts={[
            ...destinationFacts(row),
            { label: "Checked name", value: row.checkedName ?? "—" },
            { label: "Partner phone", value: <span className="font-mono">{row.partnerPhone ?? "—"}</span> },
          ]}
          warning={payoutWarning(row)}
          actions={
            row.partnerId === adminId ? (
              <OwnAccountNote />
            ) : (
              <ReferralPayoutActions
                payoutId={row.id}
                amount={row.amount}
                partnerName={row.partnerName}
                closed={row.partnerStatus === "closed"}
              />
            )
          }
        />
      ))}
    </ReviewGrid>
  );
}

const HISTORY_COLUMNS: AdminTableColumn[] = [
  { id: "partner", header: "Partner" },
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
              partner: (
                <div className="min-w-0 sm:max-w-[220px]">
                  <NameLink href={`/referrals/${row.partnerId}`} name={row.partnerName} className="font-medium" />
                  <span className="block font-mono text-xs text-muted-foreground">{row.partnerPhone}</span>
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

/* ── ID checks ─────────────────────────────────────────────────────────── */

function IdentityQueue({ rows, adminId }: { rows: AdminIdentityRow[]; adminId: string }) {
  if (rows.length === 0) {
    return (
      <Panel>
        <EmptyState title="No ID is waiting for a check." />
      </Panel>
    );
  }
  return (
    <ReviewGrid>
      {rows.map((row) => (
        <ReviewCard
          // A new ID is a new card: an open "Verify" box never moves to it.
          key={`${row.partnerId}:${row.submittedAt}`}
          title={<NameLink href={`/referrals/${row.partnerId}`} name={row.partnerName} />}
          subtitle={`Sent ${dateTime(row.submittedAt)}`}
          facts={[
            { label: "Legal name", value: <span className="font-medium">{row.legalName}</span> },
            { label: row.idType === "national_id" ? "National ID" : "Passport", value: <span className="font-mono">{row.idNumber}</span> },
          ]}
          warning={
            row.sameIdPartners > 0 &&
            (row.sameIdPartners === 1 ? "Another partner uses this ID number." : `${number(row.sameIdPartners)} other partners use this ID number.`)
          }
          actions={
            row.partnerId === adminId ? (
              <OwnAccountNote />
            ) : (
              <PartnerIdentityActions partnerId={row.partnerId} submittedAt={row.submittedAt} legalName={row.legalName} />
            )
          }
        />
      ))}
    </ReviewGrid>
  );
}

/* ── Partners ──────────────────────────────────────────────────────────── */

const PARTNER_COLUMNS: AdminTableColumn[] = [
  { id: "partner", header: "Partner" },
  { id: "code", header: "Code" },
  { id: "joined", header: "Joined", sortable: true, descFirst: true },
  { id: "terms", header: "Commission", sortable: true, descFirst: true },
  { id: "merchants", header: "Merchants", align: "end", sortable: true, descFirst: true },
  { id: "paying", header: "Paying", align: "end", sortable: true, descFirst: true },
  { id: "earned", header: "Earned", align: "end", sortable: true, descFirst: true },
  { id: "paid", header: "Paid", align: "end", sortable: true, descFirst: true },
  { id: "balance", header: "Balance", align: "end", sortable: true, descFirst: true },
  { id: "status", header: "Status" },
];

function PartnersTable({ rows, total, ownTerms }: { rows: AdminPartnerRow[]; total: number; ownTerms: boolean }) {
  return (
    <Panel>
      <PanelHeader
        title={`${number(total)} ${total === 1 ? "partner" : "partners"}`}
        description={total > rows.length ? `Showing the ${number(rows.length)} who earned the most.` : undefined}
        action={<FilterBar filters={[{ id: "terms", type: "select", title: "Commission", options: [{ value: "own", label: "Own terms" }], allLabel: "Any commission" }]} />}
      />
      <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={PARTNER_COLUMNS}
          defaultSort={{ id: "earned", desc: true }}
          emptyMessage={ownTerms ? "No partner has their own terms." : "No partners yet."}
          rows={rows.map((row) => ({
            id: row.partnerId,
            sortValues: {
              joined: row.joinedAt,
              terms: row.terms.percent,
              merchants: row.merchants,
              paying: row.paying,
              earned: Number(row.earned),
              paid: Number(row.paid),
              balance: Number(row.balance),
            },
            cells: {
              partner: (
                <div className="min-w-0 sm:max-w-[260px]">
                  <NameLink href={`/referrals/${row.partnerId}`} name={row.name || "No name"} className="font-medium" />
                </div>
              ),
              code: <span className="font-mono text-xs">{row.code}</span>,
              joined: <span className="whitespace-nowrap">{row.joinedAt ? date(row.joinedAt) : "Not yet"}</span>,
              terms: (
                <div>
                  <span className="whitespace-nowrap">{shortTerms(row.terms)}</span>
                  {row.othersEarning > 0 && <span className="block text-xs text-muted-foreground">{othersShort(row.othersEarning)}</span>}
                </div>
              ),
              merchants: number(row.merchants),
              paying: number(row.paying),
              earned: money(row.earned),
              paid: money(row.paid),
              balance: money(row.balance),
              status: (
                <div className="flex flex-wrap gap-1 max-sm:justify-end">
                  <StatusBadge kind="partner" status={row.status} />
                  {row.samePhone > 0 && <Pill tone="danger">{number(row.samePhone)} same phone</Pill>}
                  {row.sameId > 0 && <Pill tone="danger">Shared ID</Pill>}
                </div>
              ),
            },
          }))}
        />
      </PanelBody>
    </Panel>
  );
}
