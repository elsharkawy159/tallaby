import { Suspense } from "react";
import Link from "next/link";
import type { TallabyPayAdminKycRow } from "@workspace/lib/tallaby-pay/server";
import {
  AdminTable,
  EmptyState,
  NameLink,
  PageSkeleton,
  Panel,
  PanelBody,
  ReviewCard,
  ReviewGrid,
  StatusBadge,
  UrlTabs,
  dateTime,
  number,
  pickTab,
  type AdminTableColumn,
} from "@/components/admin-ui";
import { PayLoadError } from "../tallaby-pay.chunks";
import { loadTallabyPayKyc } from "../tallaby-pay.data";
import { RejectKycAction, VerifyKycButton } from "./kyc.client";

export const metadata = { title: "Identity checks" };
export const instant = true;

const VIEWS = ["submitted", "reviewed"] as const;
type View = (typeof VIEWS)[number];

interface PageProps {
  searchParams: Promise<{ view?: string }>;
}

/**
 * Identity checks before the first withdrawal (owner Q6): the account's legal
 * name and national ID or commercial register. Every payout destination must
 * be in this name.
 */
export default function TallabyPayKycPage({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TallabyPayKycContent searchParams={searchParams} />
    </Suspense>
  );
}

async function TallabyPayKycContent({ searchParams }: PageProps) {
  const view = pickTab((await searchParams).view, VIEWS);
  return (
    <>
      <UrlTabs
        baseHref="/tallaby-pay/kyc"
        param="view"
        active={view}
        tabs={[
          { key: "submitted", label: "To review" },
          { key: "reviewed", label: "Reviewed (latest 100)" },
        ]}
      />
      <Suspense key={view} fallback={<PageSkeleton />}>
        <KycList view={view} />
      </Suspense>
    </>
  );
}

async function KycList({ view }: { view: View }) {
  const result = await loadTallabyPayKyc(view);
  if (!result.data) return <PayLoadError error={result.error} />;
  const rows = result.data;
  if (view === "reviewed") return <ReviewedTable rows={rows} />;
  if (rows.length === 0) {
    return (
      <Panel>
        <EmptyState title="No identity is waiting for review." />
      </Panel>
    );
  }
  return (
    <ReviewGrid>
      {rows.map((row) => (
        <ReviewCard
          key={row.sellerId}
          title={<NameLink href={`/sellers/${row.sellerId}`} name={row.sellerName} />}
          subtitle={
            <>
              {row.sellerEmail && <span className="block truncate">{row.sellerEmail}</span>}
              Sent {dateTime(row.submittedAt)}
            </>
          }
          facts={[
            { label: "Legal name", value: <span className="font-medium">{row.legalName}</span> },
            { label: idLabel(row), value: <span className="font-mono">{row.idNumber}</span> },
            ...(row.openPayouts > 0 ? [{ label: "Withdrawals", value: <OpenPayouts count={row.openPayouts} /> }] : []),
          ]}
          actions={
            <>
              <VerifyKycButton sellerId={row.sellerId} />
              <RejectKycAction sellerId={row.sellerId} sellerName={row.sellerName} legalName={row.legalName} />
            </>
          }
        />
      ))}
    </ReviewGrid>
  );
}

const idLabel = (row: TallabyPayAdminKycRow) => (row.idType === "national_id" ? "National ID" : "Commercial register");

function OpenPayouts({ count }: { count: number }) {
  return (
    <Link href="/tallaby-pay/payouts" className="text-primary-ink hover:underline">
      {number(count)} waiting
    </Link>
  );
}

const COLUMNS: AdminTableColumn[] = [
  { id: "seller", header: "Seller" },
  { id: "legalName", header: "Legal name" },
  { id: "id", header: "ID" },
  { id: "status", header: "Status" },
  { id: "sent", header: "Sent" },
  { id: "actions", header: "", align: "end" },
];

function ReviewedTable({ rows }: { rows: TallabyPayAdminKycRow[] }) {
  return (
    <Panel>
      <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={COLUMNS}
          emptyMessage="No identity was reviewed yet."
          rows={rows.map((row) => ({
            id: row.sellerId,
            cells: {
              seller: (
                <div className="min-w-0 sm:max-w-[240px]">
                  <NameLink href={`/sellers/${row.sellerId}`} name={row.sellerName} className="font-medium" />
                  {row.sellerEmail && <span className="block truncate text-xs text-muted-foreground">{row.sellerEmail}</span>}
                  {row.openPayouts > 0 && (
                    <span className="block text-xs">
                      Withdrawals: <OpenPayouts count={row.openPayouts} />
                    </span>
                  )}
                </div>
              ),
              legalName: (
                <span dir="auto" className="block text-left whitespace-normal sm:max-w-[220px]">
                  {row.legalName}
                </span>
              ),
              id: (
                <>
                  <span className="block text-xs text-muted-foreground">{idLabel(row)}</span>
                  <span className="font-mono">{row.idNumber}</span>
                </>
              ),
              status: (
                <>
                  <StatusBadge kind="request" status={row.status} />
                  {row.rejectionReason && (
                    <span dir="auto" className="mt-1 block text-left text-xs whitespace-normal text-muted-foreground sm:max-w-[240px]">
                      {row.rejectionReason}
                    </span>
                  )}
                </>
              ),
              sent: <span className="whitespace-nowrap">{dateTime(row.submittedAt)}</span>,
              actions: row.status !== "rejected" && (
                <RejectKycAction sellerId={row.sellerId} sellerName={row.sellerName} legalName={row.legalName} revoke />
              ),
            },
          }))}
        />
      </PanelBody>
    </Panel>
  );
}
