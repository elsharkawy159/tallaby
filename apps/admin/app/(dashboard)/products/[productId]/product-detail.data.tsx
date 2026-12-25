import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Banknote, Boxes, ExternalLink, Package, Pencil, ShoppingCart, Star } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { isUuid } from "@workspace/lib/admin";
import { listProductAiPrompts, type ProductAiPromptRow } from "@workspace/lib/products/ai-prompts/server";
import { getProductById, getProductSalesSummary, repairProductRatingIfStale } from "@/actions/products";
import {
  AdminPage,
  CopyButton,
  EmptyState,
  LoadError,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  StatCard,
  StatGrid,
  StatusBadge,
  UrlTabs,
  dateTime,
  money,
  number,
  pickTab,
} from "@/components/admin-ui";
import { loadStoreOrigins } from "@/lib/products/store-origins.server";
import { productHref, sellerHref } from "../../_components/entity/entity-href.lib";
import { IdentityHeader } from "../../_components/entity/identity-header";
import { accountChips } from "../../_components/entity/relation-chips.lib";
import { getAccountRelations } from "../../_components/entity/relations.server";
import { SouqProductControl } from "../../_components/souq/souq-admin.data";
import { ProductDirectCheckoutToggle } from "../_components/product-direct-checkout-toggle.client";
import { ProductPhotoGrid } from "../_components/product-photo-grid";
import { ProductReviewsTable } from "../_components/product-reviews-table";
import { ProductStatusActions } from "../_components/product-status-actions.client";
import { ProductStockTable } from "../_components/product-stock-table.client";
import { RatingStars } from "../_components/rating-stars";
import {
  ADDED_VIA_LABELS,
  PRODUCT_FLAGS,
  aiSourceLabel,
  productNotFound,
  storefrontProductUrl,
  transformProductForDetail,
} from "../products.lib";
import type { ProductDetailView, SalesSummary } from "../products.types";
import { ProductAiPromptsPanel } from "./product-ai-prompts.data";

const TABS = ["overview", "stock", "reviews"] as const;
const BACK = { href: "/products", label: "Products" };

export async function ProductDetailData({ productId, tab }: { productId: string; tab: string | string[] | undefined }) {
  if (!isUuid(productId)) notFound();
  await repairProductRatingIfStale(productId);

  const [productResult, salesResult] = await Promise.all([
    getProductById(productId),
    getProductSalesSummary(productId),
  ]);
  if (!productResult.success || !productResult.data) {
    if (productNotFound(productResult)) notFound();
    return (
      <AdminPage header={<IdentityHeader back={BACK} icon={Package} title="Product" />}>
        <LoadError message="The product could not be loaded." />
      </AdminPage>
    );
  }

  const product = transformProductForDetail(productResult.data);
  // The product page still works without any of these.
  const [account, origins, aiPrompts] = await Promise.all([
    product.seller ? getAccountRelations(product.seller.id).catch(() => null) : null,
    loadStoreOrigins([product.storeId]).catch(() => new Map<string, string>()),
    listProductAiPrompts(product.id),
  ]);
  const storeLink = storefrontProductUrl(product.storeId ? origins.get(product.storeId) : null, product.slug);
  const relations = account
    ? accountChips(
        { ...account, stores: account.stores.filter((store) => store.id === product.storeId) },
        { personRole: "Owner", omit: ["wallet", "orders"] }
      )
    : [];
  const active = pickTab(tab, TABS);

  return (
    <AdminPage
      header={
        <IdentityHeader
          back={BACK}
          icon={Package}
          title={<bdi>{product.title}</bdi>}
          subtitle={<HeaderPills product={product} />}
          relations={relations}
          actions={<HeaderActions product={product} storeLink={storeLink} />}
        />
      }
      tabs={
        <UrlTabs
          baseHref={productHref(product.id)}
          active={active}
          tabs={[
            { key: "overview", label: "Overview" },
            {
              key: "stock",
              label: product.inventorySummary.totalVariants > 0 ? "Variants and stock" : "Stock",
              count: product.inventorySummary.totalVariants,
            },
            { key: "reviews", label: "Reviews", count: product.totalReviewCount },
          ]}
        />
      }
    >
      <ProductStats product={product} sales={salesResult.success ? salesResult.data : null} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-5">
          {active === "overview" && <OverviewTab product={product} aiPrompts={aiPrompts} />}
          {active === "stock" && <StockTab product={product} />}
          {active === "reviews" && (
            <Panel>
              <PanelHeader title="Reviews" description="Only approved reviews show in the store and count in the rating." />
              <PanelBody>
                <ProductReviewsTable reviews={product.reviews} />
              </PanelBody>
            </Panel>
          )}
        </div>
        <SidePanels product={product} />
      </div>
    </AdminPage>
  );
}

