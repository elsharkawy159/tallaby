import { Suspense } from "react";
import Link from "next/link";
import { Badge } from "@workspace/ui/components/badge";
import { Card, CardContent } from "@workspace/ui/components/card";
import { SocialIcon } from "@workspace/store-sections/social-icon";
import { cn } from "@workspace/ui/lib/utils";
import { listMediaBuyerReports, listMediaBuyersAdmin } from "@workspace/lib/admin/server";
import { validateAdminAccess } from "@/lib/auth/admin-auth";
import { TableSkeleton } from "../_components/skeletons/page-skeletons";
import { MediaBuyerActions, MediaBuyerReportActions } from "./media-buyer-actions.client";
import {
  CHARGE_LABELS,
  formatWhen,
  isHttpsLink,
  LINK_LABELS,
  parseTab,
  PLATFORM_LABELS,
  photoUrl,
  STATUS_LABELS,
  TAB_LABELS,
  TABS,
} from "./media-buyers.lib";
import { pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/media-buyers");
export const instant = true;

/**
 * Media buyers directory review (ROADMAP.md F-151, 0215). Approve or reject a
 * profile (a reason is required to reject and the buyer is emailed), pause an
 * approved one, and work through seller reports.
 */
export default function MediaBuyersPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Media buyers</h1>
        <p className="text-sm text-muted-foreground">
          Profiles sent to the directory on tallaby.com. Only approved profiles are shown to visitors. Approve and
          reject email the buyer; pause does not.
        </p>
      </div>
      <Suspense fallback={<TableSkeleton />}>
        <MediaBuyersContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function MediaBuyersContent({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await validateAdminAccess("canManageUsers");
  const tab = parseTab((await searchParams).tab);

  return (
    <div className="space-y-5">
      <nav className="flex flex-wrap gap-1.5" aria-label="Media buyers tabs">
        {TABS.map((key) => (
          <Link
            key={key}
            href={key === "pending" ? "/media-buyers" : `/media-buyers?tab=${key}`}
            aria-current={tab === key ? "page" : undefined}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm",
              tab === key ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground",
            )}
          >
            {TAB_LABELS[key]}
          </Link>
        ))}
      </nav>
      {tab === "reports" ? <ReportsList /> : <ProfilesList status={tab} />}
    </div>
  );
}

async function ProfilesList({ status }: { status: "pending" | "approved" | "paused" | "rejected" }) {
  const rows = await listMediaBuyersAdmin(status);
  if (rows.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">No profiles here.</CardContent>
      </Card>
    );
  }
  return (
    <div className="space-y-3">
      {rows.map((row) => {
        const photo = photoUrl(row.photoPath);
        const links = Object.entries(row.links).filter(([, value]) => Boolean(value)) as [string, string][];
        return (
          <Card key={row.userId}>
            <CardContent className="flex flex-col gap-4 py-4 sm:flex-row">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element -- small admin thumbnail from the public bucket
                <img src={photo} alt="" width={72} height={72} className="size-18 shrink-0 rounded-full border object-cover" />
              ) : (
                <div className="flex size-18 shrink-0 items-center justify-center rounded-full border text-xs text-muted-foreground">
                  No photo
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-2">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  <span dir="auto">{row.displayName}</span>
                  <Badge variant={row.status === "pending" ? "default" : "outline"}>{STATUS_LABELS[row.status]}</Badge>
                  {row.status === "paused" && row.pausedBy ? (
                    <Badge variant="outline">Paused by {row.pausedBy}</Badge>
                  ) : null}
                  {row.openReports > 0 ? <Badge variant="destructive">{row.openReports} open report(s)</Badge> : null}
                </p>
                <p className="text-sm text-muted-foreground">
                  {row.yearsExperience} year(s) · {CHARGE_LABELS[row.chargeModel]} ·{" "}
                  {row.platforms.map((p) => PLATFORM_LABELS[p] ?? p).join(", ") || "No platforms"}
                </p>
                <p className="whitespace-pre-line text-sm" dir="auto">
                  {row.about}
                </p>
                <p className="text-sm">
                  <a className="underline" href={`mailto:${row.email}`}>
                    {row.email}
                  </a>
                  {" · "}
                  <span dir="ltr">{row.phone}</span>
                </p>
                {links.length > 0 ? (
                  <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    {links.map(([key, value]) => (
                      <li key={key} className="flex items-center gap-1.5">
                        <SocialIcon platform={key} className="size-4 shrink-0" />
                        <span className="text-muted-foreground">{LINK_LABELS[key] ?? key}: </span>
                        {isHttpsLink(value) ? (
                          <a className="underline" href={value} target="_blank" rel="noopener noreferrer nofollow">
                            {value}
                          </a>
                        ) : (
                          <span dir="auto">{value}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {row.status === "rejected" && row.rejectReason ? (
                  <p className="text-sm" dir="auto">
                    <span className="text-muted-foreground">Reject reason: </span>
                    {row.rejectReason}
                  </p>
                ) : null}
                <p className="text-xs text-muted-foreground">
                  Sent {formatWhen(row.createdAt)}
                  {row.reviewedByEmail ? ` · last reviewed by ${row.reviewedByEmail}` : ""}
                </p>
                <MediaBuyerActions userId={row.userId} status={row.status} />
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

async function ReportsList() {
  const rows = await listMediaBuyerReports("open");
  if (rows.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">No open reports.</CardContent>
      </Card>
    );
  }
  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <Card key={row.id}>
          <CardContent className="space-y-2 py-4">
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-medium" dir="auto">
                {row.sellerName ?? "Unknown seller"}
              </span>
              <span className="text-muted-foreground">reported</span>
              <span className="font-medium" dir="auto">
                {row.buyerName}
              </span>
              <Badge variant="outline">{STATUS_LABELS[row.buyerStatus]}</Badge>
            </p>
            <p className="whitespace-pre-line text-sm" dir="auto">
              {row.reason}
            </p>
            <p className="text-xs text-muted-foreground">{formatWhen(row.createdAt)}</p>
            <MediaBuyerReportActions
              reportId={row.id}
              buyerUserId={row.buyerUserId}
              buyerStatus={row.buyerStatus}
              open={row.status === "open"}
            />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
