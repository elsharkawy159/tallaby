import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ImageOff } from "lucide-react";
import { logServerError } from "@workspace/db/log";
import {
  AdminPage,
  AdminTable,
  EmptyState,
  FilterBar,
  LoadError,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  StatusBadge,
  money,
  number,
  type AdminTableColumn,
  type AdminTableRow,
  type DataTableFilter,
} from "@/components/admin-ui";
import { RemoteImage } from "@/components/media/remote-image";
import { AdminPager, buildHref } from "../../../_components/admin-pager";
import { productHref, storeHref } from "../../../_components/entity/entity-href.lib";
import { StoreProductsAccessError } from "./store-products-access.server";
import { AddStoreProductButton, StoreProductRowActions } from "./store-products.client";
import { loadStoreProducts, type StoreProductsPage } from "./store-products.data";
import { STORE_PRODUCTS_PAGE_SIZE, parseStoreProductsParams } from "./store-products.lib";

export const metadata = { title: "Store products" };
export const instant = true;

interface PageProps {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const FILTERS: DataTableFilter[] = [
  {
    id: "status",
    title: "Status",
    type: "select",
    allLabel: "All except Trash",
    options: [
      { value: "active", label: "Active" },
      { value: "draft", label: "Drafts" },
      { value: "trash", label: "Trash" },
    ],
  },
];

/**
 * Admin › Store › Products: the store's own products, and adding new ones by
 * hand or with AI, so an admin can build a store for its seller. Products are
 * written as the store's seller through the same commands the seller's tools
 * use; editing opens the existing product editor.
 */
export default function StoreProductsPage({ params, searchParams }: PageProps) {
  return (
    <Suspense
      fallback={
        <AdminPage title="Store products">
          <PageSkeleton />
        </AdminPage>
      }
    >
      <StoreProductsContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

/** URL params: `q`, `status` (all | active | draft | trash), `page`. */
async function StoreProductsContent({ params, searchParams }: PageProps) {
  const { storeId } = await params;
  const filters = parseStoreProductsParams(await searchParams);
  let data: StoreProductsPage;
  try {
    data = await loadStoreProducts(storeId, filters);
  } catch (error) {
    if (error instanceof StoreProductsAccessError) notFound();
    logServerError("admin", "store products load failed", { storeId }, error);
    return (
      <AdminPage title="Store products">
        <LoadError message="The store's products could not be loaded." />
      </AdminPage>
    );
  }
  const { store, items, total } = data;
  const writable = data.canWrite && store.status === "active";
  const filtered = Boolean(filters.query) || filters.status !== "all";

  return (
    <AdminPage
      title="Store products"
      description={
        <>
          <Link href={storeHref(store.id, "catalog")} className="inline-flex items-center gap-0.5 font-medium text-primary-ink hover:underline">
            <ChevronLeft className="size-3.5" aria-hidden />
            <bdi>{store.name}</bdi>
          </Link>
          <p className="mt-0.5">A product added here belongs to this store, as if the seller made it. Prices are in {store.currencyLabel}.</p>
        </>
      }
      actions={
        writable ? (
          <AddStoreProductButton
            storeId={store.id}
            currencyLabel={store.currencyLabel}
            sellerCanPublish={data.sellerCanPublish}
            storeCategories={data.storeCategories}
          />
        ) : null
      }
    >
      {!writable ? (
        <Notice>
          {data.canWrite
            ? "This store is archived or suspended, so its products can't be changed."
            : "Only admins can change products. You can look but not edit."}
        </Notice>
      ) : !data.sellerCanPublish ? (
        <Notice>The seller&apos;s account is not approved yet, so new products are saved as drafts.</Notice>
      ) : null}

      <FilterBar search={{ param: "q", placeholder: "Name or SKU" }} filters={FILTERS} />

      <Panel>
        <PanelHeader title={`${number(total)} ${total === 1 ? "product" : "products"}`} />
        <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
          {items.length === 0 ? (
            <EmptyState
              title={filtered ? "No products match these filters." : "This store has no products yet."}
              hint={
                filtered
                  ? "Clear the search or pick another status."
                  : writable
                    ? "Add the first one with AI from a few photos, or by hand."
                    : "Products the seller adds show here."
              }
            />
          ) : (
            <AdminTable columns={COLUMNS} rows={items.map((item) => productRow(item, store, writable))} />
          )}
          <div className="px-3">
            <AdminPager
              page={filters.page}
              pages={Math.max(1, Math.ceil(total / STORE_PRODUCTS_PAGE_SIZE))}
              href={(page) =>
                buildHref(`/stores/${store.id}/products`, {
                  q: filters.query,
                  status: filters.status === "all" ? null : filters.status,
                  page: page > 1 ? page : null,
                })
              }
            />
          </div>
        </PanelBody>
      </Panel>
    </AdminPage>
  );
}

const Notice = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent-ink">{children}</p>
);

const COLUMNS: AdminTableColumn[] = [
  { id: "product", header: "Product" },
  { id: "sku", header: "SKU" },
  { id: "status", header: "Status" },
  { id: "stock", header: "Stock", align: "end" },
  { id: "price", header: "Price", align: "end" },
  { id: "actions", header: "", align: "end" },
];

function productRow(item: StoreProductsPage["items"][number], store: StoreProductsPage["store"], writable: boolean): AdminTableRow {
  const title = item.title.en || item.title.ar || "Untitled";
  return {
    id: item.id,
    cells: {
      product: (
        <div className="flex max-w-[420px] items-center gap-3">
          <div className="relative size-11 shrink-0 overflow-hidden rounded-md border bg-muted">
            {item.image ? (
              <RemoteImage src={item.image} alt="" fill sizes="44px" className="object-cover" />
            ) : (
              <ImageOff className="absolute inset-0 m-auto size-4 text-faint" aria-hidden />
            )}
          </div>
          <div className="min-w-0">
            <Link href={productHref(item.id)} title={title} className="block truncate font-medium hover:underline">
              {title}
            </Link>
            {item.title.ar && item.title.en ? (
              <span className="block truncate text-xs text-muted-foreground" title={item.title.ar}>
                {item.title.ar}
              </span>
            ) : null}
          </div>
        </div>
      ),
      sku: (
        <div className="max-w-[160px] text-xs">
          <span className="block truncate" title={item.sku ?? undefined}>
            {item.sku || "—"}
          </span>
          {item.variants ? <span className="text-muted-foreground">{number(item.variants)} variants</span> : null}
        </div>
      ),
      status: item.inTrash ? <Pill>Trash</Pill> : <StatusBadge kind="product" status={item.status} />,
      stock: item.trackStock ? (
        <span className={item.stock === 0 ? "text-destructive-foreground" : undefined}>{number(item.stock)}</span>
      ) : (
        <span className="text-muted-foreground">Unlimited</span>
      ),
      price: (
        <>
          <span className="font-medium">{money(item.price, store.currencyLabel)}</span>
          {item.compareAtPrice ? (
            <span className="block text-xs text-muted-foreground line-through">{money(item.compareAtPrice, store.currencyLabel)}</span>
          ) : null}
        </>
      ),
      actions: (
        <StoreProductRowActions
          storeId={store.id}
          productId={item.id}
          status={item.status}
          inTrash={item.inTrash}
          hasImage={Boolean(item.image)}
          canWrite={writable}
        />
      ),
    },
  };
}
