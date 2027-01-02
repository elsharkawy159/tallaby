import { Suspense } from "react";
import { unstable_rethrow } from "next/navigation";
import { logServerError } from "@workspace/db/log";
import { pageCount } from "@workspace/lib/admin";
import { ADMIN_PRODUCTS, ADMIN_PRODUCT_LABELS, ADMIN_TOPICS, ADMIN_TOPIC_LABELS } from "@workspace/lib/notifications";
import { ACTIVITY_KEEP_DAYS, ACTIVITY_PAGE_SIZE, listAdminActivity } from "@workspace/lib/notifications/server";
import { AdminPage, EmptyState, FilterBar, LoadError, PageSkeleton, Panel, PanelBody, PanelHeader, number } from "@/components/admin-ui";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { AdminPager, buildHref } from "../_components/admin-pager";
import { AdminPushToggle } from "../_components/layout/admin-push-toggle";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { ActivityList, MarkAllRead, ReloadOnNews } from "./notifications.client";

export const metadata = pageMetadata("/notifications");
export const instant = true;

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Everything that happens on Tallaby, as it happens (ROADMAP.md F-215). */
export default function NotificationsPage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title={menuPage("/notifications").title}
      description={`Orders, sign-ups, sign-ins, money and requests from every Tallaby product. Orders and sign-ins stay here for ${ACTIVITY_KEEP_DAYS} days.`}
      actions={<MarkAllRead />}
    >
      <Panel>
        <PanelHeader title="Alerts on this device" />
        <PanelBody>
          <AdminPushToggle />
        </PanelBody>
      </Panel>
      <Suspense fallback={<PageSkeleton />}>
        <Activity searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

const pick = <T extends string>(value: string | string[] | undefined, keys: readonly T[]): T | null => keys.find((key) => key === value) ?? null;

/** URL params: `topic`, `product`, `show=unread`, `page`. */
async function Activity({ searchParams }: PageProps) {
  await getCurrentAdminUser();
  const params = await searchParams;
  const topic = pick(params.topic, ADMIN_TOPICS);
  const product = pick(params.product, ADMIN_PRODUCTS);
  const unread = params.show === "unread";
  const page = Math.max(1, Number.parseInt(String(params.page ?? "1"), 10) || 1);
  const list = await listAdminActivity({ topic, product, unread }, page).catch((error: unknown) => {
    unstable_rethrow(error);
    logServerError("admin", "notifications load failed", { topic, product }, error);
    return null;
  });
  if (!list) return <LoadError message="The notifications could not be loaded." />;
  const filtered = Boolean(topic || product || unread);
  return (
    <>
      <FilterBar
        filters={[
          { id: "topic", type: "select", title: "About", allLabel: "Everything", options: ADMIN_TOPICS.map((value) => ({ value, label: ADMIN_TOPIC_LABELS[value] })) },
          { id: "product", type: "select", title: "Product", allLabel: "All products", options: ADMIN_PRODUCTS.map((value) => ({ value, label: ADMIN_PRODUCT_LABELS[value] })) },
          { id: "show", type: "select", title: "Show", allLabel: "Read and unread", options: [{ value: "unread", label: "Unread only" }] },
        ]}
      />
      <Panel>
        <PanelHeader
          title={`${number(list.total)} ${list.total === 1 ? "notification" : "notifications"}`}
          description={!topic && !product ? "Shopper sign-ins are left out here: choose them under About." : undefined}
        />
        <PanelBody className="px-0 pt-3 pb-0 sm:px-0">
          {list.items.length === 0 ? (
            <EmptyState title={filtered ? "Nothing matches these filters." : "Nothing has happened yet."} />
          ) : (
            <ActivityList items={list.items} />
          )}
        </PanelBody>
      </Panel>
      <AdminPager
        page={page}
        pages={pageCount(list.total, ACTIVITY_PAGE_SIZE)}
        href={(next) => buildHref("/notifications", { topic, product, show: unread ? "unread" : null, page: next })}
      />
      {page === 1 && <ReloadOnNews />}
    </>
  );
}
