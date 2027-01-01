"use client";

import { useId } from "react";
import type { BothRewarded } from "@workspace/lib/admin/server";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { Label } from "@workspace/ui/components/label";
import { rewardBothTexts } from "./terms.lib";

/** The admin's yes to merchants that would reward this partner and an employee. Nothing when there are none. */
export function RewardBothTick({ shared, checked, disabled, onChange }: { shared: BothRewarded; checked: boolean; disabled: boolean; onChange: (checked: boolean) => void }) {
  const id = useId();
  if (!shared.rewardsBoth) return null;
  const { why, label } = rewardBothTexts(shared.rewardsBoth);
  return (
    <div className="space-y-2">
      <p id={`${id}-why`} className="text-[13px] text-muted-foreground">
        {why}
      </p>
      <div className="flex items-start gap-2.5">
        <Checkbox id={id} className="mt-0.5" checked={checked} disabled={disabled} aria-describedby={`${id}-why`} onCheckedChange={(value) => onChange(value === true)} />
        <Label htmlFor={id} className="leading-5">
          {label}
        </Label>
      </div>
    </div>
  );
}
