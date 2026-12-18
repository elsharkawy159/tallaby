"use client";

import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageHeader, SellerButton } from "@/components/seller-ui";
import { SharedStoresSection } from "./shared-stores.client";
import type { SharedStoreCardData } from "./stores.dto";

/**
 * My stores for a user with no seller account: only the stores shared with
 * them (F-09c), and a way to make their own (signup's store step, which a
 * signed-in user with no seller account lands on).
 */
export function SharedStoresOnlyView({ shared }: { shared: SharedStoreCardData[] }) {
  const t = useTranslations("stores.shared");
  return (
    <>
      <PageHeader
        title={t("onlyTitle")}
        description={t("onlyDescription")}
        actions={
          <SellerButton variant="outline" size="sm" asChild>
            <Link href="/signup">
              <Plus aria-hidden />
              {t("createOwn")}
            </Link>
          </SellerButton>
        }
      />
      <SharedStoresSection stores={shared} />
    </>
  );
}
