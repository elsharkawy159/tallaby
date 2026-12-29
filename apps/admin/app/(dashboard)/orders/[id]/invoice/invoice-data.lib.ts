import { orderNoteWithAnswers } from "@workspace/lib/orders/checkout-answers";
import type { AddressData } from "@workspace/lib/address";
import { orderCustomer, orderCustomerName } from "../../orders.lib";
import type { OrderDetail } from "../order-detail.server";
import type { InvoiceData } from "./invoice.types";

/**
 * An order as its customer-facing Arabic invoice, so a price edit can be handed to the
 * customer without re-placing the order. A guest is named from the delivery address.
 */
export function toInvoiceData(order: OrderDetail): InvoiceData {
  const address = order.userAddress_shippingAddressId;
  const { user } = order;
  const who = { user, address: address ?? undefined };

  return {
    order: {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status ?? "pending",
      paymentStatus: order.paymentStatus ?? "pending",
      paymentMethod: order.paymentMethod,
      subtotal: order.subtotal,
      shippingCost: order.shippingCost,
      discountAmount: order.discountAmount,
      totalAmount: order.totalAmount,
      createdAt: order.createdAt,
      notes: orderNoteWithAnswers(order),
    },
    orderItems: order.orderItems.map((item) => ({
      id: item.id,
      productName: item.productName,
      variantName: item.variantName,
      quantity: item.quantity,
      price: item.price,
      subtotal: item.subtotal,
    })),
    customer: {
      fullName: orderCustomerName(who) ?? "عميل",
      // A guest's phone is the one on this order's address.
      phone: user.isGuest ? orderCustomer(who).phone : (user.phone ?? address?.phone ?? null),
    },
    address: address
      ? ({
          fullName: address.fullName,
          phone: address.phone,
          addressLine1: address.addressLine1,
          addressLine2: address.addressLine2 ?? undefined,
          city: address.city,
          state: address.state,
          postalCode: address.postalCode,
          country: address.country,
        } as AddressData)
      : null,
  };
}
