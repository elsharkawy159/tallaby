import { TaxonomyPage, taxonomyPageMetadata } from "../categories-brands/taxonomy-page.data";

export const instant = true;

export function generateMetadata() {
  return taxonomyPageMetadata("category");
}

export default function SellerCategoriesPage({ params }: { params: Promise<{ storeId: string }> }) {
  return <TaxonomyPage kind="category" params={params} />;
}
