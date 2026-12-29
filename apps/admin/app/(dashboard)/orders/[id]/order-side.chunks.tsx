import type { ReactNode } from "react";
import Link from "next/link";
import { answerText, readCheckoutAnswers } from "@workspace/lib/orders/checkout-answers";
import { cn } from "@workspace/ui/lib/utils";
import { CallButton, WhatsAppButton } from "@workspace/ui/components/contact-buttons";
import { MapsLinkButton } from "@workspace/ui/components/maps-link-button";
import {
  CopyButton,
  LoadError,
  Note,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  StatusBadge,
  date,
  dateTime,
  money,
  percent,
} from "@/components/admin-ui";
import { AddressLines } from "../../customers/[id]/_components/address-lines";
import { sellerWalletHref } from "../../_components/entity/entity-href.lib";
import { Fact, FactList } from "../../_components/entity/facts";
import { entryTypeLabel, signClass, walletMoney } from "../../wallets/store-wallets.lib";
import { formatPaymentMethodLabel } from "../orders.lib";
import { depositMeta, feeHeldSellers, orderSourceLabel, type OrderEvent } from "./order-detail.lib";
import type { OrderDetail, OrderMoney } from "./order-detail.server";

export function AddressPanel({ title, address }: { title: string; address: OrderDetail["userAddress_shippingAddressId"] }) {
  return (
    <Panel>
      <PanelHeader title={title} />
      <PanelBody className="gap-3 pt-2 text-sm">
        {address ? (
          <>
            <AddressLines address={address} />
            <div className="flex flex-wrap gap-2">
              <WhatsAppButton phone={address.phone} />
              <CallButton phone={address.phone} />
              <MapsLinkButton type="location" latitude={address.latitude} longitude={address.longitude} />
            </div>
          </>
        ) : (
          <p className="text-muted-foreground">No address on this order.</p>
        )}
      </PanelBody>
    </Panel>
  );
}

/** How the customer pays, the deposit, and each payment, refund and Tallaby Pay sale. */
export function PaymentPanel({ order, moved }: { order: OrderDetail; moved: OrderMoney | null }) {
  const currency = order.currency ?? undefined;
  const deposit = order.depositStatus ? depositMeta(order.depositStatus) : null;
  return (
    <Panel>
      <PanelHeader title="Payment" />
      <PanelBody className="gap-3 pt-1">
        <FactList>
          <Fact label="Method">{formatPaymentMethodLabel(order.paymentMethod)}</Fact>
          <Fact label="Status">
            <StatusBadge kind="payment" status={order.paymentStatus} />
          </Fact>
          {order.paidAt && <Fact label="Paid">{dateTime(order.paidAt)}</Fact>}
          {order.couponCode && (
            <Fact label="Coupon code">
              <span className="font-mono">{order.couponCode}</span>
            </Fact>
          )}
          {deposit && (
            <Fact label="Deposit">
              <span className="flex flex-col items-start gap-1">
                <span>
                  {money(order.depositAmount, currency)}
                  {order.depositPercent != null && ` (${percent(order.depositPercent)})`}
                </span>
                <Pill tone={deposit.tone}>{deposit.label}</Pill>
                <span className="text-xs font-normal text-muted-foreground">
                  {order.depositPaidAt ? `Received ${dateTime(order.depositPaidAt)}` : "Goes to the seller, not to Tallaby"}
                </span>
              </span>
            </Fact>
          )}
        </FactList>
        {order.payments.map((payment) => (
          <Entry
            key={payment.id}
            title={formatPaymentMethodLabel(payment.method)}
            amount={money(payment.amount, payment.currency ?? currency)}
            badge={<StatusBadge kind="payment" status={payment.status} />}
            at={payment.createdAt}
          >
            {payment.transactionId && (
              <span className="flex min-w-0 items-center">
                <span className="truncate font-mono" title={payment.transactionId}>
                  {payment.transactionId}
                </span>
                <CopyButton value={payment.transactionId} className="size-6" />
              </span>
            )}
            {payment.errorMessage && <span className="text-destructive-foreground">{payment.errorMessage}</span>}
          </Entry>
        ))}
        {moved?.sales.map((sale) => (
          <Entry
            key={sale.id}
            title={sale.purpose === "deposit" ? "Tallaby Pay (deposit)" : "Tallaby Pay"}
            amount={money(sale.gross)}
            badge={<SalePill status={sale.status} />}
          >
            <span>
              Fee {money(sale.fee)}, the seller gets {money(sale.net)}
            </span>
            {sale.status === "pending" && sale.releaseAt && <span>The seller can withdraw it from {date(sale.releaseAt)}</span>}
            <Link href={`/tallaby-pay/sales?q=${encodeURIComponent(sale.reference)}`} className="w-fit text-primary-ink hover:underline">
              Open in Tallaby Pay
            </Link>
          </Entry>
        ))}
        {moved?.refunds.map((refund) => (
          <Entry
            key={refund.id}
            title="Refund"
            amount={`-${money(refund.amount, currency)}`}
            badge={<Pill className="capitalize">{refund.status ?? "pending"}</Pill>}
            at={refund.createdAt}
          >
            <span className="[overflow-wrap:anywhere]">
              {formatPaymentMethodLabel(refund.refundMethod)}: <bdi>{refund.reason}</bdi>
            </span>
          </Entry>
        ))}
        {!moved && <LoadError message="Tallaby Pay and refunds could not be loaded." />}
      </PanelBody>
    </Panel>
  );
}

