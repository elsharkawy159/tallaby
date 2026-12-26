"use client";

import { ADMIN_DEFAULT_REASON } from "@workspace/lib/admin";
import { FormAction, money } from "@/components/admin-ui";
import {
  markTallabyPayPayoutPaidAction,
  rejectTallabyPayPayoutAction,
  reverseTallabyPayPayoutAction,
} from "../tallaby-pay.server";

interface PayoutProps {
  payoutId: string;
  amount: string;
  storeName: string;
  sellerName: string;
}

const Person = ({ children }: { children: string }) => <bdi className="font-medium text-foreground">{children}</bdi>;

/** Mark paid (reference required) and Reject (the seller reads the reason) for one open request. */
export function PayoutQueueActions({
  payoutId,
  amount,
  storeName,
  sellerName,
  holderName,
  canPay,
}: PayoutProps & { holderName: string | null; canPay: boolean }) {
  return (
    <>
      <FormAction
        label="Mark paid"
        variant="default"
        className="flex-1"
        disabled={!canPay}
        title={`Mark ${money(amount)} as paid?`}
        description={
          <>
            Only after the transfer to <Person>{holderName ?? sellerName}</Person> went out from Tallaby&apos;s account. This takes{" "}
            {money(amount)} out of the available earnings of <Person>{storeName}</Person>, emails the seller and is logged.
          </>
        }
        fields={[{ name: "reference", label: "Transfer reference", min: 2, placeholder: "The bank or wallet transaction number" }]}
        confirmLabel="Mark paid"
        run={(values) => markTallabyPayPayoutPaidAction({ payoutId, reference: values.reference ?? "" })}
      />
      <FormAction
        label="Reject"
        className="flex-1"
        title={`Reject this ${money(amount)} withdrawal?`}
        description={
          <>
            {money(amount)} goes back to the available earnings of <Person>{storeName}</Person>. <Person>{sellerName}</Person> sees your
            reason by email and in Earnings.
          </>
        }
        fields={[
          { name: "reason", label: "Reason", multiline: true, placeholder: "For example: the holder name doesn't match the verified identity" },
        ]}
        confirmLabel="Reject"
        destructive
        run={(values) => rejectTallabyPayPayoutAction({ payoutId, reason: values.reason ?? "" })}
      />
    </>
  );
}

/** A paid transfer came back: the amount returns to available earnings. */
export function ReversePayoutAction({ payoutId, amount, storeName, sellerName }: PayoutProps) {
  return (
    <FormAction
      label="Reverse"
      title={`Reverse this ${money(amount)} withdrawal?`}
      description={
        <>
          Only when the transfer to <Person>{sellerName}</Person> bounced back to Tallaby. {money(amount)} returns to the available
          earnings of <Person>{storeName}</Person>.
        </>
      }
      confirmLabel="Reverse"
      destructive
      run={() => reverseTallabyPayPayoutAction({ payoutId, reason: ADMIN_DEFAULT_REASON })}
    />
  );
}
