"use client";

import { ADMIN_DEFAULT_REASON } from "@workspace/lib/admin";
import { FormAction, money } from "@/components/admin-ui";
import {
  markReferralPayoutPaidAction,
  rejectReferralPayoutAction,
  reverseReferralCommissionsAction,
} from "./referrals.server";

const Person = ({ children }: { children: string }) => <bdi className="font-medium text-foreground">{children}</bdi>;

/** Mark paid (transfer reference) and Reject (the seller reads the reason) for one withdrawal request. */
export function ReferralPayoutActions({ payoutId, amount, sellerName }: { payoutId: string; amount: string; sellerName: string }) {
  return (
    <>
      <FormAction
        label="Mark paid"
        variant="default"
        className="flex-1"
        title={`Mark ${money(amount)} as paid?`}
        description={
          <>
            Only after you sent {money(amount)} to <Person>{sellerName}</Person>. The seller is notified.
          </>
        }
        fields={[{ name: "reference", label: "Transfer reference", min: 2, placeholder: "The bank or wallet transaction number" }]}
        confirmLabel="Mark paid"
        run={(values) => markReferralPayoutPaidAction({ payoutId, reference: values.reference ?? "" })}
      />
      <FormAction
        label="Reject"
        className="flex-1"
        title={`Reject this ${money(amount)} withdrawal?`}
        description={
          <>
            {money(amount)} goes back to the balance of <Person>{sellerName}</Person>. The seller sees the reason.
          </>
        }
        fields={[{ name: "reason", label: "Reason", multiline: true, placeholder: "For example: the account name isn't yours" }]}
        confirmLabel="Reject"
        destructive
        run={(values) => rejectReferralPayoutAction({ payoutId, reason: values.reason ?? "" })}
      />
    </>
  );
}

/** "Reverse" on a referred seller: a fake account, its commissions are cancelled. */
export function ReverseCommissionsAction({ referredSellerId, name, commission }: { referredSellerId: string; name: string; commission: string }) {
  return (
    <FormAction
      label="Reverse"
      title={
        <>
          Reverse the commissions of <bdi>{name}</bdi>?
        </>
      }
      description={
        <>
          Cancels every commission and sign-up bonus this seller earned their referrer (now {money(commission)}), and they can never earn
          the bonus again. Use it for fake or duplicate accounts.
        </>
      }
      confirmLabel="Reverse commissions"
      destructive
      run={() => reverseReferralCommissionsAction({ referredSellerId, reason: ADMIN_DEFAULT_REASON })}
    />
  );
}
