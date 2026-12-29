"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { RefreshCw } from "lucide-react";
import { SellerButton } from "@/components/seller-ui";
import { useAutoRefresh } from "@/hooks/use-auto-refresh";
import { useTransition } from "@/hooks/use-transition";
import { useRouter } from "@/i18n/navigation";
import { STORE_VIEWS_AUTO_REFRESH_MS } from "@/lib/analytics/store-views.lib";
import { cn } from "@/lib/utils";
import { refreshStoreViews } from "./analytics.server";

/** Reports › Statistics: reads the store's visits again, by itself every few minutes or on a press. */
export function VisitsRefresh({ storeId, updated }: { storeId: string; updated: string }) {
  const t = useTranslations("storeAnalytics");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  useAutoRefresh(STORE_VIEWS_AUTO_REFRESH_MS);

  const refresh = () =>
    startTransition(async () => {
      const result = await refreshStoreViews(storeId);
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      router.refresh();
    });

  return (
    <div className="flex items-center gap-3">
      <span className="text-xs text-(--s-subtle)" suppressHydrationWarning>
        {updated}
      </span>
      <SellerButton variant="mini" size="sm" onClick={refresh} disabled={isPending}>
        <RefreshCw className={cn(isPending && "animate-spin")} aria-hidden />
        {t("refresh")}
      </SellerButton>
    </div>
  );
}
