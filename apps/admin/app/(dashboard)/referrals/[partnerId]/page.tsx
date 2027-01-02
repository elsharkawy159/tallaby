import { Suspense } from "react";
import { notFound } from "next/navigation";
import { logServerError } from "@workspace/db/log";
import { isUuid } from "@workspace/lib/admin";
import { partnerLinkUrl } from "@workspace/lib/referrals";
import { partnersOrigin } from "@workspace/lib/storefront/platform-hosts";
import {
  ADMIN_COMMISSIONS_SHOWN,
  TRAFFIC_DAYS,
  getPartnerDetailForAdmin,
  getPartnerTrafficForAdmin,
  listReferralPayoutsForAdmin,
  type AdminCommissionRow,
  type AdminMerchantRow,
  type AdminPartnerDetail,
  type AdminPartnerTraffic,
  type AdminPayoutRow,
  type AdminTermsRow,
} from "@workspace/lib/admin/server";
import {
  AdminPage,
  AdminTable,
  CopyButton,
  LoadError,
  NameLink,
  Note,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  StatCard,
  StatGrid,
  StatusBadge,
  date,
  dateTime,
  money,
  number,
  percent,
  type AdminTableColumn,
} from "@/components/admin-ui";
import { checkAdminPermission, getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { IdentityHeader } from "../../_components/entity/identity-header";
import { PeriodBars } from "../../analytics/period-bars.client";
import { PayoutTable } from "../payout-table";
import { OwnAccountNote, PartnerStatusAction, ReverseCommissionAction, ReverseCommissionsAction } from "../referrals.client";
import { PartnerTermsForm } from "../terms-form.client";
import { othersText, shortTerms, termsText } from "../terms.lib";

export const metadata = { title: "Partner" };
export const instant = true;

interface PageProps {
  params: Promise<{ partnerId: string }>;
}

/** One partner: their money, who they brought, and what to do about a fake one (F-37, F-202a). */
export default function PartnerPage({ params }: PageProps) {
  return (
    <Suspense fallback={<PageSkeleton kind="detail" />}>
      <PartnerContent params={params} />
    </Suspense>
  );
}

const MERCHANT_COLUMNS: AdminTableColumn[] = [
  { id: "merchant", header: "Merchant" },
  { id: "phone", header: "Phone" },
  { id: "signedUp", header: "Signed up" },
  { id: "stores", header: "Stores", align: "end" },
  { id: "toppedUp", header: "Topped up", align: "end" },
  { id: "commission", header: "Commission", align: "end" },
  { id: "reversed", header: "Reversed", align: "end" },
  { id: "actions", header: "", align: "end" },
];

const COMMISSION_COLUMNS: AdminTableColumn[] = [
  { id: "merchant", header: "Merchant" },
  { id: "payment", header: "Payment", align: "end" },
  { id: "amount", header: "Commission", align: "end" },
  { id: "status", header: "Status" },
  { id: "date", header: "Date" },
  { id: "actions", header: "", align: "end" },
];

const TERMS_COLUMNS: AdminTableColumn[] = [
  { id: "date", header: "From" },
  { id: "terms", header: "Commission" },
  { id: "for", header: "For" },
  { id: "admin", header: "Changed by" },
  { id: "note", header: "Note" },
];

const IDENTITY_LABELS: Record<AdminPartnerDetail["identity"], string> = {
  missing: "No ID yet",
  submitted: "ID waiting",
  rejected: "ID rejected",
  verified: "ID verified",
};

async function PartnerContent({ params }: PageProps) {
  const { id: adminId } = await getCurrentAdminUser();
  const { partnerId } = await params;
  if (!isUuid(partnerId)) notFound();
  let detail: AdminPartnerDetail | null;
  let canDecide: boolean;
  let payouts: AdminPayoutRow[];
  let traffic: AdminPartnerTraffic | null;
  try {
    [detail, canDecide, payouts, traffic] = await Promise.all([
      getPartnerDetailForAdmin(partnerId),
      checkAdminPermission("canManageUsers"),
      listReferralPayoutsForAdmin({ partnerId }),
      // The page works without it.
      getPartnerTrafficForAdmin(partnerId).catch((error: unknown) => {
        logServerError("admin", "partner traffic load failed", { partnerId }, error);
        return null;
      }),
    ]);
  } catch (error) {
    logServerError("admin", "partner load failed", { partnerId }, error);
    return <LoadError message="This partner could not be loaded." />;
  }
  if (!detail) notFound();
  const { balance } = detail;
  const name = detail.name || "No name";

  return (
    <AdminPage
      header={
        <IdentityHeader
          back={{ href: "/referrals", label: "Partners" }}
          avatar={{ kind: "person", name, seed: detail.partnerId }}
          title={name}
          badges={
            <>
              <StatusBadge kind="partner" status={detail.status} />
              <Pill tone={detail.identity === "verified" ? "success" : "neutral"}>{IDENTITY_LABELS[detail.identity]}</Pill>
              {detail.sameId > 0 && <Pill tone="danger">Shared ID</Pill>}
            </>
          }
          subtitle={
            <>
              Code <span className="font-mono">{detail.code}</span> · phone <span className="font-mono">{detail.phone ?? "—"}</span> ·{" "}
              {detail.joinedAt ? `joined ${dateTime(detail.joinedAt)}` : "not joined yet"}
              {detail.statusReason && (
                <span dir="auto" className="block text-left">
                  {detail.statusReason}
                </span>
              )}
            </>
          }
          relations={detail.hasStore ? [{ kind: "person", role: "Seller", name, href: `/sellers/${detail.partnerId}` }] : []}
          // A closed account whose login is gone can't be opened again.
          actions={
            canDecide &&
            detail.hasLogin &&
            (detail.partnerId === adminId ? (
              <OwnAccountNote />
            ) : (
              <PartnerStatusAction partnerId={detail.partnerId} name={name} status={detail.status} />
            ))
          }
        />
      }
    >
      <StatGrid>
        <StatCard label="Link visits, 30 days" value={traffic ? number(traffic.visits) : "—"} hint={traffic ? `${number(traffic.visitsAllTime)} in all` : undefined} />
        <StatCard
          label="Sign-ups, 30 days"
          value={traffic ? number(traffic.signUps) : "—"}
          hint={traffic && traffic.visits > 0 ? `${percent((traffic.signUps * 100) / traffic.visits)} of visits` : undefined}
        />
        <StatCard label="Merchants" value={number(detail.counts.referred)} hint="Sign-ups that count, in all" />
        <StatCard label="Topped up" value={number(detail.counts.qualified)} hint={detail.counts.referred > 0 ? `${percent((detail.counts.qualified * 100) / detail.counts.referred)} of merchants` : undefined} />
      </StatGrid>
      <PartnerLink code={detail.code} traffic={traffic} />
      <Panel>
        <PanelHeader title="Wallet" description="What they earned, and where it went." />
        <PanelBody className="gap-5">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 xl:grid-cols-5">
            <WalletFact label="Can withdraw now" value={balance.available} strong />
            <WalletFact label="Earned" value={balance.earned} />
            <WalletFact label="Paid out" value={balance.paid} />
            <WalletFact label="Withdrawal waiting" value={balance.requested} />
            {Number(balance.forfeited) > 0 && <WalletFact label="Given up" value={balance.forfeited} />}
          </dl>
          <PayoutTable rows={payouts} emptyMessage="No withdrawals yet." showDestination={canDecide} />
        </PanelBody>
      </Panel>
      <Panel>
        <PanelHeader title="Commission" description={`A merchant who signs up now: ${termsText(detail.terms)}`} />
        <PanelBody className="gap-5">
          {detail.othersEarning > 0 && <p className="text-[13px]">{othersText(detail.othersEarning)}. Their rows below show them.</p>}
          {canDecide &&
            (detail.partnerId === adminId ? (
              <OwnAccountNote />
            ) : detail.status === "closed" ? (
              <p className="text-xs text-muted-foreground">This account is closed. Open it again to change its commission.</p>
            ) : (
              // A new change is a new form: it starts from the terms of now.
              <PartnerTermsForm key={detail.termsHistory[0]?.id ?? "default"} partnerId={detail.partnerId} name={name} terms={detail.terms} />
            ))}
          <AdminTable
            columns={TERMS_COLUMNS}
            emptyMessage="Always the default so far."
            rows={detail.termsHistory.map((row) => ({ id: row.id, cells: termsCells(row) }))}
          />
        </PanelBody>
      </Panel>
      <Panel>
        <PanelHeader title="Merchants" />
        <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={MERCHANT_COLUMNS}
            emptyMessage="This partner hasn't brought anyone yet."
            rows={detail.merchants.map((row) => ({ id: row.merchantAccountId, cells: merchantCells(row, canDecide) }))}
          />
        </PanelBody>
      </Panel>
      <Panel>
        <PanelHeader title={detail.commissions.length === ADMIN_COMMISSIONS_SHOWN ? `Latest ${ADMIN_COMMISSIONS_SHOWN} commissions` : "Commissions"} />
        <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={COMMISSION_COLUMNS}
            emptyMessage="No commissions yet."
            rows={detail.commissions.map((row) => ({ id: row.id, cells: commissionCells(row, canDecide) }))}
          />
        </PanelBody>
      </Panel>
    </AdminPage>
  );
}

function WalletFact({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={strong ? "mt-0.5 text-lg font-bold tabular-nums" : "mt-0.5 text-lg tabular-nums"}>{money(value)}</dd>
    </div>
  );
}

const dayLabel = (day: string) => `${Number(day.slice(8))}/${Number(day.slice(5, 7))}`;
const sourceLabel = (source: string) => (source === "" ? "Link without a name" : source === "other" ? "Other names" : source);

/** Their link, who opened it and from where. */
function PartnerLink({ code, traffic }: { code: string; traffic: AdminPartnerTraffic | null }) {
  const url = partnerLinkUrl(code, null, partnersOrigin());
  return (
    <Panel>
      <PanelHeader
        title="Link visits"
        description={
          <span className="flex flex-wrap items-center gap-1">
            <span className="font-mono [overflow-wrap:anywhere]">{url}</span>
            <CopyButton value={url} />
          </span>
        }
      />
      <PanelBody className="gap-5">
        {traffic ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <PeriodBars
              labels={traffic.days.map(({ day }) => dayLabel(day))}
              unit="count"
              empty={`No visits in the last ${TRAFFIC_DAYS} days.`}
              series={[{ name: "Visits", values: traffic.days.map(({ visits }) => visits), tone: "primary" }]}
            />
            <div>
              <h3 className="text-[13px] font-semibold">Where they came from</h3>
              {traffic.sources.length === 0 ? (
                <p className="mt-2 text-[13px] text-muted-foreground">No visits yet.</p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-[13px]">
                  {traffic.sources.slice(0, 8).map(({ source, visits }) => (
                    <li key={source} className="flex justify-between gap-3">
                      <bdi className="truncate">{sourceLabel(source)}</bdi>
                      <span className="tabular-nums">{number(visits)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {traffic.lastVisit && <p className="mt-3 text-xs text-muted-foreground">Last visit {date(traffic.lastVisit)}</p>}
            </div>
          </div>
        ) : (
          <p className="text-[13px] text-muted-foreground">The visits could not be loaded.</p>
        )}
        <Note>One visitor counts once a day. Nothing about visitors is saved. Visits are counted since the end of December 2026.</Note>
      </PanelBody>
    </Panel>
  );
}

function termsCells(row: AdminTermsRow) {
  return {
    date: <span className="whitespace-nowrap">{dateTime(row.effectiveFrom)}</span>,
    terms: (
      <span className="whitespace-nowrap">{shortTerms(row)}</span>
    ),
    for: row.appliesTo === "all" ? "Current merchants too" : "New merchants only",
    admin: <bdi>{row.adminName ?? "Deleted admin"}</bdi>,
    note: (
      <span dir="auto" className="block text-left whitespace-normal [overflow-wrap:anywhere] sm:max-w-[320px]">
        {row.note}
      </span>
    ),
  };
}

function merchantCells(row: AdminMerchantRow, canDecide: boolean) {
  const name = row.name || "No name";
  return {
    merchant: (
      <div className="min-w-0 sm:max-w-[260px]">
        <NameLink href={row.deleted ? null : `/sellers/${row.merchantAccountId}`} name={name} className="font-medium" />
        {(row.otherTerms || row.samePhone || row.excludedAt || row.deleted) && (
          <span className="mt-1 flex flex-wrap gap-1">
            {row.otherTerms && (
              <Pill>
                {shortTerms(row.otherTerms)}
                {!row.otherTerms.earning && ", ended"}
              </Pill>
            )}
            {row.samePhone && <Pill tone="danger">Same phone</Pill>}
            {row.excludedAt && <Pill>Excluded {dateTime(row.excludedAt)}</Pill>}
            {row.deleted && <Pill>Account deleted</Pill>}
          </span>
        )}
      </div>
    ),
    phone: <span className="font-mono text-xs">{row.phone ?? "—"}</span>,
    signedUp: <span className="whitespace-nowrap">{dateTime(row.signedUpAt)}</span>,
    stores: row.deleted ? "—" : number(row.stores),
    toppedUp: row.toppedUp === null ? "—" : money(row.toppedUp),
    commission: money(row.commission),
    reversed: money(row.reversed),
    // A living merchant can be excluded before they earn; an excluded one may still hold an older commission.
    actions: canDecide && (Number(row.commission) > 0 || (!row.deleted && !row.excludedAt)) && (
      <ReverseCommissionsAction merchantAccountId={row.merchantAccountId} name={name} commission={row.commission} deleted={row.deleted} />
    ),
  };
}

function commissionCells(row: AdminCommissionRow, canDecide: boolean) {
  const bonus = row.kind !== "percent";
  return {
    merchant: (
      <div className="min-w-0 sm:max-w-[260px]">
        <NameLink name={row.merchantName || "No name"} className="font-medium" />
        {bonus && <span className="block text-xs text-muted-foreground">Sign-up bonus</span>}
      </div>
    ),
    payment: money(row.topUpAmount),
    amount: money(row.amount),
    status: (
      <div className="space-y-1">
        <Pill tone={row.status === "earned" ? "success" : "neutral"}>{row.status === "earned" ? "Earned" : "Reversed"}</Pill>
        {row.reversalReason && (
          <span dir="auto" className="block text-left text-xs whitespace-normal text-muted-foreground [overflow-wrap:anywhere] sm:max-w-[260px]">
            {row.reversalReason}
          </span>
        )}
      </div>
    ),
    date: <span className="whitespace-nowrap">{dateTime(row.createdAt)}</span>,
    actions: canDecide && row.status === "earned" && <ReverseCommissionAction commissionId={row.id} amount={row.amount} />,
  };
}
