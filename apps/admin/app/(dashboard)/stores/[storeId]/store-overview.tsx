import type { ReactNode } from "react";
import Link from "next/link";
import type { AdminStoreHeader } from "@workspace/lib/admin/server";
import { isStoreLanguage, languageName } from "@workspace/lib/i18n/store-languages";
import { cn } from "@workspace/ui/lib/utils";
import { AdminTable, ConfirmAction, Panel, PanelBody, PanelHeader, Pill, StatusBadge, dateTime, money } from "@/components/admin-ui";
import { sellerWalletHref, storeHref } from "../../_components/entity/entity-href.lib";
import { Fact, FactList } from "../../_components/entity/facts";
import { PersonCard } from "../../_components/entity/person-card";
import type { AccountRelations } from "../../_components/entity/relations.server";
import type { StoreLive } from "../../_components/entity/store-live.lib";
import { SouqStoreCard } from "../../_components/souq/souq-admin.data";
import { domainAdminAction } from "../../domains/domains.server";
import { storeAdminAction } from "../../sellers/[id]/seller-admin.server";
import { AssignDomainButton } from "./assign-domain.client";
import { storeDnsPlan } from "./store-dns.lib";
import { EditSubdomainButton } from "./store-subdomain.client";

/** What every tab of the store page gets. `canWrite`: admin / super_admin; every action checks again on the server. */
export interface StoreTabProps {
  store: AdminStoreHeader;
  canWrite: boolean;
  owner: AccountRelations | null;
  /** Whether each of the seller's stores is live; missing when the seller couldn't be read. */
  live?: Map<string, StoreLive>;
}

type StoreOnly = Pick<StoreTabProps, "store" | "canWrite">;

export function StoreOverviewTab({ store, canWrite, owner, live }: StoreTabProps) {
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-4">
        <StoreFacts store={store} canWrite={canWrite} />
        <CustomDomains store={store} canWrite={canWrite} />
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        {owner ? <PersonCard title="Store owner" account={owner} excludeStoreId={store.id} live={live} /> : null}
        <StoreActions store={store} canWrite={canWrite} />
        <SouqStoreCard storeId={store.id} canWrite={canWrite} />
      </div>
    </div>
  );
}

function StoreFacts({ store, canWrite }: StoreOnly) {
  return (
    <Panel>
      <PanelHeader title="Store" />
      <PanelBody className="pt-2 pb-3">
        <FactList>
          <Fact label="Website">
            <StatusBadge kind="site" status={store.siteStatus} />
          </Fact>
          <Fact label="Store status">
            <StatusBadge kind="store" status={store.status} />
          </Fact>
          <Fact label="Subdomain">
            <span className="inline-flex flex-wrap items-center gap-x-2">
              {store.subdomain}
              {canWrite && (
                <EditSubdomainButton
                  storeId={store.id}
                  current={store.subdomain}
                  customDomain={store.domains.find((domain) => domain.status === "active")?.domain ?? null}
                />
              )}
            </span>
          </Fact>
          <Fact label="Default language">{isStoreLanguage(store.defaultLocale) ? languageName(store.defaultLocale, "en") : store.defaultLocale}</Fact>
          <Fact label="Catalog">{store.catalogMode === "selected" ? "Selected products" : "All seller products"}</Fact>
          <Fact label="Store wallet (seller)">
            {store.walletBalance === null ? null : (
              <Link
                href={sellerWalletHref(store.sellerId)}
                className={cn("tabular-nums hover:underline", Number(store.walletBalance) < 0 && "text-destructive-foreground")}
              >
                {money(store.walletBalance, store.walletCurrency)}
              </Link>
            )}
          </Fact>
          <Fact label="First published">{dateTime(store.firstPublishedAt)}</Fact>
          <Fact label="Last published">{dateTime(store.lastPublishedAt)}</Fact>
          <Fact label="Created">{dateTime(store.createdAt)}</Fact>
        </FactList>
      </PanelBody>
    </Panel>
  );
}

