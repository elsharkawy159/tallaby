import { ReportPage, type ReportPageProps } from "@/app/[locale]/(main)/reports/report-page";
import { ProductsReport } from "@/app/[locale]/(main)/reports/products.data";

export const instant = true;

/** Reports › Products (ROADMAP.md F-197). ReportPage checks the store, the permission and the order lock first. */
export default function StoreProductsPage(props: ReportPageProps) {
  return (
    <ReportPage {...props} name="products">
      {(context) => <ProductsReport context={context} />}
    </ReportPage>
  );
}
