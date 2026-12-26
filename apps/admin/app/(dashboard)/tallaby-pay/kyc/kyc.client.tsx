"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { LoaderCircle } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { FormAction } from "@/components/admin-ui";
import { rejectTallabyPayKycAction, verifyTallabyPayKycAction } from "../tallaby-pay.server";

/** Verify: one click, logged. */
export function VerifyKycButton({ sellerId }: { sellerId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const verify = () =>
    startTransition(async () => {
      const result = await verifyTallabyPayKycAction({ sellerId });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message);
      router.refresh();
    });
  return (
    <Button size="sm" className="flex-1" onClick={verify} disabled={pending}>
      {pending && <LoaderCircle className="animate-spin" aria-hidden />}
      Verify
    </Button>
  );
}

/** Turns an identity down, or takes back one verified before. The seller gets the reason by email. */
export function RejectKycAction({
  sellerId,
  sellerName,
  legalName,
  revoke = false,
}: {
  sellerId: string;
  sellerName: string;
  legalName: string;
  revoke?: boolean;
}) {
  const verb = revoke ? "Revoke" : "Reject";
  return (
    <FormAction
      label={verb}
      className={revoke ? undefined : "flex-1"}
      title={
        <>
          {verb} the identity of <bdi>{legalName}</bdi>?
        </>
      }
      description={
        <>
          <bdi className="font-medium text-foreground">{sellerName}</bdi> can&apos;t ask for new withdrawals until they send their details
          again and you verify them. They get your reason by email. Open withdrawals are not touched: reject them in Withdrawals.
        </>
      }
      fields={[{ name: "reason", label: "Reason", multiline: true, placeholder: "For example: the name doesn't match the ID number" }]}
      confirmLabel={verb}
      destructive
      run={(values) => rejectTallabyPayKycAction({ sellerId, reason: values.reason ?? "" })}
    />
  );
}
