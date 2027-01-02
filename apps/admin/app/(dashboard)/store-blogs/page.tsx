import { Suspense } from "react";
import { unstable_rethrow } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { logServerError } from "@workspace/db/log";
import { ADMIN_LIST_PAGE_SIZE, firstParam, pageCount } from "@workspace/lib/admin";
import { STORE_POST_STATUSES, listStorePostsForAdmin, type AdminStorePostRow } from "@workspace/lib/admin/server";
import { storeUrl } from "@workspace/lib/storefront";
import {
  AdminPage,
  AdminTable,
  FilterBar,
  LoadError,
  NameLink,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  StatusBadge,
  dateTime,
  number,
  statusMeta,
  type AdminTableColumn,
} from "@/components/admin-ui";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { AdminPager, buildHref } from "../_components/admin-pager";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/store-blogs");
export const instant = true;

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** The blog posts of every store (ROADMAP.md F-215). tallaby.com's own posts are on /blog. */
export default function StoreBlogsPage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title={menuPage("/store-blogs").title}
      description="Posts that sellers wrote on their own stores. To take one down, open its store."
    >
      <Suspense fallback={<PageSkeleton />}>
        <Posts searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

const COLUMNS: AdminTableColumn[] = [
  { id: "title", header: "Post" },
  { id: "store", header: "Store" },
  { id: "status", header: "Status" },
  { id: "published", header: "Published" },
  { id: "created", header: "Created" },
  { id: "updated", header: "Changed" },
];

async function Posts({ searchParams }: PageProps) {
  await getCurrentAdminUser();
  const params = await searchParams;
  const q = firstParam(params.q);
  const status = STORE_POST_STATUSES.find((value) => value === firstParam(params.status)) ?? null;
  const page = Math.max(1, Number.parseInt(firstParam(params.page) ?? "1", 10) || 1);
  const list = await listStorePostsForAdmin({ q, status, page }).catch((error: unknown) => {
    unstable_rethrow(error);
    logServerError("admin", "store blogs load failed", {}, error);
    return null;
  });
  if (!list) return <LoadError message="The store blogs could not be loaded." />;
  return (
    <>
      <FilterBar
        search={{ param: "q", placeholder: "Search by title or store" }}
        filters={[
          {
            id: "status",
            type: "select",
            title: "Status",
            allLabel: "Any status",
            options: STORE_POST_STATUSES.map((value) => ({ value, label: statusMeta("post", value).label })),
          },
        ]}
      />
      <Panel>
        <PanelHeader
          title={`${number(list.total)} ${list.total === 1 ? "post" : "posts"} in ${number(list.stores)} ${list.stores === 1 ? "store" : "stores"}`}
        />
        <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={COLUMNS}
            emptyMessage={q || status ? "No post matches." : "No store has written a post yet."}
            rows={list.rows.map((row) => ({ id: row.id, cells: cells(row) }))}
          />
        </PanelBody>
      </Panel>
      <AdminPager page={page} pages={pageCount(list.total, ADMIN_LIST_PAGE_SIZE)} href={(next) => buildHref("/store-blogs", { q, status, page: next })} />
    </>
  );
}

function cells(row: AdminStorePostRow) {
  const title = row.title || row.slug;
  return {
    title: (
      <div className="min-w-0 sm:max-w-[280px]">
        {row.live ? (
          <a
            href={`${storeUrl(row.subdomain, row.domain)}/blog/${encodeURIComponent(row.slug)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex max-w-full items-center gap-1.5 font-medium hover:underline"
          >
            <bdi className="truncate">{title}</bdi>
            <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" aria-label="opens the store" />
          </a>
        ) : (
          <bdi className="block truncate font-medium">{title}</bdi>
        )}
      </div>
    ),
    store: (
      <div className="min-w-0 sm:max-w-[200px]">
        <NameLink href={`/stores/${row.storeId}`} name={row.storeName} className="font-medium" />
        <span className="block text-xs text-muted-foreground">
          <NameLink href={`/sellers/${row.sellerId}`} name={row.sellerName ?? "No name"} />
        </span>
      </div>
    ),
    status: <StatusBadge kind="post" status={row.status} />,
    published: <span className="whitespace-nowrap">{dateTime(row.publishedAt)}</span>,
    created: <span className="whitespace-nowrap">{dateTime(row.createdAt)}</span>,
    updated: <span className="whitespace-nowrap">{dateTime(row.updatedAt)}</span>,
  };
}
