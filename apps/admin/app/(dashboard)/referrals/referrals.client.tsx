"use client";

import { useState } from "react";
import type { BothRewarded } from "@workspace/lib/admin/server";
import { Button } from "@workspace/ui/components/button";
import { FormAction, money } from "@/components/admin-ui";
import {
  markReferralPayoutPaidAction,
  previewPartnerReopeningAction,
  rejectPartnerIdentityAction,
  rejectReferralPayoutAction,
  reverseReferralCommissionAction,
  reverseReferralCommissionsAction,
  setPartnerStatusAction,
  verifyPartnerIdentityAction,
} from "./referrals.server";
import { RewardBothTick } from "./reward-both.client";
import { NO_ANSWER } from "./terms.lib";

const Person = ({ children }: { children: string }) => <bdi className="font-medium text-foreground">{children}</bdi>;

/** In place of the buttons on the admin's own account. The server refuses it too (`own_account`). */
export const OwnAccountNote = () => <p className="text-xs text-muted-foreground">This is your account. Another admin must decide.</p>;

/** Mark paid (transfer reference) and Reject (the partner reads the reason) for one withdrawal request. */
export function ReferralPayoutActions({
  payoutId,
  amount,
  partnerName,
  closed,
}: {
  payoutId: string;
  amount: string;
  partnerName: string;
  /** The account is closed: nobody is told, and a refused amount is given up. */
  closed: boolean;
}) {
  return (
    <>
      <FormAction
        label="Mark paid"
        variant="default"
        className="flex-1"
        title={`Mark ${money(amount)} as paid?`}
        description={
          <>
            Only after you sent {money(amount)} to <Person>{partnerName}</Person>.{" "}
            {closed ? "Their account is closed, so the payment details are deleted. Save them first if you need them." : "They are notified."}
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
          closed ? (
            <>
              <Person>{partnerName}</Person> closed their account, so {money(amount)} is given up and the payment details are deleted. This can&apos;t be
              undone.
            </>
          ) : (
            <>
              {money(amount)} goes back to the balance of <Person>{partnerName}</Person>. They see the reason.
            </>
          )
        }
        fields={[{ name: "reason", label: "Reason", multiline: true, placeholder: "For example: the account name isn't yours" }]}
        confirmLabel="Reject"
        destructive
        run={(values) => rejectReferralPayoutAction({ payoutId, reason: values.reason ?? "" })}
      />
    </>
  );
}

/** Verify and Reject for one waiting ID. `submittedAt` names the ID on the card: a newer one is never decided by mistake. */
export function PartnerIdentityActions({ partnerId, submittedAt, legalName }: { partnerId: string; submittedAt: string; legalName: string }) {
  return (
    <>
      <FormAction
        label="Verify"
        variant="default"
        className="flex-1"
        title="Verify this ID?"
        description={
          <>
            <Person>{legalName}</Person> can then withdraw, only to an account in this name. They are notified.
          </>
        }
        confirmLabel="Verify"
        run={() => verifyPartnerIdentityAction({ partnerId, submittedAt })}
      />
      <FormAction
        label="Reject"
        className="flex-1"
        title="Reject this ID?"
        description="They see the reason and can send the ID again."
        fields={[{ name: "reason", label: "Reason", multiline: true, placeholder: "For example: the name doesn't match the ID" }]}
        confirmLabel="Reject"
        destructive
        run={(values) => rejectPartnerIdentityAction({ partnerId, submittedAt, reason: values.reason ?? "" })}
      />
    </>
  );
}

/** Suspend an active partner, or open a suspended or closed account again. */
export function PartnerStatusAction({ partnerId, name, status }: { partnerId: string; name: string; status: "active" | "suspended" | "closed" }) {
  if (status === "active") {
    return (
      <FormAction
        label="Suspend"
        title={
          <>
            Suspend <bdi>{name}</bdi>?
          </>
        }
        description="They can't withdraw, and they see the reason. Their merchants still earn them commission."
        fields={[{ name: "reason", label: "Reason", multiline: true, placeholder: "For example: we are checking the stores you brought" }]}
        confirmLabel="Suspend"
        destructive
        run={(values) => setPartnerStatusAction({ partnerId, status: "suspended", reason: values.reason ?? "" })}
      />
    );
  }
  return <ReopenAction partnerId={partnerId} name={name} closed={status === "closed"} />;
}

