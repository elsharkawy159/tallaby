"use client";

import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/seller-ui";
import { SharedStoresSection } from "./shared-stores.client";
import type { SharedStoreCardData } from "./stores.dto";

/** My stores for a user with no seller account: only the stores shared with them (F-09c). */
export function SharedStoresOnlyView({ shared }: { shared: SharedStoreCardData[] }) {
  const t = useTranslations("stores.shared");
  return (
    <>
      <PageHeader title={t("onlyTitle")} description={t("onlyDescription")} />
      <SharedStoresSection stores={shared} />
    </>
  );
}
