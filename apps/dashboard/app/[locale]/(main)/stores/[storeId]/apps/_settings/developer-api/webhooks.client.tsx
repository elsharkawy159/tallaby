"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ChevronDown, Clock, LoaderCircle, Plus, Send, Trash2, Webhook } from "lucide-react";
import { MAX_WEBHOOKS_PER_STORE, WEBHOOK_AUTO_OFF_DAYS, type WebhookSummary } from "@workspace/lib/webhooks";
import { ConfirmActionDialog } from "@/components/layout/confirm-action-dialog.client";
import { EmptyState, IconButton, Note, SectionCard, SellerButton, StatusBadge, Tag, Toggle, toggleCardClass } from "@/components/seller-ui";
import { useRouter } from "@/i18n/navigation";
import { formatDate } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { LearnMoreLink } from "../learn-more-link";
import { LoadError } from "../load-error.client";
import { useReturnFocus } from "../use-return-focus.client";
import { AddWebhookDialog } from "./add-webhook.client";
import type { DeveloperApiResult, DeveloperApiScreen } from "./developer-api.dto";
import { messageKey, sendErrorKey, sendErrorValues, WEBHOOK_STATE_TONES, webhookState } from "./developer-api.lib";
import { deleteStoreWebhook, loadStoreWebhookDeliveries, setStoreWebhookEnabled, testStoreWebhook } from "./developer-api.server";
import { OneTimeSecret } from "./one-time-secret.client";
import { WebhookDeliveries, type DeliveriesState } from "./webhook-deliveries.client";

/** This store's webhooks: the list, "Add", and the one-time signing secret. */
export function WebhooksCard({
  storeId,
  webhooks,
  docsHref,
  readOnly,
  canAdd,
}: {
  storeId: string;
  webhooks: DeveloperApiScreen["webhooks"];
  docsHref: string;
  readOnly: boolean;
  /** False on a plan without webhooks (F-204). */
  canAdd: boolean;
}) {
  const t = useTranslations("developerApi.webhooks");
  const router = useRouter();
  const focus = useReturnFocus();
  const [adding, setAdding] = useState(false);
  const [secret, setSecret] = useState<string | null>(null);
  const list = webhooks.state === "ready" ? webhooks.list : [];
  const full = list.length >= MAX_WEBHOOKS_PER_STORE;

  const add = (
    <SellerButton variant="solid" size="sm" disabled={readOnly || full} onClick={() => {
        focus.remember();
        setAdding(true);
      }}>
      <Plus aria-hidden />
      {t("add")}
    </SellerButton>
  );

  return (
    <SectionCard icon={Webhook} title={t("title")} description={t("description")} action={canAdd && list.length > 0 ? add : undefined}>
      {webhooks.state === "not_available" && (
        <Note icon={Clock}>
          <b className="block font-bold text-(--s-text)">{t("notAvailable.title")}</b>
          {t("notAvailable.body")}
        </Note>
      )}
      {webhooks.state === "error" && <LoadError message={t("loadError")} />}
      {webhooks.state === "ready" && list.length === 0 && (
        <EmptyState icon={Webhook} title={t("empty.title")} description={t("empty.body")} action={canAdd ? add : undefined} className="py-2" />
      )}
      {list.length > 0 && (
        <ul className="flex flex-col gap-3">
          {list.map((webhook) => (
            <WebhookItem key={webhook.id} storeId={storeId} webhook={webhook} readOnly={readOnly} />
          ))}
        </ul>
      )}
      {full && <Note>{t("limit", { max: MAX_WEBHOOKS_PER_STORE })}</Note>}
      <LearnMoreLink href={docsHref} />

      {adding && (
        <AddWebhookDialog
          storeId={storeId}
          onClose={() => {
            setAdding(false);
            focus.restore();
          }}
          onAdded={(value) => {
            setAdding(false);
            setSecret(value);
            router.refresh();
          }}
        />
      )}
      {secret !== null && (
        <OneTimeSecret
          kind="secret"
          value={secret}
          onClose={() => {
            setSecret(null);
            focus.restore();
          }}
        />
      )}
    </SectionCard>
  );
}

