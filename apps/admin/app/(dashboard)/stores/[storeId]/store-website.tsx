import Link from "next/link";
import { logServerError } from "@workspace/db/log";
import { getStoreWebsiteForAdmin } from "@workspace/lib/admin/server";
import { listStoreTemplates } from "@workspace/lib/store-sites/server";
import { storeHostname } from "@workspace/lib/storefront";
import { storeFontVariables } from "@/app/(builder)/stores/[storeId]/editor/store-fonts";
import {
  AdminTable,
  ConfirmAction,
  LoadError,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  dateTime,
  number,
  type AdminTableColumn,
} from "@/components/admin-ui";
import { RemoteImage } from "@/components/media/remote-image";
import { loadCachedTemplateCards } from "@/lib/store-templates.data";
import { storeHref } from "../../_components/entity/entity-href.lib";
import { localizedText } from "../stores.lib";
import { SiteSettingsEditor } from "./site-settings.client";
import { loadSiteSettings } from "./site-settings.data";
import type { StoreTabProps } from "./store-overview";
import { ChangeThemeButton, PaletteBand } from "./store-theme.client";
import { buildThemeGallery } from "./store-theme.data";
import { discardSiteDraftAction, restoreSiteRevisionAction, undoStoreThemeAction, unpublishSiteAction } from "./website-actions.server";

const PAGE_COLUMNS: AdminTableColumn[] = [
  { id: "name", header: "Page", sortable: true },
  { id: "path", header: "Path", sortable: true },
  { id: "inMenu", header: "In menu", sortable: true, descFirst: true },
  { id: "draftVersion", header: "Draft version", sortable: true, descFirst: true, align: "end" },
  { id: "updatedAt", header: "Updated", sortable: true, descFirst: true },
];

type StoreOnly = Pick<StoreTabProps, "store" | "canWrite">;
type Website = Awaited<ReturnType<typeof getStoreWebsiteForAdmin>>;

/** The theme, the pages, and what was published. The site actions re-check the role and the store on the server. */
export async function StoreWebsiteTab({ store, canWrite }: StoreTabProps) {
  const [site, gallery] = await Promise.all([
    getStoreWebsiteForAdmin(store.id).catch((error) => {
      logServerError("admin", "store page website failed", { storeId: store.id }, error);
      return null;
    }),
    listStoreTemplates(store.sellerId, store.id, undefined, loadCachedTemplateCards).catch((error) => {
      logServerError("admin", "store page theme gallery failed", { storeId: store.id }, error);
      return null;
    }),
  ]);
  return (
    <div className="flex flex-col gap-4">
      <Theme store={store} canWrite={canWrite} gallery={gallery} />
      {site ? (
        <>
          <Versions store={store} canWrite={canWrite} site={site} />
          <Pages pages={site.pages} />
        </>
      ) : (
        <LoadError message="The pages and published versions could not be loaded." />
      )}
    </div>
  );
}

/** Store details, brand, social links and search settings (what the seller edits in Store settings and the editor). */
export async function StoreSettingsTab({ store, canWrite }: StoreTabProps) {
  const settings = await loadSiteSettings(store.sellerId, store.id).catch((error) => {
    logServerError("admin", "store page website settings failed", { storeId: store.id }, error);
    return null;
  });
  if (!settings) return <LoadError message="The website settings could not be loaded." />;
  const activeDomain = store.domains.find((domain) => domain.status === "active")?.domain ?? null;
  return (
    <SiteSettingsEditor
      storeId={store.id}
      storeName={store.name}
      storeHost={storeHostname(store.subdomain, activeDomain)}
      siteLive={store.siteStatus === "published"}
      readOnly={!canWrite || store.status !== "active"}
      fontClassName={storeFontVariables}
      initial={settings}
    />
  );
}

