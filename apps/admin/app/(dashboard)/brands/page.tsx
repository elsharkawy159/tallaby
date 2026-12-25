import { AdminPage } from "@/components/admin-ui";
import { BrandsData } from "./brands.data";
import type { BrandsPageProps } from "./brands.types";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/brands");
export const instant = true;

// BrandsData streams the list inside its own <Suspense>.
export default function BrandsPage({ searchParams }: BrandsPageProps) {
  return (
    <AdminPage title={menuPage("/brands").title} description="Brands sellers can pick for their products">
      <BrandsData searchParams={searchParams} />
    </AdminPage>
  );
}
