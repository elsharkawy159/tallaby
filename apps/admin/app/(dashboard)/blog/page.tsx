import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { logServerError } from "@workspace/db/log";
import { firstParam } from "@workspace/lib/admin";
import { listPlatformBlogPostsForAdmin, type AdminPlatformBlogRow } from "@workspace/lib/admin/server";
import { PLATFORM_BLOG_BUCKET, platformPostLocales, platformPostState } from "@workspace/lib/platform-blog";
import { getPublicUrl } from "@workspace/ui/lib/utils";
import {
  AdminPage,
  AdminTable,
  ConfirmAction,
  FilterBar,
  LoadError,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  StatusBadge,
  dateTime,
  number,
  statusMeta,
  type AdminTableColumn,
  type AdminTableRow,
} from "@/components/admin-ui";
import { RemoteImage } from "@/components/media/remote-image";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { POST_STATES, filterPosts } from "./blog.lib";
import { deleteBlogPostAction } from "./blog.server";

export const metadata = pageMetadata("/blog");
export const instant = true;

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * The tallaby.com blog (0073): platform posts shown on /blog of the marketing
 * site, separate from store blogs. Not cached: admins need their drafts at once.
 */
export default function BlogPostsPage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title={menuPage("/blog").title}
      description="Posts on the tallaby.com blog. A post can have Arabic and English text; a language without a title is not shown in that language. Sellers manage their own store blogs."
      actions={
        <Button asChild size="sm">
          <Link href="/blog/new">
            <Plus aria-hidden /> New post
          </Link>
        </Button>
      }
    >
      <Suspense fallback={<PageSkeleton />}>
        <BlogPostsList searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

const COLUMNS: AdminTableColumn[] = [
  { id: "post", header: "Post", sortable: true },
  { id: "status", header: "Status", sortable: true },
  { id: "category", header: "Category", sortable: true, className: "capitalize" },
  { id: "languages", header: "Languages" },
  { id: "publishedAt", header: "Publish date", sortable: true, descFirst: true },
  { id: "actions", header: "", align: "end" },
];

/** URL params: `q` (title or address) and `status`. */
async function BlogPostsList({ searchParams }: PageProps) {
  const params = await searchParams;
  await getCurrentAdminUser();
  let posts: AdminPlatformBlogRow[];
  try {
    posts = await listPlatformBlogPostsForAdmin();
  } catch (error) {
    logServerError("admin", "blog list failed", {}, error);
    return <LoadError message="Posts could not be loaded. The blog needs migration 0073." />;
  }
  const rows = filterPosts(posts, { q: firstParam(params.q), status: firstParam(params.status) });
  // The marketing site (apps/ecommerce); NEXT_PUBLIC_SITE_URL here is the admin app itself.
  const siteUrl = process.env.ECOMMERCE_URL?.replace(/\/$/, "");

  return (
    <>
      <FilterBar
        search={{ param: "q", placeholder: "Title or address" }}
        filters={[
          {
            id: "status",
            title: "Status",
            type: "select",
            options: POST_STATES.map((value) => ({ value, label: statusMeta("post", value).label })),
          },
        ]}
      />
      <Panel>
        <PanelHeader title={`${number(rows.length)} ${rows.length === 1 ? "post" : "posts"}`} />
        <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={COLUMNS}
            emptyMessage={
              posts.length ? "No posts match these filters." : "No posts yet. While the blog is empty, tallaby.com shows its built-in sample posts."
            }
            rows={rows.map((row) => postRow(row, siteUrl))}
          />
        </PanelBody>
      </Panel>
    </>
  );
}

function postRow(row: AdminPlatformBlogRow, siteUrl: string | undefined): AdminTableRow {
  const state = platformPostState(row.status, row.publishedAt);
  const locales = platformPostLocales(row);
  const cover = row.coverImage ? getPublicUrl(row.coverImage, PLATFORM_BLOG_BUCKET) : "";
  const title = row.titleEn || row.titleAr || "Untitled";
  return {
    id: row.id,
    sortValues: { post: title, status: statusMeta("post", state).label, publishedAt: row.publishedAt },
    cells: {
      post: (
        <div className="flex items-center gap-3">
          {cover ? (
            <RemoteImage src={cover} alt="" width={64} height={40} className="h-10 w-16 shrink-0 rounded border object-cover" />
          ) : (
            <div className="h-10 w-16 shrink-0 rounded border bg-muted" />
          )}
          <div className="min-w-0 sm:max-w-80">
            <Link href={`/blog/${row.id}`} title={title} className="block truncate font-medium hover:underline">
              {title}
            </Link>
            {row.titleAr && row.titleEn && (
              <span className="block truncate text-xs text-muted-foreground" title={row.titleAr}>
                {row.titleAr}
              </span>
            )}
            <span className="block truncate font-mono text-xs text-muted-foreground" title={row.slug}>
              /{row.slug}
            </span>
          </div>
        </div>
      ),
      status: <StatusBadge kind="post" status={state} />,
      category: row.category,
      languages: locales.length ? (
        <span className="inline-flex gap-1">
          {locales.map((locale) => (
            <Pill key={locale}>{locale.toUpperCase()}</Pill>
          ))}
        </span>
      ) : (
        "—"
      ),
      publishedAt: <span className="whitespace-nowrap text-muted-foreground">{dateTime(row.publishedAt)}</span>,
      actions: (
        <div className="flex flex-wrap justify-end gap-2">
          {siteUrl && state === "published" && (
            <Button asChild variant="soft" size="sm">
              <a href={`${siteUrl}/${locales[0] ?? "ar"}/blog/${row.slug}`} target="_blank" rel="noreferrer">
                View
              </a>
            </Button>
          )}
          <Button asChild variant="outline" size="sm">
            <Link href={`/blog/${row.id}`}>Edit</Link>
          </Button>
          <ConfirmAction
            label="Delete"
            title="Delete this post?"
            description="The post is removed from tallaby.com for good."
            confirmLabel="Delete"
            confirm
            destructive
            payload={{ id: row.id }}
            action={deleteBlogPostAction}
          />
        </div>
      ),
    },
  };
}
