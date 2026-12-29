import { Suspense } from "react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader, PageTabs } from "@/components/seller-ui";
import { redirectToPlanUntilLive } from "./billing-gate.server";
import { requireSeller } from "@/lib/auth/require-seller.server";
import { AllSettingsButton } from "../../stores/[storeId]/settings/all-settings-button.client";
import { FormCardSkeleton } from "../../_components/page.skeletons";
import { BillingDetailsTab, BillingInvoices, BillingOverview } from "./billing.data";
import { BILLING_TABS, billingTabHref, parseBillingTab, type BillingTab } from "./billing.lib";

export const instant = true;

type SearchParams = Promise<{ tab?: string | string[]; before?: string | string[] }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("billing");
  return { title: t("title") };
}

/**
 * Settings › Billing (F-195): the plan and its renewal, the invoices, and what they say about the
 * seller. An account page, owner only. Money: streamed, never cached (rule 8).
 */
export default function BillingPage({ searchParams }: { searchParams: SearchParams }) {
  const t = useTranslations("billing");
  return (
    <PageContainer narrow>
      <PageHeader title={t("title")} description={t("description")} actions={<AllSettingsButton />} />
      <Suspense
        fallback={
          <>
            <BillingTabs />
            <FormCardSkeleton rows={3} />
          </>
        }
      >
        <BillingContent searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

function BillingTabs({ active }: { active?: BillingTab }) {
  const t = useTranslations("billing");
  return (
    <PageTabs
      label={t("title")}
      value={active ?? ""}
      tabs={BILLING_TABS.map((key) => ({ key, label: t(`tabs.${key}`), href: billingTabHref(key) }))}
    />
  );
}

async function BillingContent({ searchParams }: { searchParams: SearchParams }) {
  const [{ tab, before }, { sellerId }] = await Promise.all([searchParams, requireSeller(), redirectToPlanUntilLive()]);
  const active = parseBillingTab(tab);
  return (
    <>
      <BillingTabs active={active} />
      <Suspense key={`${active}:${before ?? ""}`} fallback={<FormCardSkeleton rows={3} />}>
        {active === "overview" ? (
          <BillingOverview sellerId={sellerId} />
        ) : active === "invoices" ? (
          <BillingInvoices sellerId={sellerId} before={typeof before === "string" ? before : null} />
        ) : (
          <BillingDetailsTab sellerId={sellerId} />
        )}
      </Suspense>
    </>
  );
}
