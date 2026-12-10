import { TaxonomyPage, taxonomyPageMetadata } from "../categories-brands/taxonomy-page.data";

export const instant = true;

export function generateMetadata() {
  return taxonomyPageMetadata("brand");
}

/** Products › Brands: the store's own brand list (flat, no sub-brands), like Products › Categories. */
export default function SellerBrandsPage({ params }: { params: Promise<{ storeId: string }> }) {
  return <TaxonomyPage kind="brand" params={params} />;
}
