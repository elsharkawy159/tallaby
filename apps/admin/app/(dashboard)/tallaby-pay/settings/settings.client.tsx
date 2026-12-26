"use client";

import { useState } from "react";
import { ADMIN_DEFAULT_REASON } from "@workspace/lib/admin";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { Switch } from "@workspace/ui/components/switch";
import { FormAction } from "@/components/admin-ui";
import { bpsPercent } from "../tallaby-pay.lib";
import { updateTallabyPaySettingsAction } from "../tallaby-pay.server";

export type TallabyPaySettingsForm = { feeBps: number; holdDays: number; minPayout: string; live: boolean };

/** Fee, hold days, minimum withdrawal and the launch switch, saved together. */
export function TallabyPaySettingsEditor({ initial }: { initial: TallabyPaySettingsForm }) {
  const [feeBps, setFeeBps] = useState(String(initial.feeBps));
  const [holdDays, setHoldDays] = useState(String(initial.holdDays));
  const [minPayout, setMinPayout] = useState(initial.minPayout);
  const [live, setLive] = useState(initial.live);
  const fee = feeBps.trim() === "" ? NaN : Number(feeBps);
  const next = { feeBps: feeBps.trim(), holdDays: holdDays.trim(), minPayout: minPayout.trim(), live };
  const changedLive = live !== initial.live;
  const changed =
    changedLive || next.feeBps !== String(initial.feeBps) || next.holdDays !== String(initial.holdDays) || next.minPayout !== initial.minPayout;
  const liveWarning = live ? "This turns Tallaby Pay on for every store that has the app." : "This turns Tallaby Pay off at checkout.";

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="tp-fee">Fee (basis points)</Label>
          <Input id="tp-fee" inputMode="numeric" value={feeBps} onChange={(event) => setFeeBps(event.target.value)} />
          <p className="text-xs text-muted-foreground tabular-nums">
            {Number.isInteger(fee) && fee >= 0 && fee <= 2000 ? `${bpsPercent(fee)} of each payment` : "0 to 2000"}
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="tp-hold">Hold after delivery (days)</Label>
          <Input id="tp-hold" inputMode="numeric" value={holdDays} onChange={(event) => setHoldDays(event.target.value)} />
          <p className="text-xs text-muted-foreground">0 to 60. Owner: 0.</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="tp-min">Minimum withdrawal (EGP)</Label>
          <Input id="tp-min" inputMode="decimal" value={minPayout} onChange={(event) => setMinPayout(event.target.value)} />
          <p className="text-xs text-muted-foreground">Owner: 500.</p>
        </div>
      </div>
      <div className="flex items-start justify-between gap-4 rounded-xl border p-4">
        <div className="space-y-1">
          <Label htmlFor="tp-live">Tallaby Pay is live</Label>
          <p className="text-[13px] text-muted-foreground">
            Off: no store can turn the app on and checkout doesn&apos;t offer it. Turn it on only after the owner&apos;s go-ahead.
          </p>
        </div>
        <Switch id="tp-live" checked={live} onCheckedChange={setLive} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <FormAction
          label="Save settings"
          variant="default"
          size="default"
          disabled={!changed}
          title="Save these settings?"
          description={
            <>
              New orders use them right away, and the change is logged.
              {changedLive && <b className="mt-2 block font-semibold text-destructive-foreground">{liveWarning}</b>}
            </>
          }
          confirmLabel="Save"
          run={() => updateTallabyPaySettingsAction({ ...next, reason: ADMIN_DEFAULT_REASON })}
        />
        {changedLive && <p className="text-[13px] font-medium text-destructive-foreground">{liveWarning}</p>}
      </div>
    </>
  );
}
