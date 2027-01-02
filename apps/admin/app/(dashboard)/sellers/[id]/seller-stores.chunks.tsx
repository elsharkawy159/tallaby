import Link from "next/link";
import type { AdminStoreRow } from "@workspace/lib/admin/server";
import { AdminTable, ConfirmAction, Panel, PanelBody, PanelHeader, Pill, StatusBadge, dateTime, isolate, number } from "@/components/admin-ui";
import { storeHref } from "../../_components/entity/entity-href.lib";
import { StoreAddress } from "../../_components/entity/store-address";
import { StoreLivePill } from "../../_components/entity/store-live";
import type { StoreLive } from "../../_components/entity/store-live.lib";
import { storeAdminAction } from "./seller-admin.server";
import { StoreRevisionsButton } from "./store-revisions.client";

/** The seller's stores with why each is live or not, and view-only revisions; single-store actions are audited (P9-01). */
export function SellerStoresPanel({
  sellerId,
  stores,
  live,
}: {
  sellerId: string;
  stores: AdminStoreRow[];
  live: Map<string, StoreLive>;
}) {
  return (
    <Panel>
      <PanelHeader title={`${number(stores.length)} ${stores.length === 1 ? "store" : "stores"}`} />
      <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={[
            { id: "store", header: "Store", sortable: true },
            { id: "live", header: "Shoppers" },
            { id: "template", header: "Template", sortable: true },
            { id: "published", header: "Published", sortable: true, descFirst: true },
            { id: "revisions", header: "Revisions", sortable: true, descFirst: true },
            { id: "actions", header: "", align: "end" },
          ]}
          emptyMessage="This seller has not made a store."
          rows={stores.map((store) => {
            const state = live.get(store.id);
            const base = { sellerId, storeId: store.id };
            return {
              id: store.id,
              className: "align-top",
              sortValues: {
                store: store.name,
                template: store.templateKey,
                published: store.lastPublishedAt ? Date.parse(store.lastPublishedAt) : null,
                revisions: store.revisionCount,
              },
              cells: {
                store: (
                  <div className="max-w-[260px]">
                    <div className="flex items-center gap-1.5">
                      <Link href={storeHref(store.id)} title={store.name} className="min-w-0 truncate font-medium hover:underline">
                        {store.name}
                      </Link>
                      {store.isPrimary && <Pill className="shrink-0">Primary</Pill>}
                    </div>
                    <StoreAddress
                      subdomain={store.subdomain}
                      domain={store.customDomainStatus === "active" ? store.customDomain : null}
                      className="text-xs"
                    />
                    {store.customDomain && store.customDomainStatus !== "active" && (
                      <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                        <span className="truncate" title={store.customDomain}>{store.customDomain}</span>
                        <StatusBadge kind="domain" status={store.customDomainStatus} />
                      </div>
                    )}
                  </div>
                ),
                live: state ? (
                  <div className="flex max-w-[240px] flex-col items-start gap-1 max-sm:items-end">
                    <StoreLivePill state={state} />
                    <span className="text-xs whitespace-normal text-muted-foreground">{state.detail}</span>
                  </div>
                ) : (
                  <StatusBadge kind="site" status={store.siteStatus} />
                ),
                template: (
                  <span className="block max-w-[160px] truncate" title={store.templateKey}>
                    {store.templateKey}
                  </span>
                ),
                published: store.firstPublishedAt ? (
                  <div className="whitespace-nowrap">
                    {dateTime(store.lastPublishedAt)}
                    <div className="text-xs text-muted-foreground">First {dateTime(store.firstPublishedAt)}</div>
                  </div>
                ) : (
                  "—"
                ),
                revisions: <StoreRevisionsButton storeName={store.name} total={store.revisionCount} revisions={store.revisions} />,
                actions: (
                  <div className="flex flex-wrap justify-end gap-2">
                    {store.siteStatus === "published" && store.status === "active" && (
                      <ConfirmAction
                        label="Unpublish site"
                        title={`Unpublish ${isolate(store.name)}?`}
                        description={`${store.host} goes offline: visitors see a "store unavailable" page and it takes no orders. Drafts are kept and the seller can publish again.`}
                        confirmLabel="Unpublish"
                        confirm
                        destructive
                        payload={{ ...base, action: "unpublish_store" }}
                        action={storeAdminAction}
                      />
                    )}
                    {store.status === "suspended" ? (
                      <ConfirmAction
                        label="Unsuspend"
                        title={`Unsuspend ${isolate(store.name)}?`}
                        description="The store becomes active again and its published site (if any) is live again."
                        confirmLabel="Unsuspend"
                        confirm
                        payload={{ ...base, action: "unsuspend_store" }}
                        action={storeAdminAction}
                      />
                    ) : (
                      <ConfirmAction
                        label="Suspend"
                        title={`Suspend ${isolate(store.name)}?`}
                        description={`${store.host} stops resolving and the seller cannot edit or publish it. Other stores of this seller are not affected.`}
                        confirmLabel="Suspend"
                        destructive
                        payload={{ ...base, action: "suspend_store" }}
                        action={storeAdminAction}
                      />
                    )}
                  </div>
                ),
              },
            };
          })}
        />
      </PanelBody>
    </Panel>
  );
}