function Theme({ store, canWrite, gallery }: StoreOnly & { gallery: Awaited<ReturnType<typeof listStoreTemplates>> | null }) {
  // The dialog's themes, industry tabs and niches (the seller gallery's rules).
  const themeGallery = buildThemeGallery(gallery?.templates ?? [], store);
  const currentKey = gallery?.currentKey ?? store.templateKey;
  const current = gallery?.templates.find((template) => template.key === currentKey) ?? null;
  const install = gallery?.lastInstall ?? null;
  const about = !gallery
    ? "The themes could not be loaded. Reload the page to change it"
    : current
      ? `${current.category.charAt(0).toUpperCase()}${current.category.slice(1)}, ${number(current.outline.length)} pages`
      : "No longer offered in the gallery";
  return (
    <Panel className="overflow-hidden sm:flex-row">
      <PaletteBand palette={current?.palette ?? []} className="h-2 shrink-0 sm:h-auto sm:w-2.5" />
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex min-w-0 items-center gap-4">
          {current?.thumbnailUrl ? (
            <RemoteImage
              src={current.thumbnailUrl}
              alt=""
              width={96}
              height={72}
              className="hidden h-[72px] w-24 shrink-0 rounded-md border object-cover object-top sm:block"
            />
          ) : null}
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Theme</p>
            <h2 className="text-[17px] leading-tight font-bold">{current ? localizedText(current.name) : currentKey}</h2>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              {about}
              {install && install.templateKey === currentKey ? `. Applied ${dateTime(install.installedAt)}` : ""}
            </p>
            <Link href={storeHref(store.id, "settings")} className="text-[13px] text-primary-ink hover:underline">
              Name, logo, colours, social links and search settings
            </Link>
          </div>
        </div>
        {canWrite && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {install?.canUndo && (
              <ConfirmAction
                label="Undo theme change"
                title="Undo the last theme change?"
                description="The drafts go back to how they were before the theme was applied, and pages it added are removed. Edits made since then are lost. The live site does not change."
                confirmLabel="Undo"
                confirm
                payload={{ storeId: store.id }}
                action={undoStoreThemeAction}
              />
            )}
            {themeGallery.themes.length > 0 && (
              <ChangeThemeButton
                storeId={store.id}
                storeName={store.name}
                currentKey={currentKey}
                gallery={themeGallery}
                previewLocale={store.defaultLocale === "en" ? "en" : "ar"}
                siteLive={store.siteStatus === "published"}
              />
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}

function Versions({ store, canWrite, site }: StoreOnly & { site: Website }) {
  const live = store.siteStatus === "published";
  return (
    <Panel>
      <PanelHeader
        title="Published versions"
        description="The latest 20. Restoring one changes the drafts, not the live site."
        action={
          canWrite && (site.publishedRevisionId || live) ? (
            <div className="flex flex-wrap gap-2">
              {site.publishedRevisionId && (
                <ConfirmAction
                  label="Discard draft"
                  title="Discard the unpublished changes?"
                  description="Every page, the design and the header/footer go back to the live revision. The seller's unpublished edits are lost."
                  confirmLabel="Discard draft"
                  confirm
                  destructive
                  payload={{ storeId: store.id }}
                  action={discardSiteDraftAction}
                />
              )}
              {live && (
                <ConfirmAction
                  label="Unpublish website"
                  title="Unpublish this store's website?"
                  description="Visitors see the store's offline page until it is published again. The drafts are kept."
                  confirmLabel="Unpublish"
                  destructive
                  payload={{ storeId: store.id }}
                  action={unpublishSiteAction}
                />
              )}
            </div>
          ) : null
        }
      />
      <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={[
            { id: "version", header: "Version" },
            { id: "theme", header: "Theme" },
            { id: "by", header: "Published by" },
            { id: "createdAt", header: "Published" },
            ...(canWrite ? [{ id: "actions", header: "", align: "end" as const }] : []),
          ]}
          emptyMessage="Never published."
          rows={site.revisions.map((revision) => ({
            id: revision.id,
            cells: {
              version: (
                <span className="flex items-center gap-1.5 font-medium tabular-nums">
                  #{revision.revisionNumber}
                  {revision.id === site.publishedRevisionId && <Pill tone="success">Live</Pill>}
                </span>
              ),
              theme: <span className="block max-w-[180px] truncate">{revision.templateKey}</span>,
              by: (
                <span className="block max-w-[200px] truncate" title={revision.publishedBy ?? undefined}>
                  {revision.publishedBy ?? "—"}
                </span>
              ),
              createdAt: <span className="whitespace-nowrap text-muted-foreground">{dateTime(revision.createdAt)}</span>,
              actions: (
                <ConfirmAction
                  label="Restore"
                  title={`Restore revision #${revision.revisionNumber} to the drafts?`}
                  description="The store's drafts are replaced by this revision. The live site does not change until someone publishes."
                  confirmLabel="Restore to drafts"
                  confirm
                  payload={{ storeId: store.id, revisionId: revision.id }}
                  action={restoreSiteRevisionAction}
                />
              ),
            },
          }))}
        />
      </PanelBody>
    </Panel>
  );
}

function Pages({ pages }: { pages: Website["pages"] }) {
  return (
    <Panel>
      <PanelHeader title={`${number(pages.length)} ${pages.length === 1 ? "page" : "pages"}`} />
      <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={PAGE_COLUMNS}
          emptyMessage="No pages yet."
          rows={pages.map((page) => {
            const name = localizedText(page.name);
            return {
              id: page.id,
              sortValues: { name, path: page.slug, inMenu: page.showInNav, draftVersion: page.draftVersion, updatedAt: page.updatedAt },
              cells: {
                name: (
                  <span className="flex max-w-[260px] items-center gap-1.5">
                    <span className="truncate font-medium" title={name}>
                      {name}
                    </span>
                    {page.isHome && <Pill className="shrink-0">Home</Pill>}
                  </span>
                ),
                path: <span className="block max-w-[220px] truncate font-mono text-xs">/{page.slug}</span>,
                inMenu: page.showInNav ? "Yes" : "No",
                draftVersion: page.draftVersion,
                updatedAt: <span className="text-muted-foreground">{dateTime(page.updatedAt)}</span>,
              },
            };
          })}
        />
      </PanelBody>
    </Panel>
  );
}
