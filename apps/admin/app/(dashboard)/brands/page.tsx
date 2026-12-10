import { BrandsData } from "./brands.data";
import type { BrandsPageProps } from "./brands.types";

export const instant = true;

// BrandsData streams the list inside its own <Suspense>.
export default function BrandsPage({ searchParams }: BrandsPageProps) {
  return <BrandsData searchParams={searchParams} />;
}
