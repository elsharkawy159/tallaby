"use client";

import { useState } from "react";
import { billingSettingsSchema } from "@workspace/lib/admin";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { FormAction, SaveBar } from "@/components/admin-ui";
import { updateBillingSettingsAction } from "./billing.server";

/** The fixed exchange rate; empty uses the latest fetched one. */
export function BillingSettingsForm({ rateOverride, note }: { rateOverride: number | null; note?: React.ReactNode }) {
  const [rate, setRate] = useState(rateOverride === null ? "" : String(rateOverride));
  const parsed = billingSettingsSchema.safeParse({ rateOverride: rate.trim() === "" ? null : Number(rate) });
  const next = parsed.success ? parsed.data.rateOverride : undefined;
  const dirty = next !== rateOverride;

  return (
    <>
      <div className="max-w-sm space-y-1.5 px-4 pb-5 sm:px-5">
        <Label htmlFor="billing-rate">Fixed rate, EGP for $1 (optional)</Label>
        <Input
          id="billing-rate"
          inputMode="decimal"
          placeholder="Empty = the latest fetched rate"
          value={rate}
          aria-invalid={!parsed.success}
          onChange={(event) => setRate(event.target.value)}
        />
        <p className={parsed.success ? "text-xs text-muted-foreground" : "text-xs text-destructive-foreground"}>
          {parsed.success ? "Replaces the fetched rate until you clear it." : "A number from 10 to 500, or empty."}
        </p>
      </div>
      <SaveBar dirty={dirty} note={note}>
        <FormAction
          label="Save rate"
          variant="default"
          size="default"
          disabled={!dirty || !parsed.success}
          title={next == null ? "Go back to the fetched rate?" : `Use $1 = ${next} EGP?`}
          description="Visitors see it in the dollar figures on tallaby.com, and Admin uses it for AI costs. No seller's price or balance changes."
          confirmLabel="Save"
          run={() => updateBillingSettingsAction({ rateOverride: next })}
        />
      </SaveBar>
    </>
  );
}