/** A closed partner earns from their merchants again, so the admin first sees which of them also count for an employee. */
function ReopenAction({ partnerId, name, closed }: { partnerId: string; name: string; closed: boolean }) {
  const [shared, setShared] = useState<BothRewarded | "failed" | null>(null);
  const [rewardBoth, setRewardBoth] = useState(false);
  const noAnswer = () => ({ success: false as const, error: NO_ANSWER });
  const look = async () => {
    if (!closed) return;
    setShared(null);
    setRewardBoth(false);
    const result = await previewPartnerReopeningAction({ partnerId }).catch(noAnswer);
    setShared(result.success ? result.preview : "failed");
  };
  const found = shared === "failed" ? null : shared;
  return (
    <FormAction
      label="Reopen"
      title={
        <>
          Reopen the account of <bdi>{name}</bdi>?
        </>
      }
      description={closed ? "They join again with their name and phone. The balance they gave up stays given up." : "They can withdraw again."}
      fields={[{ name: "reason", label: "Reason, for the audit log", multiline: true }]}
      onOpen={() => void look()}
      blocked={closed && (!found || (found.rewardsBoth > 0 && !rewardBoth))}
      confirmLabel="Reopen"
      run={async (values) => {
        const result = await setPartnerStatusAction({ partnerId, status: "active", reason: values.reason ?? "", rewardBoth: rewardBoth && found ? found.rewardKey : null }).catch(noAnswer);
        // What the admin saw may be old: the merchants are counted again.
        if (!result.success && result.error !== NO_ANSWER) await look();
        return result;
      }}
    >
      {closed && (
        <div aria-live="polite">
          {shared === null && <p className="text-[13px] text-muted-foreground">Checking their merchants...</p>}
          {shared === "failed" && (
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[13px] text-destructive-foreground">Their merchants couldn&apos;t be checked.</p>
              <Button size="sm" variant="outline" onClick={() => void look()}>
                Try again
              </Button>
            </div>
          )}
          {found && <RewardBothTick shared={found} checked={rewardBoth} disabled={false} onChange={setRewardBoth} />}
        </div>
      )}
    </FormAction>
  );
}

const REVERSE_REASON = [{ name: "reason", label: "Reason", multiline: true, placeholder: "For example: a fake store" }];

/** "Reverse" on a merchant: a fake account, all its commissions are cancelled. */
export function ReverseCommissionsAction({
  merchantAccountId,
  name,
  commission,
  deleted,
}: {
  merchantAccountId: string;
  name: string;
  commission: string;
  deleted: boolean;
}) {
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
          Cancels every commission this merchant earned the partner (now {money(commission)}).
          {!deleted && " They never earn the partner anything again."} The partner sees the reason. Use it for fake or duplicate accounts.
        </>
      }
      fields={REVERSE_REASON}
      confirmLabel="Reverse commissions"
      destructive
      run={(values) => reverseReferralCommissionsAction({ merchantAccountId, reason: values.reason ?? "" })}
    />
  );
}

/** "Reverse" on one commission. */
export function ReverseCommissionAction({ commissionId, amount }: { commissionId: string; amount: string }) {
  return (
    <FormAction
      label="Reverse"
      title={`Reverse this ${money(amount)} commission?`}
      description="Only this one is cancelled. The merchant's next payments still earn commission. The partner sees the reason."
      fields={REVERSE_REASON}
      confirmLabel="Reverse commission"
      destructive
      run={(values) => reverseReferralCommissionAction({ commissionId, reason: values.reason ?? "" })}
    />
  );
}