function WebhookItem({ storeId, webhook, readOnly }: { storeId: string; webhook: WebhookSummary; readOnly: boolean }) {
  const t = useTranslations("developerApi.webhooks");
  const tErr = useTranslations("developerApi.errors");
  const tSend = useTranslations("developerApi.sendErrors");
  const tEvent = useTranslations("developerApi.events");
  const locale = useLocale();
  const router = useRouter();
  const focus = useReturnFocus();
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState<"test" | "switch" | "delete" | null>(null);
  /** null = closed. */
  const [deliveries, setDeliveries] = useState<DeliveriesState | null>(null);
  const [, startTransition] = useTransition();
  const state = webhookState(webhook);
  const panelId = `deliveries-${webhook.id}`;

  const explain = (error: string | null, status: number | null) => {
    const key = sendErrorKey(error);
    return key && tSend(key, sendErrorValues(status));
  };

  const run = <T,>(what: NonNullable<typeof busy>, action: () => Promise<DeveloperApiResult<T>>, onDone: (data: T) => void) => {
    setBusy(what);
    startTransition(async () => {
      const result = await action();
      setBusy(null);
      if (result.success) onDone(result.data);
      else toast.error(tErr(result.error));
    }, () => setBusy(null));
  };

  const loadDeliveries = () => {
    setDeliveries((current) => (current?.state === "ready" ? { ...current, refreshing: true } : { state: "loading" }));
    startTransition(async () => {
      const result = await loadStoreWebhookDeliveries(storeId, webhook.id);
      // Closed meanwhile: stay closed.
      setDeliveries((current) => current && (result.success ? { state: "ready", rows: result.data } : { state: "error" }));
    }, () => setDeliveries((current) => current && { state: "error" }));
  };

  const test = () =>
    run(
      "test",
      () => testStoreWebhook(storeId, webhook.id),
      (delivery) => {
        if (delivery.status === "delivered") toast.success(t("testOk", { status: String(delivery.responseStatus ?? "") }));
        else toast.error(explain(delivery.error ?? "other", delivery.responseStatus));
        if (deliveries) loadDeliveries();
      },
    );

  const setEnabled = (on: boolean) =>
    run(
      "switch",
      () => setStoreWebhookEnabled(storeId, webhook.id, on),
      () => {
        toast.success(t(on ? "switchedOn" : "switchedOff"));
        router.refresh();
      },
    );

  const remove = () =>
    run(
      "delete",
      () => deleteStoreWebhook(storeId, webhook.id),
      () => {
        setDeleting(false);
        toast.success(t("deleted"));
        router.refresh();
      },
    );

  return (
    <li className={cn("min-w-0 rounded-(--s-r-row) border border-(--s-line) bg-(--s-surface)", toggleCardClass)}>
      <div className="flex flex-col gap-2.5 p-3.5">
        <div className="flex items-center justify-between gap-3">
          <StatusBadge tone={WEBHOOK_STATE_TONES[state]}>{t(`states.${state}`)}</StatusBadge>
          <Toggle
            aria-label={t("switchLabel", { url: webhook.url })}
            checked={webhook.enabled}
            // An archived store's webhook can still be turned off.
            disabled={busy !== null || (readOnly && !webhook.enabled)}
            onCheckedChange={setEnabled}
          />
        </div>
        <code dir="ltr" title={webhook.url} className="block min-w-0 truncate font-mono text-[13px] font-semibold text-(--s-text) rtl:text-right">
          {webhook.url}
        </code>
        <ul aria-label={t("eventsLabel")} className="flex flex-wrap gap-1.5">
          {webhook.events.map((event) => (
            <li key={event}>
              <Tag>{tEvent(messageKey(event))}</Tag>
            </li>
          ))}
          {webhook.includeCustomer && (
            <li>
              <Tag tone="warning">{t("withCustomer")}</Tag>
            </li>
          )}
        </ul>

        {state === "failing" && (
          <Note tone="amber">
            {t("failingSince", { date: formatDate(webhook.failingSince, locale) })} {explain(webhook.lastError, webhook.lastStatus)}{" "}
            {t("willTurnOff", { days: WEBHOOK_AUTO_OFF_DAYS })}
          </Note>
        )}
        {state === "turnedOff" && (
          <Note tone="danger">
            {t("turnedOffSince", { date: formatDate(webhook.disabledAt, locale), days: WEBHOOK_AUTO_OFF_DAYS })}{" "}
            {explain(webhook.lastError, webhook.lastStatus)} {t("turnOnAgain")}
          </Note>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <SellerButton variant="mini" size="xs" disabled={readOnly || busy !== null} onClick={test}>
            {busy === "test" ? <LoaderCircle className="animate-spin" aria-hidden /> : <Send className="rtl:-scale-x-100" aria-hidden />}
            {t(busy === "test" ? "testing" : "test")}
          </SellerButton>
          <SellerButton
            variant="mini"
            size="xs"
            aria-expanded={deliveries !== null}
            aria-controls={panelId}
            onClick={() => (deliveries ? setDeliveries(null) : loadDeliveries())}
          >
            {t("deliveries")}
            <ChevronDown className={cn("transition-transform duration-200", deliveries && "rotate-180")} aria-hidden />
          </SellerButton>
          <IconButton
            className="ms-auto hover:text-destructive"
            aria-label={t("deleteLabel", { url: webhook.url })}
            disabled={busy !== null}
            onClick={() => {
              focus.remember();
              setDeleting(true);
            }}
          >
            <Trash2 aria-hidden />
          </IconButton>
        </div>
      </div>

      <div id={panelId}>
        {deliveries && (
          <WebhookDeliveries storeId={storeId} webhook={webhook} deliveries={deliveries} readOnly={readOnly} onReload={loadDeliveries} />
        )}
      </div>

      <ConfirmActionDialog
        open={deleting}
        onOpenChange={(open) => {
          setDeleting(open);
          if (!open) focus.restore();
        }}
        title={t("deleteConfirm.title")}
        description={
          <>
            {t("deleteConfirm.body")}
            <code dir="ltr" className="mt-1.5 block break-all font-mono text-xs">
              {webhook.url}
            </code>
          </>
        }
        confirmLabel={t("deleteConfirm.confirm")}
        destructive
        pending={busy === "delete"}
        onConfirm={remove}
      />
    </li>
  );
}
