import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Receipt, ShoppingCart } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { logServerError } from "@workspace/db/log";
import { getOrderById } from "@/actions/orders";
import { AdminPage, CopyButton, Pill, StatusBadge, dateTime } from "@/components/admin-ui";
import { AccountContactRow } from "../../_components/entity/account-contact";
import { storeTone, type EntityChipProps } from "../../_components/entity/entity-chip";
import { customerHref, orderHref, sellerHref, storeHref } from "../../_components/entity/entity-href.lib";
import { IdentityHeader } from "../../_components/entity/identity-header";
import { PersonCard } from "../../_components/entity/person-card";
import { getAccountRelations, type AccountRelations } from "../../_components/entity/relations.server";
import { orderCustomer } from "../orders.lib";
import { orderHistory } from "./order-detail.lib";
import { getOrderAudit, getOrderMoney, type OrderDetail } from "./order-detail.server";
import { OrderItemsPanel } from "./order-items.chunks";
import { AddressPanel, HistoryPanel, OrderFactsPanel, PaymentPanel, ShipmentsPanel, WalletEntriesPanel } from "./order-side.chunks";
import { OrderStatusPanel } from "./order-status.client";

/** One order: what was bought, by whom, how it is paid and delivered, and what happened to it. */
export async function OrderDetailData({ orderId }: { orderId: string }) {
  const result = await getOrderById(orderId);
  if (!result.success || !result.data) notFound();
  const order = result.data;

  // The rest only adds to the page, so a failed read never takes it down.
  const safe = <T,>(what: string, read: Promise<T>) =>
    read.catch((error) => {
      logServerError("admin", `order ${what} load failed`, { orderId }, error);
      return null;
    });
  const [relations, moved, audit] = await Promise.all([
    safe("customer", getAccountRelations(order.userId)),
    safe("money", getOrderMoney(order.id)),
    safe("audit", getOrderAudit(order.id)),
  ]);

  const shipping = order.userAddress_shippingAddressId;
  const billing = order.userAddress_billingAddressId;
  const customer = orderCustomer({ user: order.user, address: shipping ?? undefined });

  return (
    <AdminPage
      header={
        <IdentityHeader
          back={{ href: "/orders", label: "Orders" }}
          title={`Order ${order.orderNumber}`}
          icon={ShoppingCart}
          badges={
            <span className="inline-flex flex-wrap items-center gap-1.5">
              <CopyButton value={order.orderNumber} className="-ms-1.5" />
              <StatusBadge kind="order" status={order.status} />
              <StatusBadge kind="payment" status={order.paymentStatus} />
              {order.isTest && <Pill>Test</Pill>}
            </span>
          }
          subtitle={`Placed ${dateTime(order.createdAt)}`}
          contact={<AccountContactRow contact={{ ownerPhone: customer.phone, ownerEmail: customer.email }} />}
          relations={orderChips(order, customer.name)}
          actions={
            <>
              <Button asChild variant="outline" size="sm">
                <Link href={`${orderHref(order.id)}/invoice`}>
                  <Receipt aria-hidden />
                  Invoice
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href={`${orderHref(order.id)}/edit`}>
                  <Pencil aria-hidden />
                  Edit prices
                </Link>
              </Button>
            </>
          }
        />
      }
    >
      {/* On a phone the status comes first, then the items, then the rest. */}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px] xl:grid-rows-[auto_1fr]">
        <div className="min-w-0 xl:col-start-2">
          <OrderStatusPanel
            order={{
              id: order.id,
              orderNumber: order.orderNumber,
              status: order.status ?? "pending",
              paymentStatus: order.paymentStatus ?? "pending",
              paymentMethod: order.paymentMethod,
              isDigitalOnly: order.isDigitalOnly,
            }}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-4 xl:col-start-1 xl:row-span-2 xl:row-start-1">
          <OrderItemsPanel order={order} />
          <ShipmentsPanel shipments={order.shipments} />
          <HistoryPanel events={orderHistory(order, audit ?? [])} incomplete={!audit} />
        </div>
        <div className="flex min-w-0 flex-col gap-4 xl:col-start-2">
          <PersonCard title="Customer" account={customerAccount(order, customer, relations)} />
          <AddressPanel title={order.isDigitalOnly ? "Customer contact" : "Delivery address"} address={shipping} />
          {billing && !order.isDigitalOnly && <AddressPanel title="Billing address" address={billing} />}
          <PaymentPanel order={order} moved={moved} />
          <WalletEntriesPanel order={order} moved={moved} />
          <OrderFactsPanel order={order} />
        </div>
      </div>
    </AdminPage>
  );
}

/** The buyer's account under this order's name, phone and email: a guest's are on the address, and a guest account's email is made up. */
function customerAccount(
  order: OrderDetail,
  customer: ReturnType<typeof orderCustomer>,
  relations: AccountRelations | null,
): AccountRelations {
  const { id, avatarUrl, role, isGuest, createdAt } = order.user;
  const account = relations ?? { user: { id, avatarUrl, role, isGuest, createdAt }, seller: null, stores: [] };
  return { ...account, user: { ...account.user, fullName: customer.name, email: customer.email, phone: customer.phone } };
}

function orderChips(order: OrderDetail, customerName: string): EntityChipProps[] {
  const { user, store } = order;
  const chips: EntityChipProps[] = [
    { href: customerHref(user.id), role: "Customer", name: customerName, kind: "person", src: user.avatarUrl, seed: user.id },
  ];
  if (store) {
    chips.push({
      href: storeHref(store.id),
      role: "Store",
      name: store.name,
      kind: "store",
      src: store.logoUrl,
      seed: store.id,
      tone: storeTone(store.siteStatus, store.status),
    });
  }
  const sellers = new Map(order.orderItems.flatMap(({ seller }) => (seller ? [[seller.id, seller] as const] : [])));
  for (const seller of sellers.values()) {
    chips.push({
      href: sellerHref(seller.id),
      role: "Seller",
      name: seller.displayName || seller.businessName,
      kind: "store",
      src: seller.logoUrl,
      seed: seller.id,
    });
  }
  return chips;
}
