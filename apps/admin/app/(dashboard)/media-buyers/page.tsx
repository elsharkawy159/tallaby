import { Suspense } from "react";
import { logServerError } from "@workspace/db/log";
import {
  listMediaBuyerReports,
  listMediaBuyersAdmin,
  type AdminMediaBuyerReportRow,
  type AdminMediaBuyerRow,
} from "@workspace/lib/admin/server";
import { SocialIcon } from "@workspace/store-sections/social-icon";
import {
  AdminPage,
  EmptyState,
  LoadError,
  NoAccess,
  NameLink,
  PageSkeleton,
  Panel,
  Pill,
  ReviewCard,
  ReviewGrid,
  StatusBadge,
  UrlTabs,
  dateTime,
  pickTab,
} from "@/components/admin-ui";
import { checkAdminPermission } from "@/lib/auth/admin-auth";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { getTodoCounts } from "../todo/todo.server";
import { MediaBuyerActions, MediaBuyerReportActions } from "./media-buyer-actions.client";
import {
  CHARGE_LABELS,
  LINK_LABELS,
  PLATFORM_LABELS,
  TABS,
  TAB_LABELS,
  isHttpsLink,
  photoUrl,
  type MediaBuyersTab,
} from "./media-buyers.lib";

export const metadata = pageMetadata("/media-buyers");
export const instant = true;

interface PageProps {
  searchParams: Promise<{ tab?: string }>;
}

/**
 * Media buyers directory review (ROADMAP.md F-151, 0215). Approve or reject a
 * profile (a reason is required to reject and the buyer is emailed), pause an
 * approved one, and work through seller reports.
 */
export default function MediaBuyersPage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title={menuPage("/media-buyers").title}
      description="Profiles sent to the directory on tallaby.com. Only approved profiles are shown to visitors. Approve and reject email the buyer; pause does not."
    >
      <Suspense fallback={<PageSkeleton />}>
        <MediaBuyersContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

/** URL param: `tab` (approved | paused | rejected | reports; the pending profiles without it). */
async function MediaBuyersContent({ searchParams }: PageProps) {
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  const tab = pickTab((await searchParams).tab, TABS);
  const counts = await getTodoCounts();
  const waiting: Partial<Record<MediaBuyersTab, number>> = {
    pending: counts.media_buyer ?? 0,
    reports: counts.media_buyer_report ?? 0,
  };
  return (
    <>
      <UrlTabs
        baseHref="/media-buyers"
        active={tab}
        tabs={TABS.map((key) => ({ key, label: TAB_LABELS[key], count: waiting[key] }))}
      />
      <Suspense key={tab} fallback={<PageSkeleton />}>
        {tab === "reports" ? <ReportsList /> : <ProfilesList status={tab} />}
      </Suspense>
    </>
  );
}

function Empty({ title }: { title: string }) {
  return (
    <Panel>
      <EmptyState title={title} />
    </Panel>
  );
}

/* ── Profiles ──────────────────────────────────────────────────────────── */

async function ProfilesList({ status }: { status: Exclude<MediaBuyersTab, "reports"> }) {
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  let rows: AdminMediaBuyerRow[];
  try {
    rows = await listMediaBuyersAdmin(status);
  } catch (error) {
    logServerError("admin", "media buyer list failed", { status }, error);
    return <LoadError message="The media buyers could not be loaded." />;
  }
  if (rows.length === 0) return <Empty title={status === "pending" ? "No profile is waiting for review." : "No profiles here."} />;
  return (
    <ReviewGrid className="xl:grid-cols-2">
      {rows.map((row) => (
        <ProfileCard key={row.userId} row={row} />
      ))}
    </ReviewGrid>
  );
}

