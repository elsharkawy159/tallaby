import { Suspense, type ReactNode } from "react";
import { logServerError } from "@workspace/db/log";
import { DEFAULT_PARTNER_TERMS } from "@workspace/lib/partners";
import { firstParam } from "@workspace/lib/admin";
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
  dateTime,
  money,
  number,
  pickTab,
  type AdminTableColumn,
} from "@/components/admin-ui";
import { checkAdminPermission, getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { getTodoCounts } from "../todo/todo.server";
import { OwnAccountNote, PartnerIdentityActions, ReferralPayoutActions } from "./referrals.client";
import { PayoutTable, destinationFacts } from "./payout-table";
import { othersShort, shortTerms } from "./terms.lib";

export const metadata = pageMetadata("/referrals");
export const instant = true;

const VIEWS = ["partners", "requests", "ids", "done"] as const;
type View = (typeof VIEWS)[number];

interface PageProps {
  searchParams: Promise<{ view?: string; terms?: string; q?: string | string[] }>;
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

/** URL params: `view` (requests | ids | done; the partners without it, also for the old `partners` and `referrers`) and, for the partners, `terms=own` and `q`. */
async function PartnersContent({ searchParams }: PageProps) {
  const params = await searchParams;
  const ownTerms = params.terms === "own";
  const search = firstParam(params.q);
  const view = pickTab(params.view, VIEWS);
  const counts = await getTodoCounts();
  return (
    <>
      <UrlTabs
        baseHref="/referrals"
        param="view"
        active={view}
        tabs={[
          { key: "partners", label: "Partners" },
          { key: "requests", label: "Withdrawal requests", count: counts.referral_payout ?? 0 },
          { key: "ids", label: "ID checks", count: counts.partner_identity ?? 0 },
          { key: "done", label: "Paid & rejected" },
        ]}
      />
      {/* Outside the list: typing in it must not lose the focus when the list loads again. */}
      {view === "partners" && (
        <FilterBar
          search={{ param: "q", placeholder: "Search by name, code or phone" }}
          filters={[{ id: "terms", type: "select", title: "Commission", options: [{ value: "own", label: "Own terms" }], allLabel: "Any commission" }]}
        />
      )}
      <Suspense key={`${view}:${ownTerms}:${search ?? ""}`} fallback={<PageSkeleton />}>
        <PartnersView view={view} ownTerms={ownTerms} search={search} />
      </Suspense>
    </>
  );
}

async function PartnersView({ view, ownTerms, search }: { view: View; ownTerms: boolean; search: string | null }) {
  const { id: adminId } = await getCurrentAdminUser();
  // Full payout accounts and ID numbers: only for who may decide on them.
  if (view !== "partners" && !(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  let content: () => ReactNode;
  try {
    if (view === "partners") {
      const { rows, total } = await listPartnersForAdmin(undefined, undefined, ownTerms, search);
      content = () => <PartnersTable rows={rows} total={total} filtered={ownTerms || search !== null} />;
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

function PayoutHistory({ rows }: { rows: AdminPayoutRow[] }) {
  return (
    <Panel>
      <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
        <PayoutTable rows={rows} emptyMessage="No paid or rejected requests yet." showPartner showDestination />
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
  { id: "joined", header: "Joined", sortable: true, descFirst: true },
  { id: "terms", header: "Commission", sortable: true, descFirst: true },
  { id: "visits", header: "Link visits", align: "end", sortable: true, descFirst: true },
  { id: "merchants", header: "Merchants", align: "end", sortable: true, descFirst: true },
  { id: "paying", header: "Paying", align: "end", sortable: true, descFirst: true },
  { id: "earned", header: "Earned", align: "end", sortable: true, descFirst: true },
  { id: "paid", header: "Paid", align: "end", sortable: true, descFirst: true },
  { id: "balance", header: "Balance", align: "end", sortable: true, descFirst: true },
  { id: "status", header: "Status" },
];

function PartnersTable({ rows, total, filtered }: { rows: AdminPartnerRow[]; total: number; filtered: boolean }) {
  return (
    <Panel>
      <PanelHeader
        title={`${number(total)} ${total === 1 ? "partner" : "partners"}`}
        description={total > rows.length ? `Showing the newest ${number(rows.length)}. Search for the others.` : undefined}
      />
      <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={PARTNER_COLUMNS}
          defaultSort={{ id: "joined", desc: true }}
          emptyMessage={filtered ? "No partner matches." : "No partners yet."}
          rows={rows.map((row) => ({
            id: row.partnerId,
            sortValues: {
              joined: row.joinedAt,
              terms: row.terms.percent,
              visits: row.visits,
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
                  <span className="block font-mono text-xs text-muted-foreground">{row.code}</span>
                </div>
              ),
              joined: <span className="whitespace-nowrap">{row.joinedAt ? dateTime(row.joinedAt) : "Not yet"}</span>,
              terms: (
                <div>
                  <span className="whitespace-nowrap">{shortTerms(row.terms)}</span>
                  {row.othersEarning > 0 && <span className="block text-xs text-muted-foreground">{othersShort(row.othersEarning)}</span>}
                </div>
              ),
              visits: number(row.visits),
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
