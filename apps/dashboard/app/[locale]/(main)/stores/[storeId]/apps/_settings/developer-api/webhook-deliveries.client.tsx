"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { LoaderCircle, RotateCw } from "lucide-react";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { WEBHOOK_RETENTION_DAYS, WEBHOOK_TEST_EVENT, type WebhookSummary } from "@workspace/lib/webhooks";
import { IconButton, SellerButton, StatusBadge } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { LoadError } from "../load-error.client";
import { TimeAgo } from "../time-ago.client";
import type { DeliveryRow } from "./developer-api.dto";
import { DELIVERY_TONES, messageKey, sendErrorKey, sendErrorValues } from "./developer-api.lib";
import { resendStoreWebhookDelivery } from "./developer-api.server";

export type DeliveriesState = { state: "loading" } | { state: "error" } | { state: "ready"; rows: DeliveryRow[]; refreshing?: boolean };

/** What was sent to one webhook lately, with "Send again". */
export function WebhookDeliveries({
  storeId,
  webhook,
  deliveries,
  readOnly,
  onReload,
}: {
  storeId: string;
  webhook: Pick<WebhookSummary, "id" | "enabled">;
  deliveries: DeliveriesState;
  readOnly: boolean;
  onReload: () => void;
}) {
  const t = useTranslations("developerApi.deliveries");
  const tErr = useTranslations("developerApi.errors");
  const [sending, setSending] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const resend = (id: string) => {
    setSending(id);
    startTransition(async () => {
      const result = await resendStoreWebhookDelivery(storeId, webhook.id, id);
      setSending(null);
      if (!result.success) {
        toast.error(tErr(result.error));
        return;
      }
      toast.success(t("resent"));
      onReload();
    }, () => setSending(null));
  };

  return (
    <div className="flex flex-col gap-2 rounded-b-[20px] border-t border-(--s-line-soft) bg-(--s-tint) p-3.5">
      {deliveries.state === "loading" && (
        <div role="status" aria-label={t("loading")} className="flex flex-col gap-2">
          <Skeleton className="h-14 rounded-(--s-r-field)" />
          <Skeleton className="h-14 rounded-(--s-r-field)" />
        </div>
      )}
      {deliveries.state === "error" && <LoadError message={t("loadError")} onRetry={onReload} />}
      {deliveries.state === "ready" && (
        <>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-(--s-subtle)">{t("kept", { days: WEBHOOK_RETENTION_DAYS })}</p>
            <IconButton aria-label={t("reload")} disabled={deliveries.refreshing} onClick={onReload}>
              <RotateCw className={cn(deliveries.refreshing && "animate-spin")} aria-hidden />
            </IconButton>
          </div>
          {deliveries.rows.length === 0 ? (
            <p className="py-3 text-center text-[13px] text-(--s-muted)">{t("empty")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-(--s-line-soft) rounded-(--s-r-field) border border-(--s-line) bg-(--s-surface)">
              {deliveries.rows.map((row) => (
                <Delivery
                  key={row.id}
                  row={row}
                  sending={sending === row.id}
                  disabled={sending !== null}
                  // A test is sent again with a new test.
                  onResend={
                    readOnly || !webhook.enabled || row.type === WEBHOOK_TEST_EVENT || row.status === "sending" ? undefined : () => resend(row.id)
                  }
                />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function Delivery({ row, sending, disabled, onResend }: { row: DeliveryRow; sending: boolean; disabled: boolean; onResend?: () => void }) {
  const t = useTranslations("developerApi.deliveries");
  const tEvent = useTranslations("developerApi.events");
  const tSend = useTranslations("developerApi.sendErrors");
  const error = sendErrorKey(row.error);
  const { nextAttemptAt } = row;
  return (
    <li className="flex items-center gap-3 px-3 py-2.5">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <b className="text-[13px] font-bold text-(--s-text)">{tEvent(messageKey(row.type))}</b>
          <StatusBadge tone={DELIVERY_TONES[row.status]}>{t(`statuses.${row.status}`)}</StatusBadge>
        </div>
        <p className="flex flex-wrap gap-x-3 text-xs text-(--s-subtle)">
          <TimeAgo value={row.createdAt} />
          {row.responseStatus !== null && <span>{t("answer", { status: String(row.responseStatus) })}</span>}
          {row.attempts > 0 && <span>{t("tries", { count: row.attempts })}</span>}
          {nextAttemptAt && <span>{t.rich("nextTry", { time: () => <TimeAgo value={nextAttemptAt} /> })}</span>}
        </p>
        {error && <p className="text-pretty text-xs text-(--s-body)">{tSend(error, sendErrorValues(row.responseStatus))}</p>}
      </div>
      {onResend && (
        <SellerButton variant="mini" size="xs" disabled={disabled} onClick={onResend}>
          {sending && <LoaderCircle className="animate-spin" aria-hidden />}
          {t("resend")}
        </SellerButton>
      )}
    </li>
  );
}