function StoreActions({ store, canWrite }: StoreOnly) {
  const base = { sellerId: store.sellerId, storeId: store.id };
  return (
    <Panel>
      <PanelHeader title="Suspend" description="Stops this one store. The seller keeps the dashboard and their other stores." />
      <PanelBody className="items-start gap-3">
        {!canWrite ? (
          <p className="text-xs text-muted-foreground">Only admins can suspend a store.</p>
        ) : store.status === "suspended" ? (
          <ConfirmAction
            label="Lift suspension"
            title="Lift the suspension?"
            description="The store becomes active again and its published site (if any) is live again."
            confirmLabel="Unsuspend"
            confirm
            payload={{ ...base, action: "unsuspend_store" }}
            action={storeAdminAction}
          />
        ) : (
          <ConfirmAction
            label="Suspend store"
            title="Suspend this store?"
            description="The storefront and its custom domain stop resolving. The seller keeps dashboard access."
            confirmLabel="Suspend"
            destructive
            payload={{ ...base, action: "suspend_store" }}
            action={storeAdminAction}
          />
        )}
        <p className="text-xs text-muted-foreground">
          To switch only the website off, use{" "}
          <Link href={storeHref(store.id, "website")} className="text-primary-ink hover:underline">
            Website
          </Link>
          . Every action is saved in the audit log.
        </p>
      </PanelBody>
    </Panel>
  );
}

/* ── Custom domain ─────────────────────────────────────────────────────── */

type StoreDomain = AdminStoreHeader["domains"][number];

function CustomDomains({ store, canWrite }: StoreOnly) {
  const none = store.domains.length === 0;
  return (
    <Panel>
      <PanelHeader
        title="Custom domain"
        description={none ? "None. The store opens at its Tallaby subdomain." : undefined}
        action={none && canWrite ? <AssignDomainButton storeId={store.id} /> : null}
      />
      <PanelBody className={none ? "pt-0 pb-4" : "gap-5"}>
        {store.domains.map((domain) => (
          <DomainRow key={domain.id} domain={domain} canWrite={canWrite} />
        ))}
      </PanelBody>
    </Panel>
  );
}

function DomainRow({ domain, canWrite }: { domain: StoreDomain; canWrite: boolean }) {
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="font-medium [overflow-wrap:anywhere]">{domain.domain}</span>
          <StatusBadge kind="domain" status={domain.status} />
          <Pill className="capitalize">{domain.provider}</Pill>
          <Link href={`/domains?q=${encodeURIComponent(domain.domain)}`} className="text-xs text-primary-ink hover:underline">
            Open in Domains
          </Link>
        </div>
        {canWrite && (
          <div className="flex flex-wrap gap-2">
            <ConfirmAction
              label="Check again"
              title="Check again"
              reasonRequired={false}
              payload={{ action: "recheck", domainId: domain.id }}
              action={domainAdminAction}
            />
            <ConfirmAction
              label="Remove"
              title={`Remove ${domain.domain}?`}
              description="Detaches the domain from Tallaby. The store goes back to its Tallaby subdomain."
              confirmLabel="Remove"
              destructive
              payload={{ action: "remove_domain", domainId: domain.id }}
              action={domainAdminAction}
            />
          </div>
        )}
      </div>
      {domain.lastError && <p className="text-xs [overflow-wrap:anywhere] text-destructive-foreground">{domain.lastError}</p>}
      {domain.status !== "active" && <DomainDnsRecords domain={domain} />}
    </div>
  );
}

const Mono = ({ children }: { children: ReactNode }) => <code className="font-mono text-foreground">{children}</code>;

/** The DNS records a pending domain still needs, as registrars want them (the same as the seller's domain tab). */
function DomainDnsRecords({ domain }: { domain: StoreDomain }) {
  const { records, hasAlias, forwardRoot, dnsHost } = storeDnsPlan(domain);
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border p-3 text-xs text-muted-foreground">
      <p>
        DNS records the domain owner must set (TXT first, then the routing records). Type the Host exactly as shown (<Mono>@</Mono> is
        the domain itself). Seller&apos;s DNS host: <b className="font-medium text-foreground">{dnsHost}</b>.
      </p>
      <AdminTable
        columns={[
          { id: "type", header: "Type" },
          { id: "host", header: "Host" },
          { id: "value", header: "Value" },
        ]}
        rows={records.map((record) => ({
          id: `${record.type}-${record.name}-${record.value}`,
          cells: {
            type: <span className="font-medium text-foreground">{record.type}</span>,
            host: <Mono>{record.name}</Mono>,
            value: (
              <code className="block max-w-[420px] font-mono whitespace-normal [overflow-wrap:anywhere] text-foreground">{record.value}</code>
            ),
          },
        }))}
      />
      {hasAlias && <p>ALIAS: the DNS host may call it ANAME or CNAME flattening. Without it the root domain cannot point to Cloudflare.</p>}
      {forwardRoot && (
        <p>
          No ALIAS at this DNS host: the seller adds only <Mono>CNAME www</Mono> and forwards <Mono>{domain.domain}</Mono> to{" "}
          <Mono>https://www.{domain.domain}</Mono> at the DNS host; the store then goes live on <Mono>www.{domain.domain}</Mono>.
        </p>
      )}
    </div>
  );
}
