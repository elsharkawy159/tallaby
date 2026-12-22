import type { Metadata } from "next";
import { BadgePercent, DoorOpen, Store } from "lucide-react";
import { LegalPage } from "@/components/marketing/legal/legal-page";
import { pageMetadata } from "@/lib/marketing/metadata.lib";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({ locale, page: "terms", path: "/terms" });
}

/**
 * The day wallet balances held in US dollars were converted to Egyptian pounds
 * (owner, 2026-12-22; docs/plans/egp-pricing.md). The one date the "Wallet
 * currency" clause names, through `{date}` (the clause stays hidden if this is null).
 * TODO(owner): the owner or a lawyer must approve this clause (legal.*.json, terms,
 * "Wallet currency") before the EGP switch is deployed; the date is the planned
 * switch day and moves with it.
 */
const WALLET_EGP_CONVERSION_DATE: string | null = "2026-12-22";

export default function TermsPage() {
  return <LegalPage doc="terms" summaryIcons={[Store, BadgePercent, DoorOpen]} updated="2026-12-22" minutes={8} conversionDate={WALLET_EGP_CONVERSION_DATE} />;
}
