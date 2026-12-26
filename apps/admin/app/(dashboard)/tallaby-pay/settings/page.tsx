import { Suspense } from "react";
import { piastresToAmount } from "@workspace/lib/tallaby-pay";
import { Note, PageSkeleton, Panel, PanelBody, PanelHeader, dateTime } from "@/components/admin-ui";
import { PayLoadError } from "../tallaby-pay.chunks";
import { loadTallabyPaySettings } from "../tallaby-pay.data";
import { TallabyPaySettingsEditor } from "./settings.client";

export const metadata = { title: "Tallaby Pay settings" };
export const instant = true;

/** Fee, hold days, minimum withdrawal (billing_settings, 0175) and the launch switch. Same permission as Billing. */
export default function TallabyPaySettingsPage() {
  return (
    <div className="w-full max-w-3xl">
      <Suspense fallback={<PageSkeleton kind="form" />}>
        <TallabyPaySettingsContent />
      </Suspense>
    </div>
  );
}

async function TallabyPaySettingsContent() {
  const result = await loadTallabyPaySettings();
  if (!result.data) return <PayLoadError error={result.error} />;
  const { settings, lastChange } = result.data;
  const initial = {
    feeBps: settings.feeBps,
    holdDays: settings.holdDays,
    minPayout: piastresToAmount(settings.minPayoutPiastres),
    live: settings.live,
  };
  return (
    <Panel>
      <PanelHeader
        title="Fee, hold and withdrawals"
        description="Each order keeps the fee and hold it was placed with, so a change here applies to new orders only."
      />
      <PanelBody className="gap-5">
        {/* Keyed by the saved values: a save starts the form again from them. */}
        <TallabyPaySettingsEditor key={JSON.stringify(initial)} initial={initial} />
        <Note>
          {lastChange ? (
            <>
              Last changed {dateTime(lastChange.at)}
              {lastChange.by && (
                <>
                  {" "}
                  by <bdi>{lastChange.by}</bdi>
                </>
              )}
              .
            </>
          ) : (
            "Never changed from here."
          )}
        </Note>
      </PanelBody>
    </Panel>
  );
}
