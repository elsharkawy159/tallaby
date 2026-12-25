import { cache } from "react";
import { CircleCheck, CircleX, Clock, Package } from "lucide-react";
import {
  getAdminProducts,
  getProductFilterOptions,
  getProductSellerLabels,
  getProductStatusCounts,
} from "@/actions/products-list";
import { LoadError, StatCard, StatGrid, number } from "@/components/admin-ui";
import type { RawSearchParams } from "../_components/data-table/search-params";
import { ApproveAllButton } from "./_components/approve-all-button.client";
import { ProductsTable } from "./products.client";
import { parseProductsParams } from "./products.params";

/** One read for the numbers and the Approve all button. */
const readStatusCounts = cache(getProductStatusCounts);

/** Only there while something waits. */
export async function ApproveAllAction() {
  const result = await readStatusCounts();
  return result.success && result.data.pending > 0 ? <ApproveAllButton pending={result.data.pending} /> : null;
}

/** All stores, whatever the filters. */
export async function ProductsStats() {
  const result = await readStatusCounts();
  if (!result.success) return <LoadError message="The product numbers could not be loaded." />;
  const { draft, pending, active, rejected } = result.data;

  return (
    <StatGrid>
      <StatCard
        label="Products"
        value={draft + pending + active + rejected}
        icon={Package}
        hint={`${number(draft)} ${draft === 1 ? "draft" : "drafts"}, in all stores`}
      />
      <StatCard
        label="Waiting for approval"
        value={pending}
        icon={Clock}
        href={pending > 0 ? "/products?status=pending" : undefined}
        hint={pending > 0 ? "Open to review them" : "Nothing to review"}
      />
      <StatCard label="Active" value={active} icon={CircleCheck} href="/products?status=active" hint="Can show in their store" />
      <StatCard label="Rejected" value={rejected} icon={CircleX} href="/products?status=rejected" hint="Sent back to the seller" />
    </StatGrid>
  );
}

/** Read one after the other to stay within the database pool. */
export async function ProductsList({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const query = parseProductsParams(await searchParams);
  const products = await getAdminProducts(query);
  if (!products.success) return <LoadError message="The products could not be loaded." />;
  const options = await getProductFilterOptions();
  const sellers = await getProductSellerLabels(query.seller ?? []);

  return (
    <ProductsTable
      products={products.data}
      totalCount={products.totalCount}
      filterOptions={{
        ...(options.success ? options.data : { categories: [], brands: [] }),
        sellers: sellers.success ? sellers.data : [],
      }}
    />
  );
}
