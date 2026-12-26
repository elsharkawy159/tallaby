import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@workspace/ui/lib/utils";
import { parseBundleSnapshot } from "@workspace/lib/products/bundles";
import { localizedText, parseCustomerInputsSnapshot } from "@workspace/lib/products/customer-fields";
import { Panel, PanelBody, PanelHeader, Pill, StatusBadge, date, money, number } from "@/components/admin-ui";
import { EntityChip } from "../../_components/entity/entity-chip";
import { productHref, sellerHref } from "../../_components/entity/entity-href.lib";
import { ProductImage } from "../../products/_components/product-image";
import { orderPieces } from "../orders.lib";
import { couponTypeLabel, orderItemImage } from "./order-detail.lib";
import type { OrderDetail, OrderItemDetail } from "./order-detail.server";
import { OrderUploads } from "./order-uploads.client";

/** What was bought and how the total adds up. */
export function OrderItemsPanel({ order }: { order: OrderDetail }) {
  const { orderItems: items } = order;
  const pieces = orderPieces(items);
  return (
    <Panel>
      <PanelHeader
        title="Items"
        description={`${number(items.length)} ${items.length === 1 ? "product" : "products"}, ${number(pieces)} ${pieces === 1 ? "piece" : "pieces"}`}
      />
      <PanelBody className="pt-1">
        <ul className="divide-y">
          {items.map((item) => (
            <Item key={item.id} item={item} order={order} />
          ))}
        </ul>
        <OrderTotals order={order} />
      </PanelBody>
    </Panel>
  );
}

