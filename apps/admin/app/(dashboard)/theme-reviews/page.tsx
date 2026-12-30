import { Suspense } from "react";
import { Star } from "lucide-react";
import { logServerError } from "@workspace/db/log";
import { listThemeReviewsForAdmin, type AdminThemeReview } from "@workspace/lib/admin/server";
import { THEME_REVIEW_STARS, THEME_REVIEW_STATUSES, type ThemeReviewStatus } from "@workspace/lib/theme-reviews";
import { getStoredTemplate } from "@workspace/store-sections/templates";
import { AdminPage, EmptyState, LoadError, NameLink, NoAccess, PageSkeleton, Panel, ReviewCard, ReviewGrid, UrlTabs, dateTime, pickTab } from "@/components/admin-ui";
import { checkAdminPermission } from "@/lib/auth/admin-auth";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { ThemeReviewForm } from "./theme-reviews.client";

export const metadata = pageMetadata("/theme-reviews");
export const instant = true;

interface PageProps {
  searchParams: Promise<{ status?: string }>;
}

const LABELS: Record<ThemeReviewStatus, string> = { pending: "Waiting", published: "Published", hidden: "Hidden" };

/** What sellers wrote about themes (ROADMAP.md F-122f, 0240). Nothing is public before it is published here. */
export default function ThemeReviewsPage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title={menuPage("/theme-reviews").title}
      description="Reviews of themes from sellers whose store published the theme. Published ones show on themes.tallaby.com with the store's name. Don't publish reviews from our own or test stores."
    >
      <Suspense fallback={<PageSkeleton />}>
        <ThemeReviewsContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

/** URL param: `status` (the waiting ones without it). */
async function ThemeReviewsContent({ searchParams }: PageProps) {
  const status = pickTab((await searchParams).status, THEME_REVIEW_STATUSES);
  return (
    <>
      <UrlTabs baseHref="/theme-reviews" param="status" active={status} tabs={THEME_REVIEW_STATUSES.map((key) => ({ key, label: LABELS[key] }))} />
      <Suspense key={status} fallback={<PageSkeleton />}>
        <ThemeReviewsList status={status} />
      </Suspense>
    </>
  );
}

async function ThemeReviewsList({ status }: { status: ThemeReviewStatus }) {
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  let rows: AdminThemeReview[];
  try {
    rows = await listThemeReviewsForAdmin(status);
  } catch (error) {
    logServerError("admin", "theme review list failed", { status }, error);
    return <LoadError message="The theme reviews could not be loaded." />;
  }
  if (rows.length === 0) {
    return (
      <Panel>
        <EmptyState title={status === "pending" ? "No theme review is waiting." : "No reviews here."} />
      </Panel>
    );
  }
  return (
    <ReviewGrid>
      {rows.map((row) => (
        <ReviewCard
          key={row.id}
          title={getStoredTemplate(row.themeKey)?.name.en ?? row.themeKey}
          subtitle={`Written ${dateTime(row.writtenAt)}`}
          aside={
            <span role="img" aria-label={`${row.rating} of 5 stars`} className="flex gap-0.5">
              {THEME_REVIEW_STARS.map((star) => (
                <Star key={star} aria-hidden className={star <= row.rating ? "size-4 fill-primary text-primary" : "size-4 text-muted-foreground/40"} />
              ))}
            </span>
          }
          facts={[
            { label: "Store", value: <NameLink href={`/stores/${row.storeId}`} name={row.storeName} /> },
            { label: "Seller", value: <NameLink href={`/sellers/${row.sellerId}`} name={row.sellerName ?? "Seller"} /> },
          ]}
          // Remounted when the seller edits the text, so an old answer isn't kept in the box.
          actions={<ThemeReviewForm key={row.writtenAt} reviewId={row.id} status={row.status} reply={row.reply} writtenAt={row.writtenAt} />}
        >
          <p dir="auto" className="text-sm whitespace-pre-line [overflow-wrap:anywhere]">
            {row.body}
          </p>
        </ReviewCard>
      ))}
    </ReviewGrid>
  );
}
