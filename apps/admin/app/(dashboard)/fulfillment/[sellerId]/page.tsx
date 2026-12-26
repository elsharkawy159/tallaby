import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { db, eq, sellers, users } from "@workspace/db";
import {
  FULFILLMENT_SERVICE_TYPES,
  fulfillmentQueueQuery,
  isOpenFulfillmentStatus,
  parseFulfillmentQueueFilters,
  queueNeighbours,
} from "@workspace/lib/fulfillment";
import { getGovernorateLabel } from "@workspace/lib/shipping";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { AdminPage, LoadError, PageSkeleton, Panel, PanelBody, PanelHeader, UrlTabs, dateTime, pickTab } from "@/components/admin-ui";
import { Fact, FactList } from "../../_components/entity/facts";
import { IdentityHeader } from "../../_components/entity/identity-header";
import { getSellerFulfillment } from "../fulfillment.server";
import { getFulfillmentQueueIds } from "../fulfillment.data";
import { MODEL_LABELS, SERVICE_LABELS } from "../fulfillment.lib";
import { DETAIL_LABELS, formatDetail } from "./fulfillment-detail.lib";
import { ReviewControl } from "./fulfillment-dialogs.client";
import { FulfillmentServiceTab } from "./fulfillment-service-tab.client";

export const metadata = { title: "Seller fulfillment" };
export const instant = true;