function SalePill({ status }: { status: string }) {
  if (status === "available") return <Pill tone="success">Released</Pill>;
  if (status === "pending") return <Pill tone="warning">On hold</Pill>;
  return <Pill className="capitalize">{status}</Pill>;
}

function Entry({
  title,
  amount,
  badge,
  at,
  children,
}: {
  title: string;
  amount: string;
  badge: ReactNode;
  at?: string | null;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-lg border px-3 py-2 text-sm">
      <div className="flex items-center justify-between gap-3">
        <span className="font-medium">{title}</span>
        <span className="font-semibold tabular-nums">{amount}</span>
      </div>
      <div className="flex min-w-0 flex-col gap-0.5 text-xs text-muted-foreground">
        <span className="flex flex-wrap items-center gap-2">
          {badge}
          {at && dateTime(at)}
        </span>
        {children}
      </div>
    </div>
  );
}

/** The Tallaby fee and any other entry this order made in the sellers' store wallets. */
export function WalletEntriesPanel({ order, moved }: { order: OrderDetail; moved: OrderMoney | null }) {
  const charged = new Set(moved?.wallet.map((entry) => entry.sellerId));
  const held = moved && feeHeldSellers(order.metadata).some((sellerId) => !charged.has(sellerId));
  return (
    <Panel>
      <PanelHeader title="Fee and wallets" description="What this order took from or added to store wallets." />
      <PanelBody className="gap-3 pt-2">
        {!moved ? (
          <LoadError message="The wallet entries could not be loaded." />
        ) : moved.wallet.length === 0 ? (
          <p className="text-sm text-muted-foreground">{order.isTest ? "Nothing: a test order pays no fee." : "Nothing yet."}</p>
        ) : (
          <ul className="divide-y text-sm">
            {moved.wallet.map((entry) => (
              <li key={entry.id} className="flex items-start justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p>{entryTypeLabel(entry.type)}</p>
                  <Link
                    href={sellerWalletHref(entry.sellerId)}
                    dir="auto"
                    title={entry.sellerName}
                    className="block truncate text-left text-xs text-primary-ink hover:underline"
                  >
                    {entry.sellerName}
                  </Link>
                  <p className="text-xs text-muted-foreground">{dateTime(entry.createdAt)}</p>
                </div>
                <span className={cn("shrink-0 font-semibold tabular-nums", signClass(entry.amount))}>
                  {walletMoney(entry.amount, entry.currency)}
                </span>
              </li>
            ))}
          </ul>
        )}
        {held && (
          <Note>
            <b>Fee on hold.</b> The order looks fake or duplicated, so the fee is taken only if it is delivered.
          </Note>
        )}
      </PanelBody>
    </Panel>
  );
}

