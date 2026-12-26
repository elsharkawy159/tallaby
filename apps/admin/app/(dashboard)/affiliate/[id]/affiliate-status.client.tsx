"use client";

import { setAffiliateStatus } from "@/actions/affiliates";
import { FormAction } from "@/components/admin-ui";

/** Turns the affiliate and their promo code on or off. Past orders and commissions never change. */
export function AffiliateStatusAction({ affiliateId, name, active }: { affiliateId: string; name: string; active: boolean }) {
  const verb = active ? "Disable" : "Enable";
  return (
    <FormAction
      label={verb}
      title={
        <>
          {verb} <bdi>{name}</bdi>?
        </>
      }
      description={
        active
          ? "Their promo code stops working: no new order can use it. All past orders and commissions stay as they are."
          : "Their promo code works again: new orders can use it and earn commission. Past data doesn't change."
      }
      confirmLabel={`${verb} affiliate`}
      destructive={active}
      run={async () => {
        const result = await setAffiliateStatus({ affiliateId, status: active ? "inactive" : "active" });
        if (!result.success) return result;
        return { success: true, message: active ? "Affiliate disabled. Their code can no longer be used." : "Affiliate enabled. Their code can be used again." };
      }}
    />
  );
}
