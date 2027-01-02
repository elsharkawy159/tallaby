import { Panel, PanelBody, PanelHeader, date, dateTime, money } from "@/components/admin-ui";
import { Fact, FactList } from "../../_components/entity/facts";
import type { Seller } from "../sellers.types";
import { PlatformFeeSummary } from "../../_components/entity/platform-fee.chunks";

const humanize = (key: string) =>
  key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .replace(/^\w/, (c) => c.toUpperCase());

const yesNo = (value: boolean | null | undefined) =>
  value == null ? null : value ? "Yes" : "No";

function formatValue(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) {
    return value.length ? value.map((v) => formatValue(v) ?? "—").join(", ") : null;
  }
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Panel>
      <PanelHeader title={title} />
      <PanelBody className="pt-2 pb-3">
        <FactList>{children}</FactList>
      </PanelBody>
    </Panel>
  );
}

/** Renders every non-empty key of a JSON column; returns null when there's nothing to show. */
function JsonSection({ title, data }: { title: string; data: unknown }) {
  const entries =
    data && typeof data === "object" && !Array.isArray(data)
      ? Object.entries(data as Record<string, unknown>)
          .map(([k, v]) => [k, formatValue(v)] as const)
          .filter(([, v]) => v !== null)
      : [];
  if (entries.length === 0) return null;

  return (
    <Section title={title}>
      {entries.map(([key, value]) => (
        <Fact key={key} label={humanize(key)}>{value}</Fact>
      ))}
    </Section>
  );
}

export function SellerInfoSections({
  seller,
  ownerPhone,
}: {
  seller: Seller;
  ownerPhone: string | null;
}) {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Section title="Business information">
        <Fact label="Business name">{seller.businessName}</Fact>
        <Fact label="Display name">{seller.displayName}</Fact>
        <Fact label="Description">{seller.description || seller.storeDescription}</Fact>
        <Fact label="Tax ID">{seller.taxId}</Fact>
        <Fact label="Registration number">{seller.registrationNumber}</Fact>
        <Fact label="Support email">{seller.supportEmail}</Fact>
        <Fact label="Support phone">{seller.supportPhone}</Fact>
        <Fact label="Owner phone">{ownerPhone}</Fact>
      </Section>

      <Section title="Account & verification">
        <Fact label="Verified store">{yesNo(seller.isVerified)}</Fact>
        <Fact label="Identity verified">{yesNo(seller.identityVerified)}</Fact>
        <Fact label="Identity documents">
          {seller.identityDocsUrl ? (
            <a href={seller.identityDocsUrl} target="_blank" rel="noopener noreferrer" className="text-primary-ink hover:underline">
              Open documents
            </a>
          ) : null}
        </Fact>
        <Fact label="Onboarding">
          {seller.onboardingComplete
            ? "Complete"
            : seller.onboardingStep != null
              ? `In progress (step ${seller.onboardingStep})`
              : null}
        </Fact>
        <Fact label="Seller level">{humanize(seller.sellerLevel)}</Fact>
        <Fact label="Joined">{dateTime(seller.joinDate)}</Fact>
        <Fact label="Last updated">{dateTime(seller.updatedAt)}</Fact>
        <Fact label="Approved categories">{formatValue(seller.approvedCategories)}</Fact>
        <Fact label="Fulfillment options">{formatValue(seller.fulfillmentOptions)}</Fact>
      </Section>

      <Section title="Payouts & platform fee">
        <Fact label="Platform fee">
          <PlatformFeeSummary seller={seller} compact />
        </Fact>
        <Fact label="Free delivery">{yesNo(seller.freeDelivery)}</Fact>
        <Fact label="Payouts enabled">{yesNo(seller.payoutEnabled)}</Fact>
        <Fact label="Payout schedule">{humanize(seller.payoutSchedule)}</Fact>
        <Fact label="Last payout">
          {seller.lastPayoutDate ? `${money(seller.lastPayoutAmount ?? 0)} on ${date(seller.lastPayoutDate)}` : null}
        </Fact>
        <Fact label="Stripe account">{seller.stripeAccountId}</Fact>
        <Fact label="Stripe onboarding">{yesNo(seller.stripeOnboardingComplete)}</Fact>
      </Section>

      {(seller.returnPolicy || seller.shippingPolicy) && (
        <Section title="Policies">
          <Fact label="Return policy">
            {seller.returnPolicy && <span className="whitespace-pre-line">{seller.returnPolicy}</span>}
          </Fact>
          <Fact label="Shipping policy">
            {seller.shippingPolicy && <span className="whitespace-pre-line">{seller.shippingPolicy}</span>}
          </Fact>
        </Section>
      )}

      <JsonSection title="Tax information" data={seller.taxInformation} />
      <JsonSection title="Verification details" data={seller.verificationDetails} />
      <JsonSection title="Fee structure" data={seller.feeStructure} />
      <JsonSection title="External IDs" data={seller.externalIds} />
    </div>
  );
}