function Item({ item, order }: { item: OrderItemDetail; order: OrderDetail }) {
  const currency = order.currency ?? undefined;
  const bundle = parseBundleSnapshot(item.bundleItems);
  const preorder = item.isPreorder || item.preorderShipsAt;
  return (
    <li className="flex gap-3 py-4 sm:gap-4">
      <ProductImage image={orderItemImage(item)} alt="" sizes="64px" className="size-14 sm:size-16" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <div className="min-w-0 flex-1 basis-48">
            <Link
              href={productHref(item.productId)}
              dir="auto"
              className="block text-left font-medium [overflow-wrap:anywhere] hover:underline"
            >
              {item.productName}
            </Link>
            {item.variantName && (
              <p dir="auto" className="text-left text-sm [overflow-wrap:anywhere] text-muted-foreground">
                {item.variantName}
              </p>
            )}
            <p className="text-xs text-muted-foreground">SKU: {item.sku}</p>
          </div>
          <div className="text-sm tabular-nums sm:text-right">
            <p className="font-semibold">{money(item.total, currency)}</p>
            <p className="text-xs text-muted-foreground">
              {number(item.quantity)} × {money(item.price, currency)}
            </p>
          </div>
        </div>
        {(preorder || item.isReturned || item.isRefunded) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {preorder && (
              <Pill tone="primary">Pre-order{item.preorderShipsAt ? `, expected ${date(item.preorderShipsAt)}` : ""}</Pill>
            )}
            {item.isReturned && <StatusBadge kind="order" status="returned" />}
            {item.isRefunded && <StatusBadge kind="order" status="refunded" />}
          </div>
        )}
        {item.seller && (
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-muted-foreground">
            Sold by
            <EntityChip
              href={sellerHref(item.seller.id)}
              name={item.seller.displayName || item.seller.businessName}
              kind="store"
              src={item.seller.logoUrl}
              seed={item.seller.id}
              className="h-6 text-xs"
            />
          </div>
        )}
        {bundle && (
          <Box title="In each bundle">
            <ul className="flex flex-col gap-0.5">
              {bundle.map((part) => (
                <li key={`${part.productId}:${part.variantId ?? ""}`} className="[overflow-wrap:anywhere]">
                  {number(part.quantity)} ×{" "}
                  <Link href={productHref(part.productId)} className="hover:underline">
                    <bdi>{part.name || part.sku || "Product"}</bdi>
                  </Link>
                  {part.variantName && (
                    <span className="text-muted-foreground">
                      {" "}
                      <bdi>{part.variantName}</bdi>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </Box>
        )}
        <CustomerInputs item={item} orderId={order.id} currency={currency} />
      </div>
    </li>
  );
}

/** What the customer filled in for this line: text as written, the option they picked, their photos. */
function CustomerInputs({ item, orderId, currency }: { item: OrderItemDetail; orderId: string; currency?: string }) {
  const snapshot = parseCustomerInputsSnapshot(item.customerInputs);
  if (!snapshot) return null;
  const photos = snapshot.lines.reduce((sum, line) => sum + (line.files?.length ?? 0), 0);
  return (
    <Box title="From the customer">
      <dl className="flex flex-col gap-1">
        {snapshot.lines.map((line) => {
          const files = line.files?.length ?? 0;
          return (
            <div key={line.fieldId} className="flex min-w-0 flex-wrap gap-x-1.5">
              <dt className="text-muted-foreground">
                <bdi>{localizedText(line.label, "en")}</bdi>:
              </dt>
              <dd className="min-w-0 font-medium [overflow-wrap:anywhere] whitespace-pre-wrap">
                {line.type === "image" ? (
                  `${files} ${files === 1 ? "photo" : "photos"}`
                ) : (
                  <bdi>{line.type === "text" ? line.text : localizedText(line.option?.label, "en")}</bdi>
                )}
                {line.extraPiastres > 0 && (
                  <span className="font-normal text-muted-foreground"> (+{money(line.extraPiastres / 100, currency)}, in the price)</span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      {photos > 0 && <OrderUploads orderId={orderId} orderItemId={item.id} count={photos} />}
    </Box>
  );
}

function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-lg border bg-muted/40 px-3 py-2 text-[13px]">
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      {children}
    </div>
  );
}

function OrderTotals({ order }: { order: OrderDetail }) {
  const currency = order.currency ?? undefined;
  const discount = Number(order.discountAmount ?? 0);
  const lines = Array.isArray(order.discounts) ? order.discounts : [];
  return (
    <dl className="flex flex-col gap-2 border-t pt-4 text-sm tabular-nums">
      <Total label="Subtotal" value={money(order.subtotal, currency)} />
      {Number(order.shippingCost) > 0 && <Total label="Shipping" value={money(order.shippingCost, currency)} />}
      {Number(order.tax) > 0 && <Total label="Tax" value={money(order.tax, currency)} />}
      {(discount > 0 || lines.length > 0) && (
        <Total
          label={lines.length > 1 ? `Discounts (${lines.length})` : "Discount"}
          value={`-${money(discount, currency)}`}
          className="text-success"
        />
      )}
      {lines.map((line, index) => {
        const type = couponTypeLabel(line.couponDiscountType);
        return (
          <div key={index} className="flex items-start justify-between gap-4 ps-3 text-xs text-muted-foreground">
            <dt className="flex min-w-0 flex-wrap items-center gap-1.5">
              {type && <Pill tone="success">{type}</Pill>}
              {line.code && <span className="font-mono text-foreground">{line.code}</span>}
              <bdi className="[overflow-wrap:anywhere]">{line.label}</bdi>
            </dt>
            <dd className="shrink-0">-{money(line.amount, currency)}</dd>
          </div>
        );
      })}
      {Number(order.paymentFeeAmount) > 0 && (
        <Total label="Online payment fee (Tallaby Pay, paid by the customer)" value={money(order.paymentFeeAmount, currency)} />
      )}
      <Total label="Total" value={money(order.totalAmount, currency)} className="border-t pt-3 text-base font-bold" />
    </dl>
  );
}

function Total({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={cn("flex justify-between gap-4", className)}>
      <dt className={className ? undefined : "text-muted-foreground"}>{label}</dt>
      <dd className="shrink-0">{value}</dd>
    </div>
  );
}
