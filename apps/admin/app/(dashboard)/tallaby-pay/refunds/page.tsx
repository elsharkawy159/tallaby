import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import type { TallabyPayRefundQueueDuplicate, TallabyPayRefundQueueSale } from "@workspace/lib/tallaby-pay/server";
import {
  EmptyState,
  NameLink,
  PageSkeleton,
  Panel,
  ReviewCard,
  ReviewGrid,
  StatusBadge,
  dateTime,
  money,
} from "@/components/admin-ui";
import { OrderLink, PayLoadError } from "../tallaby-pay.chunks";
import { loadTallabyPayRefunds } from "../tallaby-pay.data";
import { orderLabel, refundReasonLabel } from "../tallaby-pay.lib";
import { DeclineRefundAction, RefundDuplicateAction, RefundSaleAction } from "./refunds.client";

export const metadata = { title: "Refunds" };
export const instant = true;

/**
 * Money to give back from Tallaby's EasyKash account: sales with a refund
 * request (the seller cancelled, or a payment arrived after the cancel) and
 * second payments for an order already paid. Refund in EasyKash first, then
 * record it here.
 */
export default function TallabyPayRefundsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TallabyPayRefundsContent />
    </Suspense>
  );
}

async function TallabyPayRefundsContent() {
  const result = await loadTallabyPayRefunds();
  if (!result.data) return <PayLoadError error={result.error} />;
  const { sales, duplicates } = result.data;

  return (
    <>
      <Queue
        id="tp-refund-sales"
        title="Refund requests"
        description={
          <>
            Only orders that were never delivered. After delivery the seller refunds the customer, and Tallaby changes nothing. The
            finished ones are in{" "}
            <Link href="/tallaby-pay/sales?status=refunded" className="font-medium text-primary-ink hover:underline">
              refunded sales
            </Link>
            .
          </>
        }
        empty="No refund is waiting."
      >
        {sales.map((sale) => (
          <SaleCard key={sale.saleId} sale={sale} />
        ))}
      </Queue>
      <Queue
        id="tp-refund-twice"
        title="Paid twice"
        description="A customer paid again for an order that was already paid. The second payment was never credited to the store."
        empty="No second payment is waiting."
      >
        {duplicates.map((payment) => (
          <DuplicateCard key={payment.paymentId} payment={payment} />
        ))}
      </Queue>
    </>
  );
}

function Queue({ id, title, description, empty, children }: { id: string; title: string; description: ReactNode; empty: string; children: ReactNode[] }) {
  return (
    <section className="space-y-3" aria-labelledby={id}>
      <div>
        <h2 id={id} className="text-[15px] font-bold">
          {title}
        </h2>
        <p className="mt-0.5 max-w-[80ch] text-[13px] text-muted-foreground">{description}</p>
      </div>
      {children.length > 0 ? (
        <ReviewGrid>{children}</ReviewGrid>
      ) : (
        <Panel>
          <EmptyState title={empty} />
        </Panel>
      )}
    </section>
  );
}

const Reference = ({ children }: { children: ReactNode }) => <span className="block font-mono text-xs leading-5">{children}</span>;

function SaleCard({ sale }: { sale: TallabyPayRefundQueueSale }) {
  const props = {
    saleId: sale.saleId,
    amount: sale.gross,
    order: sale.orderId ? orderLabel(sale.orderId, sale.orderNumber) : "(deleted)",
    storeName: sale.storeName,
  };
  // A payment made after the cancel belongs to the customer: refund only.
  const mustRefund = sale.refundReason === "paid_after_cancel";
  return (
    <ReviewCard
      title={<NameLink href={`/stores/${sale.storeId}`} name={sale.storeName} />}
      subtitle={`Asked ${dateTime(sale.requestedAt)}`}
      aside={money(sale.gross)}
      asideNote={
        <>
          net {money(sale.net)}
          <br />
          fee {money(sale.fee)}
        </>
      }
      facts={[
        {
          label: "Order",
          value: (
            <>
              <OrderLink orderId={sale.orderId} orderNumber={sale.orderNumber} deposit={sale.purpose === "deposit"} />
              {sale.orderStatus && <StatusBadge kind="order" status={sale.orderStatus} className="ms-2" />}
            </>
          ),
        },
        {
          label: "Why",
          value: <span className={mustRefund ? "font-medium text-accent-ink" : undefined}>{refundReasonLabel(sale.refundReason)}</span>,
        },
        {
          label: "EasyKash",
          value: (
            <>
              <Reference>{sale.easykashRef}</Reference>
              {sale.customerReference && <Reference>{sale.customerReference}</Reference>}
            </>
          ),
        },
      ]}
      warning={sale.delivered ? "Delivered: the seller refunds this customer. Decline the request." : null}
      actions={
        <>
          {!sale.delivered && <RefundSaleAction {...props} />}
          {!mustRefund && <DeclineRefundAction {...props} />}
        </>
      }
    />
  );
}

function DuplicateCard({ payment }: { payment: TallabyPayRefundQueueDuplicate }) {
  return (
    <ReviewCard
      title={
        payment.storeId ? <NameLink href={`/stores/${payment.storeId}`} name={payment.storeName ?? "Store"} /> : "No store"
      }
      subtitle={`Paid ${dateTime(payment.createdAt)}`}
      aside={money(payment.amount)}
      facts={[
        {
          label: "Order",
          value: <OrderLink orderId={payment.orderId} orderNumber={payment.orderNumber} deposit={payment.method === "cod_deposit"} />,
        },
        { label: "EasyKash", value: <Reference>{payment.easykashRef}</Reference> },
      ]}
      actions={
        <RefundDuplicateAction
          paymentId={payment.paymentId}
          amount={payment.amount}
          order={orderLabel(payment.orderId, payment.orderNumber)}
          storeName={payment.storeName ?? "the store"}
        />
      }
    />
  );
}
