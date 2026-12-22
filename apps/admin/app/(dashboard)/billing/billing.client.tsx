"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { billingSettingsSchema } from "@workspace/lib/admin";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { updateBillingSettingsAction } from "./billing.server";

export function BillingSettingsForm({ rateOverride }: { rateOverride: number | null }) {
  const router = useRouter();
  const [rate, setRate] = useState(rateOverride === null ? "" : String(rateOverride));
  const [pending, startTransition] = useTransition();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const input = {
      rateOverride: rate.trim() === "" ? null : Number(rate),
    };
    const parsed = billingSettingsSchema.safeParse(input);
    if (!parsed.success) {
      toast.error("Check the fixed rate (10 to 500).");
      return;
    }
    startTransition(async () => {
      const result = await updateBillingSettingsAction(parsed.data);
      if (result.success) {
        toast.success(result.message);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="billing-rate">Fixed rate, EGP per USD (optional)</Label>
        <Input
          id="billing-rate"
          inputMode="decimal"
          placeholder="Empty = use the latest fetched rate"
          value={rate}
          onChange={(event) => setRate(event.target.value)}
        />
        <p className="text-xs text-muted-foreground">Replaces the fetched rate until you clear it. Only the AI cost estimates and tallaby.com read it.</p>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save settings"}
      </Button>
    </form>
  );
}
