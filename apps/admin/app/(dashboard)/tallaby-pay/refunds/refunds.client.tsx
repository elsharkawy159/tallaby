"use client";

import { ADMIN_DEFAULT_REASON } from "@workspace/lib/admin";
import { FormAction, money, type FormActionField } from "@/components/admin-ui";
import {
  declineTallabyPayRefundAction,
  markTallabyPayDuplicateRefundedAction,
  refundTallabyPaySaleAction,
} from "../tallaby-pay.server";

const REFERENCE: FormActionField[] = [
  { name: "reference", label: "EasyKash refund reference", optional: true, placeholder: "From Tallaby's EasyKash account" },
];

const Store = ({ children }: { children: string }) => <bdi className="font-medium text-foreground">{children}</bdi>;

interface RefundProps {
  amount: string;
  /** "#1042" */
  order: string;
  storeName: string;
}

/** Record a refund made in Tallaby's EasyKash account for a sale that was never delivered (F-100d action). */
export function RefundSaleAction({ saleId, amount, order, storeName }: RefundProps & { saleId: string }) {
  return (
    <FormAction
      label="Mark refunded"
      variant="default"
      className="flex-1"
      title={`Record a ${money(amount)} refund?`}
      description={
        <>
          First refund {money(amount)} to the customer of order {order} in Tallaby&apos;s EasyKash account. This takes the sale&apos;s net
          out of the pending earnings of <Store>{storeName}</Store>, its fee out of the Fees box, and marks the order&apos;s payment
          refunded.
        </>
      }
      fields={REFERENCE}
      confirmLabel="Mark refunded"
      run={(values) =>
        refundTallabyPaySaleAction({ saleId, reason: ADMIN_DEFAULT_REASON, reference: values.reference || undefined })
      }
    />
  );
}

/** A second payment for an order already paid: the money never reached the seller. */
export function RefundDuplicateAction({ paymentId, amount, order, storeName }: RefundProps & { paymentId: string }) {
  return (
    <FormAction
      label="Mark refunded"
      variant="default"
      className="flex-1"
      title={`Record a ${money(amount)} refund?`}
      description={
        <>
          First refund this second payment ({money(amount)}) to the customer of order {order} in Tallaby&apos;s EasyKash account. The
          earnings of <Store>{storeName}</Store> don&apos;t change: this money was never credited.
        </>
      }
      fields={REFERENCE}
      confirmLabel="Mark refunded"
      run={(values) =>
        markTallabyPayDuplicateRefundedAction({ paymentId, reason: ADMIN_DEFAULT_REASON, reference: values.reference || undefined })
      }
    />
  );
}

/** Turn down a seller's refund request: nothing is refunded and the sale releases on delivery. */
export function DeclineRefundAction({ saleId, amount, order, storeName }: RefundProps & { saleId: string }) {
  return (
    <FormAction
      label="Decline"
      className="flex-1"
      title={`Decline this ${money(amount)} refund?`}
      description={
        <>
          Nothing is refunded to the customer of order {order}. The money stays in the pending earnings of <Store>{storeName}</Store> and
          becomes available when the order is delivered, right away if it already was. The seller is notified.
        </>
      }
      confirmLabel="Decline"
      destructive
      run={() => declineTallabyPayRefundAction({ saleId, reason: ADMIN_DEFAULT_REASON })}
    />
  );
}
