import { Suspense } from "react";
import Link from "next/link";
import { logServerError } from "@workspace/db/log";
import { INTEGRATION_STATUSES, pageCount, parseAdminListParams, pickEnum } from "@workspace/lib/admin";
import { listIntegrationsForAdmin, type AdminIntegrationListInput } from "@workspace/lib/admin/server";
import { INTEGRATION_PROVIDERS } from "@workspace/lib/integrations";
import {
  AdminPage,
  AdminTable,
  FilterBar,
  LoadError,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  StatCard,
  StatGrid,
  UrlTabs,
  dateTime,
  number,
  pickTab,
  statusMeta,
  type AdminTableColumn,
  type DataTableFilter,
} from "@/components/admin-ui";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { AdminPager, buildHref } from "../_components/admin-pager";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { PROVIDER_LABELS } from "../stores/stores.lib";
import { IntegrationsTable } from "./integrations-table";
import { getCachedIntegrationSummary } from "./integrations.data";

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const TABS = ["overview", "connections", "errors"] as const;

export const metadata = pageMetadata("/integrations");
export const instant = true;

/** Store apps across all sellers (docs/admin-saas.md §3.5). */
export default function IntegrationsPage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title={menuPage("/integrations").title}
      description="Tracking, export and import apps that sellers connected to their stores. Only public ids are shown; keys and passwords stay encrypted."
    >
      <Suspense fallback={<PageSkeleton />}>
        <IntegrationsContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

/** URL params: `tab`, `q`, `provider`, `status` (connections only), `page`. */
async function IntegrationsContent({ searchParams }: PageProps) {
  const params = await searchParams;
  const tab = pickTab(params.tab, TABS);
  await getCurrentAdminUser();

  return (
    <>
      <UrlTabs
        baseHref="/integrations"
        active={tab}
        tabs={[
          { key: "overview", label: "Overview" },
          { key: "connections", label: "Connections" },
          { key: "errors", label: "Errors" },
        ]}
      />
      {tab === "overview" ? (
        <Suspense fallback={<PageSkeleton />}>
          <Overview />
        </Suspense>
      ) : (
        <Connections params={params} errorsOnly={tab === "errors"} />
      )}
    </>
  );
}

const OVERVIEW_COLUMNS: AdminTableColumn[] = [
  { id: "app", header: "App", sortable: true },
  { id: "category", header: "Kind", sortable: true, className: "capitalize" },
  { id: "connected", header: "Connected", sortable: true, descFirst: true, align: "end" },
  { id: "errors", header: "Errors", sortable: true, descFirst: true, align: "end" },
  { id: "disconnected", header: "Disconnected", sortable: true, descFirst: true, align: "end" },
  { id: "lastError", header: "Last error", sortable: true, descFirst: true },
];

async function Overview() {
  let summary: Awaited<ReturnType<typeof getCachedIntegrationSummary>>;
  try {
    summary = await getCachedIntegrationSummary();
  } catch (error) {
    logServerError("integration", "admin summary failed", {}, error);
    return <LoadError message="The summary could not be loaded." />;
  }
  const total = (key: "connected" | "error" | "disconnected") => summary.reduce((sum, row) => sum + row[key], 0);
  return (
    <>
      <StatGrid className="sm:grid-cols-3 xl:grid-cols-3">
        <StatCard label="Connected" value={total("connected")} href={buildHref("/integrations", { tab: "connections", status: "connected" })} />
        <StatCard label="With an error" value={total("error")} href={buildHref("/integrations", { tab: "errors" })} />
        <StatCard label="Disconnected" value={total("disconnected")} href={buildHref("/integrations", { tab: "connections", status: "disconnected" })} />
      </StatGrid>
      <Panel>
        <PanelHeader title="By app" />
        <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={OVERVIEW_COLUMNS}
            emptyMessage="No apps."
            rows={summary.map((row) => {
              const label = PROVIDER_LABELS[row.provider] ?? row.provider;
              return {
                id: row.provider,
                sortValues: { app: label, category: row.category, connected: row.connected, errors: row.error, disconnected: row.disconnected, lastError: row.lastErrorAt },
                cells: {
                  app: (
                    <span className="flex flex-wrap items-center gap-2 font-medium">
                      {label}
                      {row.availability === "soon" && <Pill>Soon</Pill>}
                    </span>
                  ),
                  category: row.category,
                  connected: (
                    <Link href={buildHref("/integrations", { tab: "connections", provider: row.provider, status: "connected" })} className="hover:underline">
                      {number(row.connected)}
                    </Link>
                  ),
                  errors: (
                    <Link
                      href={buildHref("/integrations", { tab: "errors", provider: row.provider })}
                      className={row.error ? "font-semibold text-destructive-foreground hover:underline" : "hover:underline"}
                    >
                      {number(row.error)}
                    </Link>
                  ),
                  disconnected: number(row.disconnected),
                  lastError: <span className="whitespace-nowrap text-muted-foreground">{dateTime(row.lastErrorAt)}</span>,
                },
              };
            })}
          />
        </PanelBody>
      </Panel>
    </>
  );
}

const PROVIDER_FILTER: DataTableFilter = {
  id: "provider",
  title: "App",
  type: "select",
  options: INTEGRATION_PROVIDERS.map((value) => ({ value, label: PROVIDER_LABELS[value] ?? value })),
};
const STATUS_FILTER: DataTableFilter = {
  id: "status",
  title: "Status",
  type: "select",
  options: INTEGRATION_STATUSES.map((value) => ({ value, label: statusMeta("integration", value).label })),
};

function Connections({
  params,
  errorsOnly,
}: {
  params: Record<string, string | string[] | undefined>;
  errorsOnly: boolean;
}) {
  const { q, page } = parseAdminListParams(params);
  const input: AdminIntegrationListInput = {
    q,
    page,
    provider: pickEnum(params.provider, INTEGRATION_PROVIDERS),
    status: errorsOnly ? "error" : pickEnum(params.status, INTEGRATION_STATUSES),
  };
  const pageHref = (next: number) =>
    buildHref("/integrations", {
      tab: errorsOnly ? "errors" : "connections",
      q,
      provider: input.provider,
      status: errorsOnly ? null : input.status,
      page: next,
    });

  return (
    <>
      <FilterBar
        search={{ param: "q", placeholder: "Store, seller or account id" }}
        filters={errorsOnly ? [PROVIDER_FILTER] : [PROVIDER_FILTER, STATUS_FILTER]}
      />
      <Suspense key={JSON.stringify(input)} fallback={<PageSkeleton />}>
        <ConnectionsTable input={input} pageHref={pageHref} />
      </Suspense>
    </>
  );
}

async function ConnectionsTable({ input, pageHref }: { input: AdminIntegrationListInput; pageHref: (page: number) => string }) {
  let data: Awaited<ReturnType<typeof listIntegrationsForAdmin>>;
  try {
    data = await listIntegrationsForAdmin(input);
  } catch (error) {
    logServerError("integration", "admin connection list failed", {}, error);
    return <LoadError message="Integrations could not be loaded." />;
  }
  return (
    <Panel>
      <PanelHeader title={`${number(data.total)} ${data.total === 1 ? "integration" : "integrations"}`} />
      <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
        <IntegrationsTable rows={data.rows} showStore />
        <div className="px-3">
          <AdminPager page={input.page} pages={pageCount(data.total)} href={pageHref} />
        </div>
      </PanelBody>
    </Panel>
  );
}
