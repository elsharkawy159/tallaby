import { Suspense } from "react";
import { piastresToAmount } from "@workspace/lib/tallaby-pay";
import { Card, CardContent } from "@workspace/ui/components/card";
import { loadTallabyPaySettings } from "../tallaby-pay.data";
import { LoadError } from "../tallaby-pay.ui";
import { TallabyPaySettingsEditor } from "./settings.client";
import { FormSkeleton } from "../../_components/skeletons/page-skeletons";

export const metadata = { title: "Tallaby Pay settings" };
export const instant = true;

/** Fee, hold days, minimum withdrawal (billing_settings, 0175) and the launch switch. Same permission as Billing. */
export default function TallabyPaySettingsPage() {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <TallabyPaySettingsContent />
    </Suspense>
  );
}

async function TallabyPaySettingsContent() {
  const result = await loadTallabyPaySettings();
  if (!result.data) return <LoadError error={result.error} />;
  const s = result.data;
  return (
    <Card>
      <CardContent className="py-6">
        <TallabyPaySettingsEditor
          initial={{ feeBps: s.feeBps, holdDays: s.holdDays, minPayout: piastresToAmount(s.minPayoutPiastres), live: s.live }}
        />
      </CardContent>
    </Card>
  );
}
