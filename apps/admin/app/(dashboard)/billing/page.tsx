import { Suspense, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import {
  BASIC_MONTHLY_PIASTRES,
  CREDIT_PACK_PIASTRES,
  EMAIL_PACK_PIASTRES,
  FREE_ORDER_FEE_PIASTRES,
  PRO_MONTHLY_PIASTRES,
  TOP_UP_MAX_PIASTRES,
  TOP_UP_MIN_PIASTRES,
} from "@workspace/lib/billing";
import { REFERRAL_EARN_MONTHS, REFERRAL_RATE_PERCENT } from "@workspace/lib/referrals";
import { RATE_STALE_HOURS, isRateStale, rateAgeHours } from "@workspace/lib/admin";
import {
  AdminPage,
  AdminTable,
  LastChange,
  LoadError,
  NoAccess,
  Note,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  StatCard,
  StatGrid,
  dateTime,
  money,
  number,
  type AdminTableColumn,
} from "@/components/admin-ui";
import { checkAdminPermission } from "@/lib/auth/admin-auth";
import { lastSettingChange } from "../_lib/last-change.server";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { BillingSettingsForm } from "./billing.client";
import { getBillingPageData } from "./billing.data";

export const metadata = pageMetadata("/billing");
export const instant = true;

const rateText = (rate: number | null) => (rate === null ? "—" : `$1 = ${rate.toFixed(4)} EGP`);
const price = (piastres: number) => money(piastres / 100);
const hoursAgo = (hours: number) => `${number(hours)} ${hours === 1 ? "hour" : "hours"} ago`;

/** Billing status (read-only), the plan and fee prices, the market rate and plan income (ROADMAP.md F-55f, F-56). */
export default function BillingPage() {
  return (
    <AdminPage title={menuPage("/billing").title} description="What sellers pay us: whether billing is on, the prices, plan income and the exchange rate.">
      <Suspense fallback={<PageSkeleton kind="overview" />}>
        <BillingContent />
      </Suspense>
    </AdminPage>
  );
}

function Line({ label, children, hint }: { label: ReactNode; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b py-2.5 first:pt-0 last:border-b-0 last:pb-0">
      <dt className="min-w-0 text-sm">
        {label}
        {hint && <span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span>}
      </dt>
      <dd className="shrink-0 text-right text-sm font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

const RATE_COLUMNS: AdminTableColumn[] = [
  { id: "at", header: "Fetched" },
  { id: "source", header: "Source" },
  { id: "rate", header: "EGP for $1", align: "end" },
];

async function BillingContent() {
  if (!(await checkAdminPermission("canManageSettings"))) return <NoAccess />;
  const data = await getBillingPageData();
  if (!data) return <LoadError message="Billing could not be loaded." />;
  const lastChange = await lastSettingChange("update_billing_settings");

  const { state, egpConvertedAt, conversionRate, rateOverride, rates, pro } = data;
  const fetchedRate = rates[0] ? Number(rates[0].marketRate) : null;
  const age = rateAgeHours(state.rateFetchedAt);
  const planIncome = pro.basicPaid * BASIC_MONTHLY_PIASTRES + pro.paid * PRO_MONTHLY_PIASTRES;

  return (
    <>
      {isRateStale(state.rateFetchedAt) && (
        <div role="alert" className="flex items-start gap-2.5 rounded-[14px] bg-accent-soft px-4 py-3 text-sm text-accent-ink">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            {age === null
              ? "No market rate has been fetched yet. Check the exchange-rate job."
              : `The last market rate is ${age} hours old (over ${RATE_STALE_HOURS}). Check the exchange-rate job, or set a fixed rate below.`}
          </span>
        </div>
      )}

      <StatGrid>
        <StatCard
          label="Monthly plan income"
          value={price(planIncome)}
          hint={`${number(pro.basicPaid)} Plus × ${price(BASIC_MONTHLY_PIASTRES)} + ${number(pro.paid)} Pro × ${price(PRO_MONTHLY_PIASTRES)}. A plan paid for 3, 6 or 12 months counts at the monthly price.`}
        />
        <StatCard label="Paid Plus" value={pro.basicPaid} hint="Inside a period they paid for" />
        <StatCard
          label="Paid Pro"
          value={pro.paid}
          hint={pro.inGrace > 0 ? `${number(pro.inGrace)} more in grace, not counted` : "Inside a period they paid for"}
        />
        <StatCard label="Plans given by us" value={pro.adminGranted} hint="Free, not income" />
      </StatGrid>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <Panel>
            <PanelHeader
              title={
                <span className="flex flex-wrap items-center gap-2">
                  Billing <Pill tone={state.billingLive ? "success" : "neutral"}>{state.billingLive ? "On" : "Off"}</Pill>
                </span>
              }
              description={
                state.billingLive
                  ? "Orders are charged, and the top-up window and plan renewals apply."
                  : "Nothing is charged and no store goes offline for billing."
              }
            />
            <PanelBody className="gap-4">
              <dl>
                <Line label="Wallets moved from USD to EGP" hint={egpConvertedAt ? undefined : "The conversion has not run."}>
                  {egpConvertedAt ? dateTime(egpConvertedAt) : "Not yet"}
                </Line>
                <Line label="Rate used" hint={egpConvertedAt ? "What the USD wallets were converted at, with no margin." : "Set when the conversion runs."}>
                  {rateText(conversionRate)}
                </Line>
              </dl>
              <Note>
                There is no switch here on purpose. The conversion runs once, by SQL, in a maintenance window with the owner&apos;s approval, and can&apos;t be
                undone from this page.
              </Note>
            </PanelBody>
          </Panel>

          <Panel>
            <PanelHeader
              title="Exchange rate"
              description="Used for the AI cost estimates in Admin and the dollar figures on tallaby.com. It changes no price and no balance."
            />
            <PanelBody>
              <p className="text-xl font-bold tabular-nums">{rateText(state.marketRate)}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {rateOverride !== null
                  ? `Fixed by Admin. Latest fetch: ${rateText(fetchedRate)}, ${age === null ? "none yet" : hoursAgo(age)}.`
                  : age === null
                    ? "Not fetched yet."
                    : `Fetched ${hoursAgo(age)}.`}
              </p>
            </PanelBody>
            {/* Keyed by the saved rate: a save starts the field again from it. */}
            <BillingSettingsForm key={String(rateOverride)} rateOverride={rateOverride} note={<LastChange change={lastChange} />} />
          </Panel>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <Panel>
            <PanelHeader title="Prices" description="Set in code, not here." />
            <PanelBody>
              <dl>
                <Line label="Fee per order on Free" hint="Taken from the store wallet. Plus and Pro pay no order fee.">
                  {price(FREE_ORDER_FEE_PIASTRES)}
                </Line>
                <Line label="Plus, per month">{price(BASIC_MONTHLY_PIASTRES)}</Line>
                <Line label="Pro, per month">{price(PRO_MONTHLY_PIASTRES)}</Line>
                <Line label="Top-up" hint="No VAT on top-ups.">
                  {number(TOP_UP_MIN_PIASTRES / 100)} to {price(TOP_UP_MAX_PIASTRES)}
                </Line>
                <Line label="AI credits pack">{price(CREDIT_PACK_PIASTRES)}</Line>
                <Line label="1,000 campaign emails">{price(EMAIL_PACK_PIASTRES)}</Line>
                <Line label="Affiliate commission" hint={`On each top-up, for ${REFERRAL_EARN_MONTHS} months from the seller's sign-up. A partner can have their own terms.`}>
                  {REFERRAL_RATE_PERCENT}%
                </Line>
              </dl>
            </PanelBody>
          </Panel>

          <Panel>
            <PanelHeader title={rates.length ? `Last ${rates.length} fetched rates` : "Fetched rates"} />
            <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
              <AdminTable
                columns={RATE_COLUMNS}
                emptyMessage="No rates fetched yet."
                rows={rates.map((rate) => ({
                  id: rate.id,
                  cells: {
                    at: <span className="whitespace-nowrap">{dateTime(rate.fetchedAt)}</span>,
                    source: <span className="text-muted-foreground">{rate.source}</span>,
                    rate: <span className="font-medium">{Number(rate.marketRate).toFixed(4)}</span>,
                  },
                }))}
              />
            </PanelBody>
          </Panel>
        </div>
      </div>
    </>
  );
}