function ProfileCard({ row }: { row: AdminMediaBuyerRow }) {
  const photo = photoUrl(row.photoPath);
  const links = Object.entries(row.links).filter((entry): entry is [string, string] => Boolean(entry[1]));
  const years = `${row.yearsExperience} ${row.yearsExperience === 1 ? "year" : "years"}`;
  return (
    <ReviewCard
      title={
        <span className="flex items-center gap-3">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- small admin thumbnail from the public bucket
            <img src={photo} alt="" width={56} height={56} className="size-14 shrink-0 rounded-full border object-cover" />
          ) : (
            <span className="flex size-14 shrink-0 items-center justify-center rounded-full border text-center text-[10px] font-normal text-muted-foreground">
              No photo
            </span>
          )}
          <span className="min-w-0">
            <NameLink name={row.displayName} />
            <span className="mt-1 flex flex-wrap gap-1">
              <StatusBadge kind="request" status={row.status} />
              {row.status === "paused" && row.pausedBy && <Pill>Paused by {row.pausedBy}</Pill>}
              {row.openReports > 0 && (
                <Pill tone="danger">
                  {row.openReports} open {row.openReports === 1 ? "report" : "reports"}
                </Pill>
              )}
            </span>
          </span>
        </span>
      }
      facts={[
        { label: "Experience", value: years },
        { label: "Charges", value: CHARGE_LABELS[row.chargeModel] },
        { label: "Runs ads on", value: row.platforms.map((platform) => PLATFORM_LABELS[platform] ?? platform).join(", ") || "No platforms" },
        {
          label: "Email",
          value: (
            <a className="text-primary-ink hover:underline" href={`mailto:${row.email}`}>
              {row.email}
            </a>
          ),
        },
        { label: "Phone", value: <span dir="ltr">{row.phone}</span> },
        ...(row.status === "rejected" && row.rejectReason ? [{ label: "Reject reason", value: row.rejectReason }] : []),
        { label: "Sent", value: dateTime(row.createdAt) },
        ...(row.reviewedByEmail ? [{ label: "Last reviewed by", value: row.reviewedByEmail }] : []),
      ]}
      actions={<MediaBuyerActions userId={row.userId} name={row.displayName} status={row.status} />}
    >
      <p className="text-left text-sm whitespace-pre-line [overflow-wrap:anywhere]" dir="auto">
        {row.about}
      </p>
      {links.length > 0 && (
        <ul className="space-y-1 text-sm">
          {links.map(([key, value]) => (
            <li key={key} className="flex min-w-0 items-center gap-1.5">
              <SocialIcon platform={key} className="size-4 shrink-0" />
              <span className="shrink-0 text-muted-foreground">{LINK_LABELS[key] ?? key}</span>
              {isHttpsLink(value) ? (
                <a className="min-w-0 truncate text-primary-ink hover:underline" dir="ltr" title={value} href={value} target="_blank" rel="noopener noreferrer nofollow">
                  {value}
                </a>
              ) : (
                <span className="min-w-0 truncate" dir="auto" title={value}>
                  {value}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </ReviewCard>
  );
}

/* ── Reports ───────────────────────────────────────────────────────────── */

async function ReportsList() {
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  let rows: AdminMediaBuyerReportRow[];
  try {
    rows = await listMediaBuyerReports("open");
  } catch (error) {
    logServerError("admin", "media buyer reports failed", {}, error);
    return <LoadError message="The reports could not be loaded." />;
  }
  if (rows.length === 0) return <Empty title="No open reports." />;
  return (
    <ReviewGrid>
      {rows.map((row) => (
        <ReviewCard
          key={row.id}
          title={<NameLink name={row.buyerName} />}
          subtitle={`Reported ${dateTime(row.createdAt)}`}
          aside={<StatusBadge kind="request" status={row.buyerStatus} />}
          facts={[{ label: "Reported by", value: <NameLink href={`/sellers/${row.sellerId}`} name={row.sellerName ?? "Unknown seller"} /> }]}
          actions={
            <MediaBuyerReportActions reportId={row.id} buyerUserId={row.buyerUserId} buyerName={row.buyerName} buyerStatus={row.buyerStatus} />
          }
        >
          <p className="text-left text-sm whitespace-pre-line [overflow-wrap:anywhere]" dir="auto">
            {row.reason}
          </p>
        </ReviewCard>
      ))}
    </ReviewGrid>
  );
}
