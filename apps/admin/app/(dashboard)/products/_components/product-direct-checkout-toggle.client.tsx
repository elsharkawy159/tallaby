"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Label } from "@workspace/ui/components/label";
import { Switch } from "@workspace/ui/components/switch";
import { updateProductDirectCheckout } from "@/actions/products";

interface ProductDirectCheckoutToggleProps {
  productId: string;
  directCheckout: boolean;
}

export function ProductDirectCheckoutToggle({
  productId,
  directCheckout,
}: ProductDirectCheckoutToggleProps) {
  const router = useRouter();
  const [checked, setChecked] = useState(directCheckout);
  const [isPending, startTransition] = useTransition();

  const handleChange = (next: boolean) => {
    setChecked(next);
    startTransition(async () => {
      const result = await updateProductDirectCheckout(productId, next).catch(() => null);

      if (result?.success) {
        toast.success(
          next ? "Direct checkout enabled" : "Direct checkout disabled"
        );
        router.refresh();
        return;
      }

      setChecked(!next);
      toast.error(result?.error || "Failed to update direct checkout");
    });
  };

  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <Label htmlFor="direct-checkout" className="cursor-pointer">
          Direct checkout
        </Label>
        <p className="mt-1 text-xs text-muted-foreground">Its page shows Buy now and goes straight to checkout.</p>
      </div>
      <Switch id="direct-checkout" checked={checked} onCheckedChange={handleChange} disabled={isPending} />
    </div>
  );
}
