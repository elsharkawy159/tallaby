import { Suspense } from "react";
import Link from "next/link";
import { TODO_TYPES, pageCount, parseAdminListParams, todoTotal, type TodoItem, type TodoType } from "@workspace/lib/admin";
import { Button } from "@workspace/ui/components/button";
import {
  AdminPage,
  AdminTable,
  EmptyState,
  LoadError,
  PageSkeleton,
  Panel,
  PanelBody,
  Pill,
  UrlTabs,
  ago,
  dateTime,
  pickTab,
  type AdminTableColumn,
} from "@/components/admin-ui";
import { AdminPager, buildHref } from "../_components/admin-pager";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { SINCE_LABELS, TODO_LABELS, TODO_PAGE_SIZE, TODO_TABS, describeTodo, todoHref } from "./todo.lib";
import { getTodoCounts, getTodoPage } from "./todo.server";

export const metadata = pageMetadata("/todo");
export const instant = true;

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const COLUMNS: AdminTableColumn[] = [
  { id: "what", header: "What" },
  { id: "who", header: "Who" },
  { id: "since", header: "Waiting" },
  { id: "open", header: "", align: "end" },
];

/** Everything waiting on the team, oldest first (F-156d). It only links: each item is handled on its own page. */
export default function TodoPage({ searchParams }: PageProps) {
  return (
    <AdminPage title={menuPage("/todo").title} description="Everything waiting on the team, oldest first. Each button opens the page that handles it.">
      <Suspense fallback={<PageSkeleton />}>
        <TodoContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function TodoContent({ searchParams }: PageProps) {
  const params = await searchParams;
  const active = pickTab(params.type, ["all", ...TODO_TABS.map((tab) => tab.key)]);
  const { page: wanted } = parseAdminListParams(params);
  const counts = await getTodoCounts();
  // A tab with nothing waiting is left out, except the open one.
  const tabs = TODO_TABS.map((tab) => ({ key: tab.key, label: tab.label, count: todoTotal(counts, tab.types) }));

  return (
    <>
      <UrlTabs
        baseHref="/todo"
        param="type"
        active={active}
        tabs={[{ key: "all", label: "All", count: todoTotal(counts) }, ...tabs.filter((tab) => tab.count > 0 || tab.key === active)]}
      />
      <Suspense key={`${active}-${wanted}`} fallback={<PageSkeleton />}>
        <TodoList active={active} types={TODO_TABS.find((tab) => tab.key === active)?.types ?? TODO_TYPES} page={wanted} />
      </Suspense>
    </>
  );
}

async function TodoList({ active, types, page: wanted }: { active: string; types: readonly TodoType[]; page: number }) {
  const { rows, total, page, failed } = await getTodoPage(types, wanted);
  return (
    <>
      {failed.length > 0 && (
        <LoadError message={`Could not load: ${failed.map((type) => TODO_LABELS[type].toLowerCase()).join(", ")}. Everything else is shown.`} />
      )}
      {rows.length === 0 && failed.length === 0 && (
        <Panel>
          <EmptyState title="Nothing is waiting." />
        </Panel>
      )}
      {rows.length > 0 && (
        <Panel>
          <PanelBody className="px-2 pt-2 sm:px-2">
            <AdminTable columns={COLUMNS} rows={rows.map((item) => ({ id: `${item.type}:${item.id}`, cells: cells(item) }))} />
            <AdminPager
              page={page}
              pages={pageCount(total, TODO_PAGE_SIZE)}
              href={(to) => buildHref("/todo", { type: active === "all" ? null : active, page: to > 1 ? to : null })}
            />
          </PanelBody>
        </Panel>
      )}
    </>
  );
}

function cells(item: TodoItem) {
  const what = describeTodo(item);
  const sinceLabel = SINCE_LABELS[item.type];
  return {
    what: (
      <div className="flex min-w-0 flex-col items-start gap-1 sm:max-w-[420px]">
        <Pill>{TODO_LABELS[item.type]}</Pill>
        <span className="block w-full truncate font-medium" title={what}>
          {what}
        </span>
      </div>
    ),
    who: <Who item={item} />,
    since: (
      <span className="whitespace-nowrap" title={dateTime(item.since)}>
        {sinceLabel && <small className="block text-xs text-muted-foreground">{sinceLabel}</small>}
        {ago(item.since)}
      </span>
    ),
    open: (
      <Button asChild size="sm" variant="outline">
        <Link href={todoHref(item)}>Review</Link>
      </Button>
    ),
  };
}

/** The seller and the store it is about, linked; a freelancer, a partner with no store or a gone account is only a name. */
function Who({ item }: { item: TodoItem }) {
  const other = item.data.email ?? item.data.partner ?? item.data.employee ?? (item.type === "freelancer_service" ? item.data.freelancer : null);
  if (!item.sellerId && !item.storeId) return <span className="block truncate sm:max-w-[240px]">{typeof other === "string" ? other : "—"}</span>;
  return (
    <div className="min-w-0 sm:max-w-[240px]">
      {item.sellerId && (
        <Link href={`/sellers/${item.sellerId}`} className="block truncate hover:text-primary-ink hover:underline" title={item.sellerName ?? undefined}>
          {item.sellerName || "Seller with no name"}
        </Link>
      )}
      {item.storeId && (
        <Link
          href={`/stores/${item.storeId}`}
          className="block truncate text-xs text-muted-foreground hover:text-primary-ink hover:underline"
          title={item.storeName ?? undefined}
        >
          {item.storeName}
        </Link>
      )}
    </div>
  );
}
