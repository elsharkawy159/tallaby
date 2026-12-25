import { logServerError } from "@workspace/db/log";
import { getStoreMediaForAdmin, listStoreContentForAdmin, listStoreFormsForAdmin } from "@workspace/lib/admin/server";
import {
  AdminTable,
  ConfirmAction,
  EmptyState,
  LoadError,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  dateTime,
  number,
  type AdminTableColumn,
} from "@/components/admin-ui";
import { formatBytes } from "../stores.lib";
import { unpublishCmsItemAction } from "../stores.server";
import type { StoreTabProps } from "./store-overview";
import { ScrollToPart } from "./store-tab-links.client";

const FORM_COLUMNS: AdminTableColumn[] = [
  { id: "name", header: "Form", sortable: true },
  { id: "status", header: "Status", sortable: true },
  { id: "submissions", header: "Submissions", sortable: true, descFirst: true, align: "end" },
  { id: "lastSubmissionAt", header: "Last submission", sortable: true, descFirst: true },
  { id: "createdAt", header: "Created", sortable: true, descFirst: true },
];

const ITEM_COLUMNS: AdminTableColumn[] = [
  { id: "title", header: "Title", sortable: true },
  { id: "collection", header: "Collection", sortable: true },
  { id: "status", header: "Status", sortable: true },
  { id: "updatedAt", header: "Updated", sortable: true, descFirst: true },
  { id: "actions", header: "", align: "end" },
];

const MEDIA_COLUMNS: AdminTableColumn[] = [
  { id: "filename", header: "Largest files", sortable: true },
  { id: "type", header: "Type", sortable: true },
  { id: "size", header: "Size", sortable: true, descFirst: true, align: "end" },
  { id: "createdAt", header: "Uploaded", sortable: true, descFirst: true },
];

/** Forms and posts have their own few statuses; only one of each is on the site. */
function ContentStatus({ status }: { status: string }) {
  return (
    <Pill tone={status === "published" || status === "active" ? "success" : "neutral"} className="capitalize">
      {status}
    </Pill>
  );
}

/** Reads one part; a failed read only takes that part down. */
async function part<T>(label: string, storeId: string, read: () => Promise<T>): Promise<T | null> {
  try {
    return await read();
  } catch (error) {
    logServerError("admin", `store ${label} load failed`, { storeId }, error);
    return null;
  }
}

/** `anchor`: the part an old link asked for (`forms`, `blog`, `media`). */
export async function StoreContentTab({ store, canWrite, anchor }: StoreTabProps & { anchor: string | null }) {
  const [forms, content, media] = await Promise.all([
    part("forms", store.id, () => listStoreFormsForAdmin(store.id)),
    part("content", store.id, () => listStoreContentForAdmin(store.id)),
    part("media", store.id, () => getStoreMediaForAdmin(store.id)),
  ]);
  return (
    <div className="flex flex-col gap-4">
      <div id="forms" className="scroll-mt-4">
        {forms ? <Forms forms={forms} /> : <LoadError message="The forms could not be loaded." />}
      </div>
      <div id="blog" className="scroll-mt-4">
        {content ? (
          <Content content={content} store={store} canWrite={canWrite} />
        ) : (
          <LoadError message="The blog and CMS items could not be loaded." />
        )}
      </div>
      <div id="media" className="scroll-mt-4">
        {media ? <Media media={media} /> : <LoadError message="The media could not be loaded." />}
      </div>
      {anchor && <ScrollToPart id={anchor} />}
    </div>
  );
}

function Forms({ forms }: { forms: Awaited<ReturnType<typeof listStoreFormsForAdmin>> }) {
  return (
    <Panel>
      <PanelHeader title="Forms" description="What customers wrote is private and not shown here." />
      <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={FORM_COLUMNS}
          emptyMessage="No forms."
          rows={forms.map((form) => ({
            id: form.id,
            sortValues: {
              name: form.name,
              status: form.status,
              submissions: form.submissions,
              lastSubmissionAt: form.lastSubmissionAt,
              createdAt: form.createdAt,
            },
            cells: {
              name: (
                <div className="max-w-[260px]">
                  <span className="block truncate font-medium" title={form.name}>
                    {form.name}
                  </span>
                  <span className="block truncate font-mono text-xs text-muted-foreground">{form.key}</span>
                </div>
              ),
              status: <ContentStatus status={form.status} />,
              submissions: number(form.submissions),
              lastSubmissionAt: <span className="text-muted-foreground">{dateTime(form.lastSubmissionAt)}</span>,
              createdAt: <span className="text-muted-foreground">{dateTime(form.createdAt)}</span>,
            },
          }))}
        />
      </PanelBody>
    </Panel>
  );
}

