import { Suspense } from "react";
import { TriangleAlert } from "lucide-react";
import {
  BASIC_MONTHLY_PIASTRES,
  CREDIT_PACK_PIASTRES,
  EMAIL_PACK_PIASTRES,
  FREE_ORDER_FEE_PIASTRES,
  PRO_MONTHLY_PIASTRES,
  REFERRAL_QUALIFYING_TOP_UP_PIASTRES,
  TOP_UP_MAX_PIASTRES,
  TOP_UP_MIN_PIASTRES,
} from "@workspace/lib/billing";
import { RATE_STALE_HOURS, isRateStale, rateAgeHours } from "@workspace/lib/admin";
import { Badge } from "@workspace/ui/components/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { cairoDateTime, egp } from "../wallets/store-wallets.lib";
import { BillingSettingsForm } from "./billing.client";
import { getBillingPageData } from "./billing.data";
import { OverviewSkeleton } from "@/app/(dashboard)/_components/skeletons/page-skeletons";
import { pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/billing");
export const instant = true;

const rateText = (rate: number | null) => (rate === null ? "—" : `$1 = ${rate.toFixed(4)} EGP`);
/** Piastres as "EGP 1,499". */
const egpPrice = (piastres: number) => egp(piastres / 100);

function Fact({ label, children, hint }: { label: string; children: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-lg font-semibold tabular-nums">{children}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Billing status (read-only), the plan and fee prices, the market rate and plan income (ROADMAP.md F-55f, F-56). */
export default function BillingPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Billing</h1>
        <p className="text-sm text-muted-foreground">The EGP store wallet: billing status, prices, the exchange rate and plan income.</p>
      </div>
      <Suspense fallback={<OverviewSkeleton />}>
        <BillingContent />
      </Suspense>
    </div>
  );
}

async function BillingContent() {
  const data = await getBillingPageData();
  if (!data) return <p className="text-sm text-muted-foreground">Billing could not be loaded. Try again.</p>;

  const { state, egpConvertedAt, conversionRate, rateOverride, rates, pro } = data;
  const fetchedRate = rates[0] ? Number(rates[0].marketRate) : null;
  const age = rateAgeHours(state.rateFetchedAt);
  const stale = isRateStale(state.rateFetchedAt);
  const planIncome = pro.basicPaid * BASIC_MONTHLY_PIASTRES + pro.paid * PRO_MONTHLY_PIASTRES;

  return (
    <>
      {stale && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            {age === null
              ? "No market rate has been fetched yet. Check the exchange-rate job."
              : `The last market rate is ${age} hours old (over ${RATE_STALE_HOURS}). Check the exchange-rate job, or set a fixed rate below.`}
          </span>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Billing status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Badge variant={state.billingLive ? "default" : "outline"}>{state.billingLive ? "Billing is on" : "Billing is off"}</Badge>
              <p className="mt-1 text-xs text-muted-foreground">
                {state.billingLive
                  ? "Orders are charged, the top-up window and plan renewals apply."
                  : "Nothing is charged and no store goes offline for billing."}
              </p>
            </div>
            <div>
              <Badge variant={egpConvertedAt ? "default" : "outline"}>
                {egpConvertedAt ? "Wallets converted to EGP" : "EGP conversion has not run"}
              </Badge>
              {egpConvertedAt && <p className="mt-1 text-xs text-muted-foreground">Ran {cairoDateTime(egpConvertedAt)}</p>}
            </div>
            <Fact
              label="Conversion rate"
              hint={egpConvertedAt ? "What the USD wallets were converted at, with no margin." : "Set when the conversion runs."}
            >
              {rateText(conversionRate)}
            </Fact>
            <p className="text-xs text-muted-foreground">
              There is no button here. The conversion runs once, by SQL, in a maintenance window with the owner&apos;s approval, and can&apos;t be undone from this page.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Prices (EGP)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <Fact label="Free: fee per order" hint="Taken from the store wallet. Basic and Pro pay no order fee.">
              {egpPrice(FREE_ORDER_FEE_PIASTRES)}
            </Fact>
            <div className="grid grid-cols-2 gap-4">
              <Fact label="Basic, per month">{egpPrice(BASIC_MONTHLY_PIASTRES)}</Fact>
              <Fact label="Pro, per month">{egpPrice(PRO_MONTHLY_PIASTRES)}</Fact>
            </div>
            <Fact label="Top-up" hint="No VAT on top-ups.">
              {egpPrice(TOP_UP_MIN_PIASTRES)} to {egpPrice(TOP_UP_MAX_PIASTRES)}
            </Fact>
            <p className="text-xs text-muted-foreground">
              AI credits pack {egpPrice(CREDIT_PACK_PIASTRES)} · 1,000 campaign emails {egpPrice(EMAIL_PACK_PIASTRES)} · affiliate bonus
              from a top-up of {egpPrice(REFERRAL_QUALIFYING_TOP_UP_PIASTRES)}. The prices are set in code, not here.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Plans</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Fact label="Monthly plan income" hint={`${pro.basicPaid.toLocaleString("en-US")} Basic × ${egpPrice(BASIC_MONTHLY_PIASTRES)} + ${pro.paid.toLocaleString("en-US")} Pro × ${egpPrice(PRO_MONTHLY_PIASTRES)}. A yearly plan counts at the monthly price.`}>
              {egpPrice(planIncome)}
            </Fact>
            <div className="grid grid-cols-3 gap-4">
              <Fact label="Paid Basic">{pro.basicPaid.toLocaleString("en-US")}</Fact>
              <Fact label="Paid Pro" hint={pro.inGrace > 0 ? `${pro.inGrace.toLocaleString("en-US")} more in grace, not counted` : undefined}>
                {pro.paid.toLocaleString("en-US")}
              </Fact>
              <Fact label="From Admin" hint="Free, not income">
                {pro.adminGranted.toLocaleString("en-US")}
              </Fact>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Market rate</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Fact
              label={rateOverride !== null ? "Market rate (fixed by Admin)" : "Market rate"}
              hint={
                rateOverride !== null
                  ? `Latest fetch: ${rateText(fetchedRate)}, ${age === null ? "none yet" : `${age} hours ago`}`
                  : age === null
                    ? "Not fetched yet"
                    : `Fetched ${age} hours ago`
              }
            >
              {rateText(state.marketRate)}
            </Fact>
            <p className="text-xs text-muted-foreground">
              Used for the AI cost estimates in Admin (AI usage) and for the dollar figures on tallaby.com. It does not change any price or balance.
            </p>
            <BillingSettingsForm rateOverride={rateOverride} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Last {rates.length || 10} market rates</CardTitle>
          </CardHeader>
          <CardContent>
            {rates.length === 0 ? (
              <p className="text-sm text-muted-foreground">No rates fetched yet.</p>
            ) : (
              <table className="w-full text-sm">
                <tbody>
                  {rates.map((rate) => (
                    <tr key={rate.id} className="border-b last:border-b-0">
                      <td className="py-2 whitespace-nowrap">{cairoDateTime(rate.fetchedAt)}</td>
                      <td className="py-2 text-muted-foreground">{rate.source}</td>
                      <td className="py-2 text-right font-medium tabular-nums">{Number(rate.marketRate).toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
