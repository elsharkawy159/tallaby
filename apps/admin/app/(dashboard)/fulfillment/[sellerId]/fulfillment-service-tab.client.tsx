"use client";

import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import type { AgreementRate, FulfillmentPlanView, FulfillmentServiceType } from "@workspace/lib/fulfillment";
import { EmptyState, Panel, PanelBody, PanelHeader, Pill, StatusBadge, date, dateTime, isolate, money } from "@/components/admin-ui";
import {
  SERVICE_LABELS,
  describeChoice,
  formatRatePeriod,
  rateLabel,
} from "../fulfillment.lib";
import { configSummary } from "./fulfillment-detail.lib";
import {
  AgreementDialog,
  ServiceActionDialog,
  type AgreementRow,
  type ServiceRow,
} from "./fulfillment-dialogs.client";

/** One service of one seller: requested vs active, status actions and its agreements. */
export function FulfillmentServiceTab({
  sellerId,
  sellerName,
  serviceType,
  row,
  agreements,
  plans,
}: {
  sellerId: string;
  sellerName: string;
  serviceType: FulfillmentServiceType;
  row: ServiceRow | null;
  agreements: AgreementRow[];
  plans: FulfillmentPlanView[];
}) {
  const plansById = new Map(plans.map((plan) => [plan.id, plan]));
  const [actionOpen, setActionOpen] = useState(false);
  const [agreementDraft, setAgreementDraft] = useState<AgreementRow | "new" | null>(null);
  const requestedConfig = row ? configSummary(row.requestedConfig) : null;
  const activeConfig = row ? configSummary(row.activeConfig) : null;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Panel>
        <PanelHeader
          title={
            <span className="flex flex-wrap items-center gap-2">
              {SERVICE_LABELS[serviceType]}
              {row && <StatusBadge kind="request" status={row.status} />}
            </span>
          }
          description={
            row && `Requested ${dateTime(row.requestedAt)}${row.activatedAt ? ` · activated ${dateTime(row.activatedAt)}` : ""}`
          }
          action={
            row && (
              <Button size="sm" onClick={() => setActionOpen(true)}>
                Update service
              </Button>
            )
          }
        />
        <PanelBody>
          {!row ? (
            <p className="text-sm text-muted-foreground">Not requested. Orders use the default for this service.</p>
          ) : (
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <Choice
                label="Requested by the seller"
                value={describeChoice(row.requestedProvider, row.requestedPlanId, plansById)}
                config={requestedConfig}
              />
              <Choice
                label="Active (orders run under this)"
                value={describeChoice(row.activeProvider, row.activePlanId, plansById)}
                config={activeConfig}
              />
              {row.notes && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">Notes</dt>
                  <dd dir="auto" className="mt-1 text-left whitespace-pre-wrap">
                    {row.notes}
                  </dd>
                </div>
              )}
            </dl>
          )}
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader
          title={`${SERVICE_LABELS[serviceType]} agreements`}
          action={
            <Button size="sm" variant="outline" onClick={() => setAgreementDraft("new")}>
              <Plus aria-hidden />
              New agreement
            </Button>
          }
        />
        <PanelBody className="pt-1 pb-2">
          {agreements.length === 0 ? (
            <EmptyState title="No agreements for this service." hint="Record the agreed terms after contacting the seller." />
          ) : (
            <ul className="divide-y">
              {agreements.map((agreement) => (
                <li key={agreement.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                  <div className="min-w-0 space-y-1 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      {agreement.planId && <span className="font-medium">{plansById.get(agreement.planId)?.nameEn}</span>}
                      <StatusBadge kind="request" status={agreement.status} />
                      {row?.agreementId === agreement.id && <Pill tone="primary">Linked to service</Pill>}
                    </div>
                    <p className="text-muted-foreground">
                      {((agreement.rates ?? []) as AgreementRate[])
                        .map((rate) => `${isolate(rateLabel(rate))}: ${money(rate.amount)}${formatRatePeriod(rate.unit)}`)
                        .join(" · ") || "No rates"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {date(agreement.effectiveFrom)} → {agreement.effectiveTo ? date(agreement.effectiveTo) : "open-ended"}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setAgreementDraft(agreement)}>
                    <Pencil aria-hidden />
                    Edit
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </PanelBody>
      </Panel>

      {actionOpen && row && (
        <ServiceActionDialog
          sellerId={sellerId}
          sellerName={sellerName}
          row={row}
          plansById={plansById}
          agreements={agreements}
          onClose={() => setActionOpen(false)}
        />
      )}
      {agreementDraft && (
        <AgreementDialog
          sellerId={sellerId}
          agreement={agreementDraft === "new" ? null : agreementDraft}
          plans={plans}
          defaultServiceType={serviceType}
          onClose={() => setAgreementDraft(null)}
        />
      )}
    </div>
  );
}

function Choice({ label, value, config }: { label: string; value: string; config: string | null }) {
  return (
    <div className="rounded-xl border p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-medium">{value}</dd>
      {config && <dd className="text-xs text-muted-foreground">{config}</dd>}
    </div>
  );
}
