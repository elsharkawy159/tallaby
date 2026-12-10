import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AFFILIATE_PROGRAM_ENABLED } from "@/lib/constants";
import { generateNoIndexMetadata } from "@/lib/metadata";
import {
  getMyAffiliateOverview,
  getMyAffiliateOrders,
} from "@/actions/affiliate";

import {
  AffiliateJoinPrompt,
  AffiliateSignInPrompt,
  AffiliateUnavailable,
} from "./_components/affiliate.chunks";
import { AffiliateClient } from "./affiliate.client";

export const metadata: Metadata = generateNoIndexMetadata();

export default async function AffiliatePage() {
  if (!AFFILIATE_PROGRAM_ENABLED) notFound();

  const overview = await getMyAffiliateOverview();

  if (!overview.success) {
    if (overview.error === "authenticationRequired") {
      return <AffiliateSignInPrompt />;
    }
    if (overview.error === "notAnAffiliate") {
      return <AffiliateJoinPrompt />;
    }
    return <AffiliateUnavailable />;
  }

  const orders = await getMyAffiliateOrders({ limit: 20 });

  return (
    <Suspense>
      <AffiliateClient
        overview={overview.data}
        initialOrders={orders.success ? orders.data : []}
      />
    </Suspense>
  );
}