function HeaderPills({ product }: { product: ProductDetailView }) {
  const aiLabel = aiSourceLabel(product.aiSource);
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <StatusBadge kind="product" status={product.status} />
      {PRODUCT_FLAGS.filter(([key]) => product[key]).map(([key, label]) => (
        <Pill key={key}>{label}</Pill>
      ))}
      {product.directCheckout && <Pill>Direct checkout</Pill>}
      {aiLabel && <Pill tone="primary">{aiLabel}</Pill>}
    </span>
  );
}

function HeaderActions({ product, storeLink }: { product: ProductDetailView; storeLink: string | null }) {
  return (
    <>
      {storeLink ? (
        <Button variant="outline" size="sm" asChild>
          <a href={storeLink} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="size-4" aria-hidden />
            View in store
          </a>
        </Button>
      ) : (
        <span title={product.slug ? "The product's store was deleted or archived." : "The product has no slug. Add one on the edit page."}>
          <Button variant="outline" size="sm" disabled>
            <ExternalLink className="size-4" aria-hidden />
            View in store
          </Button>
        </span>
      )}
      <Button variant="outline" size="sm" asChild>
        <Link href={`${productHref(product.id)}/edit`}>
          <Pencil className="size-4" aria-hidden />
          Edit
        </Link>
      </Button>
      <ProductStatusActions productId={product.id} status={product.status} />
    </>
  );
}

function ProductStats({ product, sales }: { product: ProductDetailView; sales: SalesSummary | null }) {
  const { trackStock, totalVariants, totalQuantity, lowStock, outOfStock } = product.inventorySummary;
  const { averageRating, reviewCount, totalReviewCount } = product;
  const discounted = product.listPrice !== null && product.listPrice > product.finalPrice;
  const variants = `${number(totalVariants)} ${totalVariants === 1 ? "variant" : "variants"}`;

  return (
    <StatGrid>
      <StatCard
        label="Price"
        value={money(product.finalPrice)}
        icon={Banknote}
        hint={
          <>
            {discounted && (
              <>
                <s>{money(product.listPrice)}</s> ·{" "}
              </>
            )}
            Base {money(product.basePrice)}
          </>
        }
      />
      <StatCard
        label="Stock"
        value={trackStock ? totalQuantity : "Not tracked"}
        icon={Boxes}
        hint={[
          totalVariants > 0 ? variants : null,
          trackStock ? `${number(lowStock)} low, ${number(outOfStock)} out` : "Never sells out",
        ]
          .filter(Boolean)
          .join(" · ")}
      />
      {sales ? (
        <StatCard
          label="Units sold"
          value={sales.totalSales}
          icon={ShoppingCart}
          hint={
            <>
              {money(sales.revenue)} in total
              <br />
              Last 30 days: {number(sales.lastMonthSales)}, {money(sales.lastMonthRevenue)}
            </>
          }
        />
      ) : (
        <StatCard label="Units sold" value="—" icon={ShoppingCart} hint="Could not be loaded" />
      )}
      <StatCard
        label="Rating"
        value={reviewCount > 0 ? averageRating.toFixed(1) : "—"}
        icon={Star}
        hint={
          reviewCount > 0 ? (
            <>
              <RatingStars rating={averageRating} />
              <br />
              {number(reviewCount)} published{totalReviewCount > reviewCount && `, ${number(totalReviewCount)} in all`}
            </>
          ) : totalReviewCount > 0 ? (
            `None published, ${number(totalReviewCount)} in all`
          ) : (
            "No reviews yet"
          )
        }
      />
    </StatGrid>
  );
}

