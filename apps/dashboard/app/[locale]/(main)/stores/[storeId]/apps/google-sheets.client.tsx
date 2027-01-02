"use client";

import { useTransition } from "@/hooks/use-transition";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ExternalLink, LoaderCircle } from "lucide-react";

import { isValidSpreadsheetId, spreadsheetUrl } from "@workspace/lib/integrations";
import type { StoreIntegrationSummary } from "@workspace/lib/integrations/server";
import { SheetFooter } from "@workspace/ui/components/sheet";
import { PlanGate } from "@/components/dashboard/plan-gate.client";
import { PlanLockCard } from "@/components/dashboard/plan-lock-card";
import { Note, SellerButton } from "@/components/seller-ui";
import { APP_DRAWER_FOOTER_CLASS } from "./app-drawer.lib";
import { disconnectStoreApp } from "./apps.server";
import { DisconnectAppButton } from "./disconnect-button.client";
import { createGoogleSheet, exportOrdersToGoogleSheet } from "./google-sheets.server";

/**
 * Google Sheets panel (PLAN.md §9.2, P7-06): connect with Google (a full
 * page redirect through the signed-state OAuth route), create the sheet,
 * export orders on demand. Disconnect revokes the grant at Google.
 */
export function GoogleSheetsPanel({
  storeId,
  current,
  readOnly,
  canConnect = true,
  locked: outOfPlan = false,
  onRemoved,
  onClose,
}: {
  storeId: string;
  current?: StoreIntegrationSummary;
  readOnly: boolean;
  /** False for staff: only the store owner connects Google (F-09d). */
  canConnect?: boolean;
  /** The owner's plan has no Google Sheets (F-204): only opening the sheet and disconnecting are left. */
  locked?: boolean;
  onRemoved: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("storeApps");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const connected = Boolean(current?.credentialsSaved);
  // Something to open or disconnect stays usable under the lock; otherwise the panel shows behind the pop-up.
  const gated = outOfPlan && !current;
  const locked = outOfPlan && !gated;
  const sheetId = isValidSpreadsheetId(current?.details.spreadsheetId) ? current!.details.spreadsheetId! : null;

  const createSheet = () => {
    startTransition(async () => {
      const result = await createGoogleSheet(storeId);
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        router.refresh();
        return;
      }
      toast.success(t("googleSheets.sheetCreated"));
      router.refresh();
    });
  };

  const exportOrders = () => {
    startTransition(async () => {
      const result = await exportOrdersToGoogleSheet(storeId);
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        router.refresh();
        return;
      }
      toast.success(t("googleSheets.exported", { appended: result.data.appended, updated: result.data.updated }));
      router.refresh();
    });
  };

  const remove = () => {
    startTransition(async () => {
      const result = await disconnectStoreApp(storeId, "google_sheets");
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      onRemoved();
      toast.success(t("removed"));
      router.refresh();
      onClose();
    });
  };

  const panel = (
    <>
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-[18px]">
        {locked && <PlanLockCard feature="googleSheets" isOwner={canConnect} paused={connected} />}
        <p className="text-[13px] text-(--s-muted)">{t("googleSheets.scopeNote")}</p>
        {connected && sheetId && (
          <a
            href={spreadsheetUrl(sheetId)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-(--s-h-md) items-center gap-1.5 text-sm font-bold text-(--s-link) underline-offset-4 hover:underline"
          >
            {current?.details.spreadsheetTitle ?? t("googleSheets.openSheet")}
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        )}
        {connected && current?.lastSyncedAt && (
          <p className="text-xs text-(--s-subtle)">
            {t("googleSheets.lastSync", { date: new Date(current.lastSyncedAt).toLocaleString() })}
            {typeof current.details.exportedOrders === "number"
              ? ` · ${t("googleSheets.rows", { count: current.details.exportedOrders })}`
              : ""}
          </p>
        )}
        {current?.status === "error" && current.lastError && (
          <Note tone="danger">
            <span dir="auto">
              {t("lastError")}: {current.lastError}
            </span>
          </Note>
        )}
        {connected && !locked && <p className="text-xs text-(--s-faint)">{t("googleSheets.dailyNote")}</p>}
        {!connected && !canConnect && !locked && <Note tone="amber">{t("googleSheets.ownerOnlyConnect")}</Note>}
      </div>
      <SheetFooter className={APP_DRAWER_FOOTER_CLASS}>
        {locked ? null : !connected ? (
          readOnly || !canConnect ? (
            <SellerButton disabled>{t("googleSheets.connect")}</SellerButton>
          ) : (
            <SellerButton asChild>
              {/* A full navigation: the OAuth route sets the nonce cookie and redirects to Google. */}
              <a href={`/api/integrations/google/start?storeId=${encodeURIComponent(storeId)}`}>{t("googleSheets.connect")}</a>
            </SellerButton>
          )
        ) : !sheetId ? (
          <SellerButton disabled={isPending || readOnly} onClick={createSheet}>
            {isPending && <LoaderCircle className="animate-spin" aria-hidden />}
            {t("googleSheets.createSheet")}
          </SellerButton>
        ) : (
          <SellerButton disabled={isPending} onClick={exportOrders}>
            {isPending && <LoaderCircle className="animate-spin" aria-hidden />}
            {t("googleSheets.export")}
          </SellerButton>
        )}
        {current && (
          <DisconnectAppButton
            pending={isPending}
            description={t("disconnectConfirm.googleSheets")}
            onConfirm={remove}
          />
        )}
      </SheetFooter>
    </>
  );
  return gated ? (
    <PlanGate feature="googleSheets" isOwner={canConnect}>
      {panel}
    </PlanGate>
  ) : (
    panel
  );
}
