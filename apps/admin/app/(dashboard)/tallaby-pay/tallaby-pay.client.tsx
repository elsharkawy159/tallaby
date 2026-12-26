"use client";

import { usePathname } from "next/navigation";
import { UrlTabs } from "@/components/admin-ui";
import { payTab, payTabs, type PayQueueCounts } from "./tallaby-pay.lib";

/** The section's pages, with the open work next to the queues. */
export function TallabyPayTabs({ counts }: { counts: PayQueueCounts | null }) {
  return <UrlTabs baseHref="/tallaby-pay" active={payTab(usePathname())} tabs={payTabs(counts)} />;
}
