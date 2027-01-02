import { Suspense } from "react";
import Link from "next/link";
import { logServerError } from "@workspace/db/log";
import type { IdentitySource, IdType } from "@workspace/lib/identity";
import { listIdentityChecks, type AdminIdentityCheck } from "@workspace/lib/identity/server";
import {
  AdminPage,
  AdminTable,
  EmptyState,
  LoadError,
  NameLink,
  NoAccess,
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
import { checkAdminPermission, getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { OwnAccountNote } from "../referrals/referrals.client";
import { PhotosButton, RejectIdentityAction, VerifyIdentityAction } from "./identity-checks.client";

export const metadata = pageMetadata("/identity-checks");
export const instant = true;

const VIEWS = ["submitted", "reviewed"] as const;
type View = (typeof VIEWS)[number];

interface PageProps {
  searchParams: Promise<{ view?: string }>;
}

/** The IDs partners, sellers and freelancers sent (F-217). Never cached: personal data. */
export default function IdentityChecksPage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title={menuPage("/identity-checks").title}
      description="One check covers Partners, Tallaby Pay and Talent. Compare the name with the photos, and type the ID number you read. Photos of a refused ID are deleted after 30 days."
    >
      <Suspense fallback={<PageSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function Content({ searchParams }: PageProps) {
  const view = pickTab((await searchParams).view, VIEWS);
  return (
    <>
      <UrlTabs
        baseHref="/identity-checks"
        param="view"
        active={view}
        tabs={[
          { key: "submitted", label: "To review" },
          { key: "reviewed", label: "Reviewed (latest 100)" },
        ]}
      />
      <Suspense key={view} fallback={<PageSkeleton />}>
        <Checks view={view} />
      </Suspense>
    </>
  );
}

async function Checks({ view }: { view: View }) {
  const { id: adminId } = await getCurrentAdminUser();
  // Names and ID numbers: only for who may decide on them.
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  let rows: AdminIdentityCheck[];
  try {
    rows = await listIdentityChecks(view);
  } catch (error) {
    logServerError("identity", "admin list failed", { view }, error);
    return <LoadError message="The ID checks could not be loaded." />;
  }
  return view === "submitted" ? <Waiting rows={rows} adminId={adminId} /> : <Reviewed rows={rows} adminId={adminId} />;
}

const SOURCES: Record<IdentitySource, { label: string; href: (id: string) => string | null; payouts: string }> = {
  partners: { label: "Partners", href: (id) => `/referrals/${id}`, payouts: "/referrals?view=requests" },
  tallaby_pay: { label: "Tallaby Pay", href: (id) => `/sellers/${id}`, payouts: "/tallaby-pay/payouts" },
  talent: { label: "Talent", href: () => null, payouts: "/referrals?view=requests" },
};
const ID_LABELS: Record<IdType, string> = { national_id: "National ID", passport: "Passport", commercial_register: "Commercial register" };

function Person({ row }: { row: AdminIdentityCheck }) {
  const href = SOURCES[row.source].href(row.userId);
  return href ? <NameLink href={href} name={row.name} /> : <bdi>{row.name}</bdi>;
}

const OpenPayouts = ({ row }: { row: AdminIdentityCheck }) => (
  <Link href={SOURCES[row.source].payouts} className="text-primary-ink hover:underline">
    {number(row.openPayouts)} waiting
  </Link>
);

const sameIdNote = (count: number) => (count === 1 ? "Another account uses this ID number." : `${number(count)} other accounts use this ID number.`);

function Waiting({ rows, adminId }: { rows: AdminIdentityCheck[]; adminId: string }) {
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
          // An ID sent again is a new card: an open box never moves to it.
          key={`${row.id}:${row.submittedAt}`}
          title={<Person row={row} />}
          subtitle={
            <>
              {row.email && <span className="block truncate">{row.email}</span>}
              Sent {dateTime(row.submittedAt)}
            </>
          }
          facts={[
            { label: "From", value: SOURCES[row.source].label },
            { label: "Legal name", value: <span className="font-medium">{row.legalName}</span> },
            { label: ID_LABELS[row.idType], value: row.idNumber ? <span className="font-mono">{row.idNumber}</span> : "Photos" },
            ...(row.openPayouts > 0 ? [{ label: "Withdrawals", value: <OpenPayouts row={row} /> }] : []),
          ]}
          warning={row.sameId > 0 && sameIdNote(row.sameId)}
          actions={
            row.userId === adminId ? (
              <OwnAccountNote />
            ) : (
              <>
                <VerifyIdentityAction check={row} />
                <RejectIdentityAction check={{ ...row, status: "submitted" }} />
              </>
            )
          }
        />
      ))}
    </ReviewGrid>
  );
}

const COLUMNS: AdminTableColumn[] = [
  { id: "person", header: "Person" },
  { id: "legalName", header: "Legal name" },
  { id: "id", header: "ID" },
  { id: "status", header: "Status" },
  { id: "reviewed", header: "Reviewed" },
  { id: "actions", header: "", align: "end" },
];

function Reviewed({ rows, adminId }: { rows: AdminIdentityCheck[]; adminId: string }) {
  return (
    <Panel>
      <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={COLUMNS}
          emptyMessage="No ID was reviewed yet."
          rows={rows.map((row) => ({
            id: row.id,
            cells: {
              person: (
                <div className="min-w-0 sm:max-w-[240px]">
                  <span className="font-medium">
                    <Person row={row} />
                  </span>
                  {row.email && <span className="block truncate text-xs text-muted-foreground">{row.email}</span>}
                  <span className="block text-xs text-muted-foreground">{SOURCES[row.source].label}</span>
                  {row.openPayouts > 0 && (
                    <span className="block text-xs">
                      Withdrawals: <OpenPayouts row={row} />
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
                  <span className="block text-xs text-muted-foreground">{ID_LABELS[row.idType]}</span>
                  <span className="font-mono">{row.idNumber ?? "—"}</span>
                  {row.sameId > 0 && <span className="block text-xs whitespace-normal text-destructive-foreground sm:max-w-[200px]">{sameIdNote(row.sameId)}</span>}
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
              reviewed: <span className="whitespace-nowrap">{dateTime(row.reviewedAt)}</span>,
              actions: (
                <div className="flex justify-end gap-2">
                  {row.hasPhotos && <PhotosButton checkId={row.id} legalName={row.legalName} />}
                  {row.status === "verified" && row.userId !== adminId && <RejectIdentityAction check={{ ...row, status: "verified" }} />}
                </div>
              ),
            },
          }))}
        />
      </PanelBody>
    </Panel>
  );
}
