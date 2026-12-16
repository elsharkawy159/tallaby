"use client";

import AddProduct from "../../add/add-product";
import type {
  AddProductFormData,
  CategoryOption,
} from "../../add/add-product.schema";
import type { SellerPricingSettings } from "@/lib/utils/product-pricing.lib";
import type { SellerTaxonomyOption } from "../../categories-brands/categories-brands.dto";
import type { ProductViewStats } from "@/lib/analytics/product-views.lib";
import { ProductViewsBadge } from "../../_components/product-views.client";
import { EditProductActions, type EditProductStatus } from "./edit-product-actions.client";
import { StockHistoryLink } from "../../inventory/stock-history-link.client";

interface EditProductProps {
  productId: string;
  status: EditProductStatus;
  /** The product page on the seller's store; null when no store shows it. */
  previewUrl: string | null;
  defaultValues: AddProductFormData;
  categories: CategoryOption[];
  sellerPricing: SellerPricingSettings;
  /** A shipping rule reads weight (F-150f): a physical product needs a weight. */
  weightRequired?: boolean;
  /** The store's own category and brand lists. */
  sellerTaxonomy: { categories: SellerTaxonomyOption[]; brands: SellerTaxonomyOption[] };
  linkHost: string | null;
  /** Shows the AI box that edits the product on request. */
  aiEnabled: boolean;
  /** Views and views → orders of this product (F-15b), streamed; resolves null without GA4. */
  viewStats?: Promise<ProductViewStats>;
  /** Sections that save on their own, under the form. */
  children?: React.ReactNode;
}

/** The add-product form in edit mode, so both pages look and behave the same. */
export function EditProduct({
  productId,
  status,
  previewUrl,
  defaultValues,
  categories,
  sellerPricing,
  weightRequired,
  sellerTaxonomy,
  linkHost,
  aiEnabled,
  viewStats,
  children,
}: EditProductProps) {
  return (
    <AddProduct
      categories={categories}
      sellerPricing={sellerPricing}
      weightRequired={weightRequired}
      sellerTaxonomy={sellerTaxonomy}
      linkHost={linkHost}
      aiEnabled={aiEnabled}
      edit={{ productId, defaultValues }}
      afterForm={children}
      headerActions={
        <>
          {viewStats ? <ProductViewsBadge stats={viewStats} productId={productId} /> : null}
          <StockHistoryLink productId={productId} />
          <EditProductActions productId={productId} status={status} previewUrl={previewUrl} />
        </>
      }
    />
  );
}
