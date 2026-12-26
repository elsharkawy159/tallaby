import { notFound } from "next/navigation";
import { getOrderById } from "@/actions/orders";
import { AdminPage, StatusBadge } from "@/components/admin-ui";
import { orderHref } from "../../../_components/entity/entity-href.lib";
import { IdentityHeader } from "../../../_components/entity/identity-header";
import { orderItemImage } from "../order-detail.lib";
import { OrderEditForm } from "./order-edit.client";
import type { EditableOrder } from "./order-edit.lib";

export async function OrderEditData({ orderId }: { orderId: string }) {
  const result = await getOrderById(orderId);
  if (!result.success || !result.data) notFound();
  const order = result.data;
  // Only what the form shows goes to the browser, not the customer or the sellers' accounts.
  const editable: EditableOrder = {
    id: order.id,
    orderNumber: order.orderNumber,
    currency: order.currency,
    shippingCost: order.shippingCost,
    tax: order.tax,
    discountAmount: order.discountAmount,
    totalAmount: order.totalAmount,
    paymentFeeAmount: order.paymentFeeAmount,
    discounts: (Array.isArray(order.discounts) ? order.discounts : []).map(({ type, amount }) => ({ type, amount })),
    notes: order.notes,
    hasPayments: order.paymentStatus === "paid" || order.payments.length > 0,
    items: order.orderItems.map((item) => ({
      id: item.id,
      productName: item.productName,
      variantName: item.variantName,
      sku: item.sku,
      quantity: item.quantity,
      price: item.price,
      image: orderItemImage(item),
    })),
  };

  return (
    <AdminPage
      header={
        <IdentityHeader
          back={{ href: orderHref(order.id), label: `Order ${order.orderNumber}` }}
          title={`Edit prices of ${order.orderNumber}`}
          badges={
            <span className="inline-flex flex-wrap items-center gap-1.5">
              <StatusBadge kind="order" status={order.status} />
              <StatusBadge kind="payment" status={order.paymentStatus} />
            </span>
          }
        />
      }
    >
      <OrderEditForm order={editable} />
    </AdminPage>
  );
}
