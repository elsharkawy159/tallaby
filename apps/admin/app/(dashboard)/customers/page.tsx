import { CustomersData } from "./customers.data";
import type { CustomersPageProps } from "./customers.types";

export const instant = true;

// CustomersData streams the list inside its own <Suspense>.
export default function CustomersPage({ searchParams }: CustomersPageProps) {
  return <CustomersData searchParams={searchParams} />;
}