export function ShipmentsPanel({ shipments }: { shipments: OrderDetail["shipments"] }) {
  return (
    <Panel>
      <PanelHeader title="Shipment" />
      <PanelBody className="gap-4 pt-1">
        {shipments.length === 0 && <p className="pt-1 text-sm text-muted-foreground">No shipment yet.</p>}
        {shipments.map((shipment) => (
          <FactList key={shipment.id}>
            <Fact label="Status">
              <span className="flex flex-wrap items-center gap-1.5">
                <StatusBadge kind="shipment" status={shipment.status} />
                {shipment.needsAttention && <Pill tone="danger">Needs attention</Pill>}
              </span>
            </Fact>
            {shipment.carrier && (
              <Fact label="Carrier" className="capitalize">
                {shipment.carrier.replaceAll("_", " ")}
              </Fact>
            )}
            {shipment.trackingNumber && (
              <Fact label="Tracking number">
                <span className="flex items-center font-mono">
                  {shipment.trackingNumber}
                  <CopyButton value={shipment.trackingNumber} className="size-6" />
                </span>
              </Fact>
            )}
            {shipment.shippedAt && <Fact label="Shipped">{dateTime(shipment.shippedAt)}</Fact>}
            {shipment.estimatedDeliveryDate && <Fact label="Expected">{date(shipment.estimatedDeliveryDate)}</Fact>}
            {shipment.deliveredAt && <Fact label="Delivered">{dateTime(shipment.deliveredAt)}</Fact>}
            {shipment.failureReason && <Fact label="Why it failed">{shipment.failureReason}</Fact>}
            {shipment.lastError && <Fact label="Carrier error">{shipment.lastError}</Fact>}
          </FactList>
        ))}
      </PanelBody>
    </Panel>
  );
}

export function OrderFactsPanel({ order }: { order: OrderDetail }) {
  return (
    <Panel>
      <PanelHeader title="Details" />
      <PanelBody className="pt-1">
        <FactList>
          <Fact label="Order number">
            <span className="font-mono">{order.orderNumber}</span>
          </Fact>
          <Fact label="Order date">{dateTime(order.createdAt)}</Fact>
          <Fact label="Source">{orderSourceLabel(order.orderSource)}</Fact>
          {order.deliveryMethod === "pickup" && <Fact label="Delivery">Pickup from the store</Fact>}
          {readCheckoutAnswers(order.metadata).map((answer) => (
            <Fact key={answer.key} label={answer.label} className="whitespace-pre-wrap">
              {answerText(answer, "en")}
            </Fact>
          ))}
          {(order.isGift || order.giftMessage) && <Fact label="Gift">{order.giftMessage || "Yes"}</Fact>}
          {order.notes && (
            <Fact label="Notes" className="whitespace-pre-wrap">
              {order.notes}
            </Fact>
          )}
        </FactList>
      </PanelBody>
    </Panel>
  );
}

export function HistoryPanel({ events, incomplete }: { events: OrderEvent[]; incomplete: boolean }) {
  return (
    <Panel>
      <PanelHeader title="History" />
      <PanelBody className="gap-3">
        <ol className="flex flex-col">
          {events.map((event) => (
            <li key={event.key} className="group relative flex gap-3 pb-4 text-sm last:pb-0">
              <span className="absolute top-4 bottom-0 left-[3.5px] w-px bg-border group-last:hidden" aria-hidden />
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-hidden />
              <div className="min-w-0">
                <p className="font-medium">
                  {event.label}
                  {event.detail && <span className="font-normal text-muted-foreground">: {event.detail}</span>}
                </p>
                <p className="text-xs text-muted-foreground">
                  {dateTime(event.at)}
                  {event.by && (
                    <>
                      {" "}
                      by <bdi>{event.by}</bdi>
                    </>
                  )}
                </p>
              </div>
            </li>
          ))}
        </ol>
        {incomplete && <LoadError message="Our team's changes could not be loaded." />}
      </PanelBody>
    </Panel>
  );
}
