"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useTranslations } from "next-intl";
import { LoaderCircle } from "lucide-react";
import { MAX_WEBHOOKS_PER_STORE, WEBHOOK_EVENTS, WEBHOOK_URL_MAX, type WebhookEvent } from "@workspace/lib/webhooks";
import { CheckRow, Field, Modal, Note, SellerButton, Tag, TextInput, Toggle, toggleCardClass } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { hasOrderEvent, messageKey, quickUrlProblem } from "./developer-api.lib";
import { createStoreWebhook } from "./developer-api.server";

/** "Add a webhook": the address, the events, and whether orders carry the customer's details (off). */
export function AddWebhookDialog({ storeId, onClose, onAdded }: { storeId: string; onClose: () => void; onAdded: (secret: string) => void }) {
  const t = useTranslations("developerApi.webhooks");
  const tErr = useTranslations("developerApi.errors");
  const tProblem = useTranslations("developerApi.urlProblems");
  const tEvent = useTranslations("developerApi.events");
  const tPermission = useTranslations("developerApi.permissions");
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState<WebhookEvent[]>(["order.created"]);
  const [includeCustomer, setIncludeCustomer] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [eventsError, setEventsError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const withOrders = hasOrderEvent(events);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (isPending) return;
    setError(null);
    const problem = quickUrlProblem(url);
    setUrlError(problem && tProblem(problem));
    setEventsError(events.length === 0);
    if (problem) document.getElementById("webhook-url")?.focus();
    if (problem || events.length === 0) return;
    startTransition(async () => {
      const result = await createStoreWebhook(storeId, { url, events, includeCustomer: withOrders && includeCustomer });
      if (result.success) onAdded(result.data.secret);
      else if (result.error === "invalidUrl") setUrlError(tProblem(result.problem ?? "invalid"));
      else setError(result.error === "limitReached" ? t("limit", { max: MAX_WEBHOOKS_PER_STORE }) : tErr(result.error));
    });
  };

  return (
    <Modal
      open
      onOpenChange={(open) => !open && !isPending && onClose()}
      title={t("create.title")}
      description={t("create.description")}
      footer={
        <SellerButton type="submit" form="webhook-form" disabled={isPending}>
          {isPending && <LoaderCircle className="animate-spin" aria-hidden />}
          {t("create.submit")}
        </SellerButton>
      }
    >
      <form id="webhook-form" noValidate onSubmit={submit} className="flex flex-col gap-4">
        <Field label={t("create.url")} htmlFor="webhook-url" note={t("create.urlNote")} error={urlError}>
          <TextInput
            id="webhook-url"
            type="url"
            dir="ltr"
            autoComplete="off"
            spellCheck={false}
            maxLength={WEBHOOK_URL_MAX}
            placeholder="https://example.com/tallaby"
            className="font-mono text-[13px]"
            value={url}
            aria-invalid={urlError ? true : undefined}
            onChange={(event) => {
              setUrl(event.target.value);
              setUrlError(null);
            }}
          />
        </Field>

        <fieldset className="min-w-0">
          <legend className="mb-2 text-(length:--s-fs-md) font-bold text-(--s-text)">{t("create.events")}</legend>
          <div className="flex flex-col rounded-[18px] border border-(--s-line) px-3.5 py-1.5">
            {WEBHOOK_EVENTS.map((name) => (
              <CheckRow
                key={name}
                className="min-h-(--s-h-md) items-center [&>input]:mt-0"
                label={tEvent(messageKey(name))}
                description={name === "order.updated" ? t("create.orderUpdatedHelp") : undefined}
                checked={events.includes(name)}
                onChange={(event) => {
                  const on = event.target.checked;
                  setEvents((current) => WEBHOOK_EVENTS.filter((e) => (e === name ? on : current.includes(e))));
                  setEventsError(false);
                }}
              />
            ))}
          </div>
          {eventsError && (
            <p role="alert" className="mt-2 text-xs font-semibold text-destructive">
              {t("create.eventsError")}
            </p>
          )}
        </fieldset>

        {withOrders && (
          <div className={cn("flex items-center justify-between gap-3 rounded-[18px] border border-(--s-line) px-3.5 py-3", toggleCardClass)}>
            <label htmlFor="webhook-customer" className="min-w-0 cursor-pointer">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-(length:--s-fs-md) font-bold text-(--s-text)">
                {t("create.customer")}
                <Tag tone="warning">{tPermission("personal")}</Tag>
              </span>
              <small className="block text-pretty text-xs leading-[1.6] text-(--s-subtle)">{t("create.customerHelp")}</small>
            </label>
            <Toggle id="webhook-customer" checked={includeCustomer} onCheckedChange={setIncludeCustomer} />
          </div>
        )}

        <div role="alert" className="empty:hidden">
          {error && <Note tone="danger">{error}</Note>}
        </div>
      </form>
    </Modal>
  );
}
