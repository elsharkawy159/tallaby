import Link from "next/link";
import { FolderTree, Package, Tag, Warehouse } from "lucide-react";
import { logServerError } from "@workspace/db/log";
import { getStoreCatalogForAdmin } from "@workspace/lib/admin/server";
import { Button } from "@workspace/ui/components/button";
import { LoadError, StatCard, StatGrid, number } from "@/components/admin-ui";
import type { StoreTabProps } from "./store-overview";

export async function StoreCatalogTab({ store }: StoreTabProps) {
  const catalog = await getStoreCatalogForAdmin(store.id, store.sellerId).catch((error) => {
    logServerError("admin", "store catalog load failed", { storeId: store.id }, error);
    return null;
  });
  const selectedOnly = store.catalogMode === "selected";
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild size="sm" variant="secondary">
          <Link href={`/stores/${store.id}/products`}>Manage this store&apos;s products</Link>
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link href={`/products?seller=${encodeURIComponent(store.sellerSlug)}`}>Open the seller&apos;s products</Link>
        </Button>
      </div>
      {catalog ? (
        <StatGrid>
          <StatCard
            label="Shown in this store"
            value={selectedOnly ? catalog.selected : catalog.activeProducts}
            icon={Package}
            hint={selectedOnly ? "Selected products only" : "All seller products"}
          />
          <StatCard label="Seller's active products" value={catalog.activeProducts} icon={Warehouse} hint={`${number(catalog.allProducts)} with every status`} />
          <StatCard label="Seller categories" value={catalog.lists?.categories ?? "—"} icon={FolderTree} hint="In all of the seller's stores" />
          <StatCard label="Seller brands" value={catalog.lists?.brands ?? "—"} icon={Tag} hint="In all of the seller's stores" />
        </StatGrid>
      ) : (
        <LoadError message="The product numbers could not be loaded." />
      )}
    </div>
  );
}
