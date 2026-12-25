import Link from "next/link";
import { Button } from "@workspace/ui/components/button";
import { Panel, PanelBody, PanelHeader, Pill, statusMeta } from "@/components/admin-ui";
import { serviceChips } from "@workspace/lib/fulfillment";
import type { SellerFulfillmentOverview } from "@workspace/lib/fulfillment/server";
import { MODEL_LABELS, REVIEW_LABELS, SERVICE_LABELS, STATUS_LABELS } from "../../fulfillment/fulfillment.lib";

/**
 * Summary of the seller's fulfillment services. Reviewing, activating and
 * agreements live on /fulfillment/[sellerId] (docs/admin-saas.md §3.1).
 */
export function SellerFulfillmentSummary({
  sellerId,
  overview,
}: {
  sellerId: string;
  overview: SellerFulfillmentOverview;
}) {
  const { profile, services } = overview;
  const chips = serviceChips(
    services.map((row) => ({
      serviceType: row.serviceType,
      status: row.status,
      requestedProvider: row.requestedProvider,
      activeProvider: row.activeProvider,
      requestedAt: row.requestedAt,
    }))
  );

  return (
    <Panel>
      <PanelHeader
        title="Fulfillment"
        description={
          profile
            ? `${MODEL_LABELS[profile.model]} · ${REVIEW_LABELS[profile.reviewStatus]}`
            : services.length
              ? "Requested from the dashboard"
              : "No services requested"
        }
        action={
          <Button asChild variant="outline" size="sm">
            <Link href={`/fulfillment/${sellerId}`}>Open fulfillment</Link>
          </Button>
        }
      />
      <PanelBody className="flex-row flex-wrap gap-2">
        {chips.map(({ serviceType, service }) => (
          <Link
            key={serviceType}
            href={`/fulfillment/${sellerId}?tab=${serviceType}`}
            className="rounded-full outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Pill tone={service ? statusMeta("request", service.status).tone : "neutral"} className={service ? undefined : "border-dashed"}>
              {SERVICE_LABELS[serviceType]}: {service ? STATUS_LABELS[service.status].toLowerCase() : "not requested"}
            </Pill>
          </Link>
        ))}
      </PanelBody>
    </Panel>
  );
}