function Content({
  content: { collections, items },
  store,
  canWrite,
}: Pick<StoreTabProps, "store" | "canWrite"> & { content: Awaited<ReturnType<typeof listStoreContentForAdmin>> }) {
  const names = new Map(collections.map((collection) => [collection.id, collection.name]));
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
      <Panel>
        <PanelHeader title="Blog and CMS collections" description="Published, of all items." />
        <PanelBody className="pt-2 pb-3">
          {collections.length === 0 ? (
            <EmptyState title="No collections." />
          ) : (
            <ul className="divide-y text-sm">
              {collections.map((collection) => (
                <li key={collection.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span dir="auto" className="truncate text-left" title={collection.name}>
                      {collection.name}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">{collection.kind}</span>
                  </span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    {number(collection.published)} of {number(collection.items)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </PanelBody>
      </Panel>
      <Panel>
        <PanelHeader title="Latest items" />
        <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={canWrite ? ITEM_COLUMNS : ITEM_COLUMNS.filter((column) => column.id !== "actions")}
            emptyMessage="No posts or items."
            rows={items.map((item) => ({
              id: item.id,
              sortValues: {
                title: item.title,
                collection: names.get(item.collectionId) ?? null,
                status: item.status,
                updatedAt: item.updatedAt,
              },
              cells: {
                title: (
                  <div className="max-w-[260px]">
                    <span className="block truncate font-medium" title={item.title ?? undefined}>
                      {item.title}
                    </span>
                    <span className="block truncate font-mono text-xs text-muted-foreground">{item.slug}</span>
                  </div>
                ),
                collection: <span className="block max-w-[160px] truncate">{names.get(item.collectionId) ?? "—"}</span>,
                status: <ContentStatus status={item.status} />,
                updatedAt: <span className="text-muted-foreground">{dateTime(item.updatedAt)}</span>,
                actions:
                  item.status === "published" ? (
                    <ConfirmAction
                      label="Unpublish"
                      title="Unpublish this item?"
                      description="It goes back to a draft. The seller can edit and publish it again."
                      confirmLabel="Unpublish"
                      confirm
                      destructive
                      payload={{ sellerId: store.sellerId, storeId: store.id, itemId: item.id }}
                      action={unpublishCmsItemAction}
                    />
                  ) : null,
              },
            }))}
          />
        </PanelBody>
      </Panel>
    </div>
  );
}

function Media({ media }: { media: Awaited<ReturnType<typeof getStoreMediaForAdmin>> }) {
  return (
    <Panel>
      <PanelHeader title="Media" description={`${number(media.count)} ${media.count === 1 ? "file" : "files"}, ${formatBytes(media.bytes)} in all`} />
      <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={MEDIA_COLUMNS}
          defaultSort={{ id: "size", desc: true }}
          emptyMessage="No uploads."
          rows={media.largest.map((asset) => ({
            id: asset.id,
            sortValues: {
              filename: asset.filename,
              type: asset.mimeType,
              size: Number(asset.bytes ?? 0),
              createdAt: asset.createdAt,
            },
            cells: {
              filename: (
                <span className="block max-w-[320px] truncate" title={asset.filename ?? undefined}>
                  {asset.filename}
                </span>
              ),
              type: <span className="text-xs text-muted-foreground">{asset.mimeType}</span>,
              size: formatBytes(Number(asset.bytes ?? 0)),
              createdAt: <span className="text-muted-foreground">{dateTime(asset.createdAt)}</span>,
            },
          }))}
        />
      </PanelBody>
    </Panel>
  );
}