function OverviewTab({ product, aiPrompts }: { product: ProductDetailView; aiPrompts: ProductAiPromptRow[] | null }) {
  const showAiPrompts = Boolean(aiSourceLabel(product.aiSource)) || Boolean(aiPrompts?.length);
  return (
    <>
      <Panel>
        <PanelHeader title={`Photos (${product.images.length})`} />
        <PanelBody>
          <ProductPhotoGrid images={product.images} />
        </PanelBody>
      </Panel>
      <Panel>
        <PanelHeader title="Description" />
        <PanelBody className="gap-4 text-sm">
          {product.description && (
            <p className="whitespace-pre-line [overflow-wrap:anywhere] [unicode-bidi:plaintext]">
              {product.description}
            </p>
          )}
          {product.bulletPoints.length > 0 && (
            <ul className="list-disc space-y-1 ps-5" dir="auto" aria-label="Key features">
              {product.bulletPoints.map((point, index) => (
                <li key={index} className="[overflow-wrap:anywhere]">
                  {point}
                </li>
              ))}
            </ul>
          )}
          {!product.description && product.bulletPoints.length === 0 && <EmptyState title="No description." />}
        </PanelBody>
      </Panel>
      <Panel>
        <PanelHeader title="Search engines" description="Without these, the title and the description are used." />
        <PanelBody>
          <dl className="grid gap-4">
            <Fact label="Page title">{product.metaTitle && <bdi>{product.metaTitle}</bdi>}</Fact>
            <Fact label="Meta description">{product.metaDescription && <bdi>{product.metaDescription}</bdi>}</Fact>
          </dl>
        </PanelBody>
      </Panel>
      {showAiPrompts && <ProductAiPromptsPanel prompts={aiPrompts} />}
    </>
  );
}

function StockTab({ product }: { product: ProductDetailView }) {
  const { totalVariants, trackStock } = product.inventorySummary;
  return (
    <Panel>
      <PanelHeader
        title={totalVariants > 0 ? "Variants and stock" : "Stock"}
        description={
          trackStock ? "What the store can still sell." : "This product doesn't count its stock, so it never sells out."
        }
        action={
          <Button variant="outline" size="sm" asChild>
            <Link href={`${productHref(product.id)}/edit#inventory`}>{totalVariants > 0 ? "Edit variants" : "Edit stock"}</Link>
          </Button>
        }
      />
      <PanelBody>
        <ProductStockTable rows={product.inventoryRows} hasVariants={totalVariants > 0} trackStock={trackStock} />
      </PanelBody>
    </Panel>
  );
}

function SidePanels({ product }: { product: ProductDetailView }) {
  const { brand, mainCategory: category, seller } = product;
  return (
    <aside className="grid min-w-0 items-start gap-5 md:grid-cols-2 xl:grid-cols-1">
      <Panel>
        <PanelHeader title="Selling" />
        <PanelBody className="gap-4">
          <ProductDirectCheckoutToggle productId={product.id} directCheckout={product.directCheckout} />
          <div className="border-t pt-4 empty:hidden">
            <Suspense fallback={<Skeleton className="h-16 w-full" />}>
              <SouqProductControl productId={product.id} />
            </Suspense>
          </div>
        </PanelBody>
      </Panel>
      <Panel>
        <PanelHeader title="Details" />
        <PanelBody>
          <dl className="grid gap-3.5">
            {seller && (
              <Fact label="Seller">
                <FactLink href={sellerHref(seller.id)}>{seller.businessName || seller.displayName || "Unnamed seller"}</FactLink>
              </Fact>
            )}
            <Fact label="Category">
              {category && <FactLink href={`/products?categoryId=${category.id}`}>{category.name}</FactLink>}
            </Fact>
            <Fact label="Brand">{brand && <FactLink href={`/products?brandId=${brand.id}`}>{brand.name}</FactLink>}</Fact>
            <Fact label="SKU">{product.sku}</Fact>
            <Fact label="Slug">{product.slug && <bdi>{product.slug}</bdi>}</Fact>
            <Fact label="Product ID">
              <span className="flex items-start gap-1">
                <span className="min-w-0 text-xs leading-5 [overflow-wrap:anywhere]">{product.id}</span>
                <CopyButton value={product.id} className="size-5 shrink-0" />
              </span>
            </Fact>
            <Fact label="Created">
              {dateTime(product.createdAt)}
              {product.addedVia && ` · ${ADDED_VIA_LABELS[product.addedVia]}`}
            </Fact>
            <Fact label="Updated">{dateTime(product.updatedAt)}</Fact>
            {product.aiAssistedAt && <Fact label="Last AI save">{dateTime(product.aiAssistedAt)}</Fact>}
          </dl>
        </PanelBody>
      </Panel>
    </aside>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 text-sm">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 [overflow-wrap:anywhere]">{children || <span className="text-muted-foreground">Not set</span>}</dd>
    </div>
  );
}

function FactLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="font-medium text-primary-ink hover:underline">
      <bdi>{children}</bdi>
    </Link>
  );
}
