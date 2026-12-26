import { Suspense } from "react";
import { connection } from "next/server";
import { Package } from "lucide-react";
import { logServerError } from "@workspace/db/log";
import { FULFILLMENT_SERVICE_TYPES, getPlanPricingLabel, type FulfillmentPlanView } from "@workspace/lib/fulfillment";
import { AdminPage, LoadError, PageSkeleton, Panel, PanelBody, PanelHeader, Pill } from "@/components/admin-ui";
import { IdentityHeader } from "../../_components/entity/identity-header";
import { SERVICE_LABELS } from "../fulfillment.lib";
import { getFulfillmentPlans } from "../fulfillment.server";
import { NewPlanButton, PlanControls } from "./plans.client";

export const metadata = { title: "Fulfillment plans" };
export const instant = true;

/** The catalog sellers choose from during onboarding, by service. */
export default function FulfillmentPlansPage() {
  return (
    <AdminPage
      header={
        <IdentityHeader
          back={{ href: "/fulfillment", label: "Fulfillment" }}
          icon={Package}
          title="Fulfillment plans"
          subtitle="The catalog sellers choose from during onboarding. Leave pricing empty until it has been agreed: sellers then see “Pricing will be discussed with our team”."
          actions={<NewPlanButton />}
        />
      }
    >
      <Suspense fallback={<PageSkeleton kind="form" />}>
        <FulfillmentPlansContent />
      </Suspense>
    </AdminPage>
  );
}

async function FulfillmentPlansContent() {
  // A prefetch stops here: a session check cut short there would read as a failure.
  await connection();
  let plans: FulfillmentPlanView[];
  try {
    plans = await getFulfillmentPlans();
  } catch (error) {
    logServerError("admin", "fulfillment plans failed", {}, error);
    return <LoadError message="The plans could not be loaded." />;
  }
  return FULFILLMENT_SERVICE_TYPES.map((type) => {
    const rows = plans.filter((plan) => plan.serviceType === type);
    return (
      <Panel key={type}>
        <PanelHeader title={SERVICE_LABELS[type]} />
        <PanelBody className="pt-1 pb-2">
          {rows.length === 0 ? (
            <p className="py-3 text-sm text-muted-foreground">
              No plans. Sellers can&apos;t choose Tallaby for this service until one is active.
            </p>
          ) : (
            <ul className="divide-y">
              {rows.map((plan) => (
                <PlanRow key={plan.id} plan={plan} />
              ))}
            </ul>
          )}
        </PanelBody>
      </Panel>
    );
  });
}

function PlanRow({ plan }: { plan: FulfillmentPlanView }) {
  const details = [
    getPlanPricingLabel(plan.pricing, "en") ?? "No pricing configured",
    `${plan.features.length} ${plan.features.length === 1 ? "feature" : "features"}`,
    plan.limits && "limits set",
    `order ${plan.sortOrder}`,
  ];
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
      <div className="min-w-0 flex-1 basis-56">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="font-medium">{plan.nameEn}</span>
          <bdi className="text-muted-foreground">{plan.nameAr}</bdi>
          {!plan.isActive && <Pill>Inactive</Pill>}
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          <code>{plan.code}</code> · {details.filter(Boolean).join(" · ")}
        </p>
      </div>
      <PlanControls plan={plan} />
    </li>
  );
}