interface PageProps {
  params: Promise<{ sellerId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** All five services of one seller in one place (docs/admin-saas.md §3.1). */
export default function SellerFulfillmentPage({ params, searchParams }: PageProps) {
  // Every line of this page names the seller, so all of it streams.
  return (
    <Suspense fallback={<PageSkeleton kind="detail" />}>
      <SellerFulfillmentContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function SellerFulfillmentContent({ params, searchParams }: PageProps) {
  const [{ sellerId }, raw] = await Promise.all([params, searchParams]);
  if (!UUID_RE.test(sellerId)) notFound();
  await getCurrentAdminUser();

  const filters = parseFulfillmentQueueFilters(raw);
  const [seller, overview, queueIds] = await Promise.all([
    db
      .select({ businessName: sellers.businessName, supportPhone: sellers.supportPhone, email: users.email })
      .from(sellers)
      .innerJoin(users, eq(users.id, sellers.id))
      .where(eq(sellers.id, sellerId))
      .limit(1)
      .then((rows) => rows[0] ?? null),
    getSellerFulfillment(sellerId),
    getFulfillmentQueueIds(filters),
  ]);
  if (!seller) notFound();

  const services = overview?.services ?? [];
  const byType = new Map(services.map((row) => [row.serviceType, row]));
  // Without an explicit tab, open the filtered service or the first one that needs action.
  const defaultService =
    filters.service ??
    services.find((row) => isOpenFulfillmentStatus(row.status))?.serviceType ??
    services[0]?.serviceType ??
    FULFILLMENT_SERVICE_TYPES[0];
  const tabKeys = [defaultService, ...FULFILLMENT_SERVICE_TYPES.filter((type) => type !== defaultService)];
  const active = pickTab(raw.tab, tabKeys);
  const queueQuery = fulfillmentQueueQuery({ ...filters, page: 1 });
  const { previous, next, position } = queueNeighbours(queueIds, sellerId);
  const profile = overview?.profile ?? null;
  const details = (profile?.operationalDetails ?? {}) as Record<string, unknown>;
  const pickup = profile?.pickupAddress as Record<string, string> | null | undefined;
  const dropsOffInventory = services.some((row) => row.serviceType === "storage" && row.requestedProvider === "tallaby");

  const name = seller.businessName || "Unnamed seller";

  return (
    <AdminPage
      header={
        <IdentityHeader
          back={{ href: `/fulfillment${queueQuery}`, label: "Fulfillment" }}
          avatar={{ kind: "person", name, seed: sellerId }}
          title={name}
          subtitle={
            <span className="[overflow-wrap:anywhere]">
              {[seller.supportPhone, seller.email].filter(Boolean).join(" · ")}
              {(seller.supportPhone || seller.email) && " · "}
              <Link href={`/sellers/${sellerId}`} className="font-medium text-primary-ink hover:underline">
                Seller account
              </Link>
            </span>
          }
          actions={
            <div className="flex items-center gap-2">
              {position && (
                <span className="text-[13px] text-muted-foreground tabular-nums">
                  {position} of {queueIds.length}
                </span>
              )}
              <QueueStep href={previous && `/fulfillment/${previous}${queueQuery}`}>
                <ChevronLeft aria-hidden /> Previous
              </QueueStep>
              <QueueStep href={next && `/fulfillment/${next}${queueQuery}`}>
                Next <ChevronRight aria-hidden />
              </QueueStep>
            </div>
          }
        />
      }
    >
      {!overview ? (
        <LoadError message="The fulfillment setup could not be loaded." />
      ) : (
        <>
          <Panel>
            <PanelHeader
              title="Setup"
              description={
                profile
                  ? `${MODEL_LABELS[profile.model]} · submitted ${dateTime(profile.submittedAt)}${
                      profile.termsAcceptedAt
                        ? ` · terms ${profile.termsVersion ?? ""} accepted ${dateTime(profile.termsAcceptedAt)}`
                        : ""
                    }`
                  : "No onboarding profile. The seller requested services from the dashboard."
              }
              action={profile && <ReviewControl sellerId={sellerId} status={profile.reviewStatus} notes={profile.adminNotes} />}
            />
            <PanelBody>
              {profile && (
                <div className="grid gap-6 md:grid-cols-2">
                  <div>
                    <h3 className="mb-1 text-sm font-semibold">Operational details</h3>
                    {Object.keys(details).length === 0 ? (
                      <p className="text-sm text-muted-foreground">None provided.</p>
                    ) : (
                      <FactList>
                        {Object.entries(details).map(([key, value]) => (
                          <Fact key={key} label={DETAIL_LABELS[key] ?? key}>
                            {formatDetail(key, value)}
                          </Fact>
                        ))}
                      </FactList>
                    )}
                  </div>
                  <div>
                    <h3 className="mb-1 text-sm font-semibold">{dropsOffInventory ? "Inventory drop-off" : "Pickup location"}</h3>
                    {dropsOffInventory ? (
                      <p className="text-sm text-muted-foreground">
                        The seller delivers their inventory to the Tallaby warehouse. Share the warehouse address and book a
                        drop-off time when contacting them.
                      </p>
                    ) : pickup ? (
                      <FactList>
                        <Fact label="Address">
                          {[pickup.street, pickup.city, getGovernorateLabel(pickup.governorate ?? "", "en")].filter(Boolean).join(", ")}
                        </Fact>
                        {pickup.landmark && <Fact label="Landmark">{pickup.landmark}</Fact>}
                        {pickup.contactName && <Fact label="Contact">{pickup.contactName}</Fact>}
                        <Fact label="Phone">{pickup.contactPhone}</Fact>
                      </FactList>
                    ) : (
                      <p className="text-sm text-muted-foreground">Not required for this setup.</p>
                    )}
                  </div>
                </div>
              )}
            </PanelBody>
          </Panel>

          <UrlTabs
            baseHref={`/fulfillment/${sellerId}`}
            active={active}
            keep={{
              state: filters.state !== "open" ? filters.state : null,
              service: filters.service,
              review: filters.review,
              q: filters.q,
            }}
            tabs={tabKeys.map((type) => {
              const row = byType.get(type);
              return {
                key: type,
                label: `${SERVICE_LABELS[type]}${row ? "" : " (not requested)"}`,
                count: row && isOpenFulfillmentStatus(row.status) ? 1 : 0,
              };
            })}
          />

          <FulfillmentServiceTab
            key={active}
            sellerId={sellerId}
            sellerName={name}
            serviceType={active}
            row={byType.get(active) ?? null}
            agreements={overview.agreements.filter((agreement) => agreement.serviceType === active)}
            plans={overview.plans}
          />
        </>
      )}
    </AdminPage>
  );
}

/** The seller before or after this one in the queue view it was opened from. */
function QueueStep({ href, children }: { href: string | null; children: ReactNode }) {
  return href ? (
    <Button asChild variant="outline" size="sm">
      <Link href={href}>{children}</Link>
    </Button>
  ) : (
    <Button variant="outline" size="sm" disabled>
      {children}
    </Button>
  );
}
