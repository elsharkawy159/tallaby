"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { updateProductStatus } from "@/actions/products";
import { canApproveProduct, canRejectProduct, statusChangeMessage } from "../products.lib";
import type { ProductStatus } from "../products.types";

/** Approve is the product page's one orange button, there only while it is needed. */
export function ProductStatusActions({ productId, status }: { productId: string; status: ProductStatus }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const change = (next: ProductStatus) =>
    startTransition(async () => {
      const result = await updateProductStatus(productId, next).catch(() => null);
      if (!result?.success) {
        toast.error(result?.error || "Failed to update product status");
        return;
      }
      toast.success(statusChangeMessage(next));
      router.refresh();
    });

  return (
    <>
      {canRejectProduct(status) && (
        <Button size="sm" variant="outline" onClick={() => change("rejected")} disabled={isPending} className="text-destructive-foreground">
          <X className="size-4" aria-hidden />
          Reject
        </Button>
      )}
      {canApproveProduct(status) && (
        <Button size="sm" onClick={() => change("active")} disabled={isPending}>
          <Check className="size-4" aria-hidden />
          Approve
        </Button>
      )}
    </>
  );
}
