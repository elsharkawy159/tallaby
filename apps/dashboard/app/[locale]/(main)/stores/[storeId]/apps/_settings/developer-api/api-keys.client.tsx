"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { KeyRound, LoaderCircle, Plus } from "lucide-react";
import { API_KEY_NAME_MAX, API_KEY_SCOPES, MAX_API_KEYS_PER_STORE, type ApiKeyScope, type ApiKeySummary } from "@workspace/lib/agents/api-keys";
import { ConfirmActionDialog } from "@/components/layout/confirm-action-dialog.client";
import { EmptyState, Field, Modal, NativeSelect, Note, SectionCard, SellerButton, Tag, TextInput, Toggle } from "@/components/seller-ui";
import { useRouter } from "@/i18n/navigation";
import { formatDate } from "@/lib/i18n/format";
import { LoadError } from "../load-error.client";
import { TimeAgo } from "../time-ago.client";
import { useReturnFocus } from "../use-return-focus.client";
import { KEY_EXPIRY_DAYS, type KeyExpiryDays } from "./developer-api.dto";
import { keyLimitReached, messageKey } from "./developer-api.lib";
import { createStoreApiKey, revokeStoreApiKey } from "./developer-api.server";
import { OneTimeSecret } from "./one-time-secret.client";

/** This store's API keys: the list, "New key" and "Stop". */
export function ApiKeysCard({
  storeId,
  storeName,
  keys,
  readOnly,
  canAdd,
}: {
  storeId: string;
  storeName: string;
  keys: ApiKeySummary[] | null;
  readOnly: boolean;
  /** False on a plan without the API (F-204): the keys can only be stopped. */
  canAdd: boolean;
}) {
  const t = useTranslations("developerApi.keys");
  const tErr = useTranslations("developerApi.errors");
  const router = useRouter();
  const focus = useReturnFocus();
  const [creating, setCreating] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [stopping, setStopping] = useState<ApiKeySummary | null>(null);
  const [isPending, startTransition] = useTransition();
  const full = keys !== null && keyLimitReached(keys);

  const stop = () => {
    if (!stopping) return;
    startTransition(async () => {
      const result = await revokeStoreApiKey(storeId, stopping.id);
      if (!result.success) {
        toast.error(tErr(result.error));
        return;
      }
      setStopping(null);
      const { webhooksOff } = result.data;
      toast.success(webhooksOff > 0 ? t("stoppedWithWebhooks", { count: webhooksOff }) : t("stopped"));
      router.refresh();
    });
  };

  const newKey = (
    <SellerButton size="sm" disabled={readOnly || full} onClick={() => {
        focus.remember();
        setCreating(true);
      }}>
      <Plus aria-hidden />
      {t("new")}
    </SellerButton>
  );

  return (
    <SectionCard icon={KeyRound} title={t("title")} description={t("description", { store: storeName })} action={canAdd && keys?.length ? newKey : undefined}>
      {keys === null ? (
        <LoadError message={t("loadError")} />
      ) : keys.length === 0 ? (
        <EmptyState icon={KeyRound} title={t("empty.title")} description={t("empty.body")} action={canAdd ? newKey : undefined} className="py-2" />
      ) : (
        <ul className="flex flex-col divide-y divide-(--s-line-soft) overflow-hidden rounded-(--s-r-row) border border-(--s-line) bg-(--s-surface)">
          {keys.map((key) => (
            <KeyRow key={key.id} apiKey={key} onStop={() => {
                focus.remember();
                setStopping(key);
              }} />
          ))}
        </ul>
      )}
      {full && <Note>{t("limit", { max: MAX_API_KEYS_PER_STORE })}</Note>}

      {creating && (
        <CreateKeyDialog
          storeId={storeId}
          onClose={() => {
            setCreating(false);
            focus.restore();
          }}
          onCreated={(value) => {
            setCreating(false);
            setToken(value);
            router.refresh();
          }}
        />
      )}
      {token !== null && (
        <OneTimeSecret
          kind="key"
          value={token}
          onClose={() => {
            setToken(null);
            focus.restore();
          }}
        />
      )}

      <ConfirmActionDialog
        open={stopping !== null}
        onOpenChange={(open) => {
          if (open) return;
          setStopping(null);
          focus.restore();
        }}
        title={t("stopConfirm.title")}
        description={<span className="break-words">{t("stopConfirm.body", { name: stopping?.name ?? "" })}</span>}
        confirmLabel={t("stopConfirm.confirm")}
        destructive
        pending={isPending}
        onConfirm={stop}
      />
    </SectionCard>
  );
}

function KeyRow({ apiKey: key, onStop }: { apiKey: ApiKeySummary; onStop: () => void }) {
  const t = useTranslations("developerApi.keys");
  const tPermission = useTranslations("developerApi.permissions");
  const locale = useLocale();
  const { lastUsedAt } = key;
  return (
    <li className="flex items-start gap-3 px-3.5 py-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <bdi title={key.name} className="min-w-0 truncate text-sm font-bold text-(--s-text)">
            {key.name}
          </bdi>
          {key.expired && <Tag tone="danger">{t("expired")}</Tag>}
        </div>
        <ul aria-label={t("permissionsLabel")} className="flex flex-wrap gap-1.5">
          {key.scopes.map((scope) => (
            <li key={scope}>
              <Tag tone={scope === "customers.read" ? "warning" : "muted"}>{tPermission(`${messageKey(scope)}.name`)}</Tag>
            </li>
          ))}
        </ul>
        <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-(--s-subtle)">
          <span>{t("created", { date: formatDate(key.createdAt, locale) })}</span>
          <span>{lastUsedAt ? t.rich("lastUsed", { time: () => <TimeAgo value={lastUsedAt} /> }) : t("neverUsed")}</span>
          <span>{key.expiresAt ? t(key.expired ? "expiredOn" : "expiresOn", { date: formatDate(key.expiresAt, locale) }) : t("noExpiry")}</span>
        </p>
      </div>
      <SellerButton
        variant="mini"
        size="xs"
        className="text-destructive"
        aria-label={t(key.expired ? "removeLabel" : "stopLabel", { name: key.name })}
        onClick={onStop}
      >
        {t(key.expired ? "remove" : "stop")}
      </SellerButton>
    </li>
  );
}

function CreateKeyDialog({ storeId, onClose, onCreated }: { storeId: string; onClose: () => void; onCreated: (token: string) => void }) {
  const t = useTranslations("developerApi.keys");
  const tErr = useTranslations("developerApi.errors");
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<ApiKeyScope[]>(["store.read"]);
  const [expiry, setExpiry] = useState<KeyExpiryDays>(null);
  const [nameError, setNameError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (isPending) return;
    setError(null);
    if (!name.trim()) {
      setNameError(true);
      document.getElementById("api-key-name")?.focus();
      return;
    }
    startTransition(async () => {
      const result = await createStoreApiKey(storeId, { name, scopes, expiresInDays: expiry });
      if (result.success) onCreated(result.data.token);
      else setError(result.error === "limitReached" ? t("limit", { max: MAX_API_KEYS_PER_STORE }) : tErr(result.error));
    });
  };

  return (
    <Modal
      open
      onOpenChange={(open) => !open && !isPending && onClose()}
      title={t("create.title")}
      description={t("create.description")}
      footer={
        <SellerButton type="submit" form="api-key-form" disabled={isPending}>
          {isPending && <LoaderCircle className="animate-spin" aria-hidden />}
          {t("create.submit")}
        </SellerButton>
      }
    >
      <form id="api-key-form" noValidate onSubmit={submit} className="flex flex-col gap-4">
        <Field label={t("create.name")} htmlFor="api-key-name" note={t("create.nameNote")} error={nameError ? t("create.nameError") : undefined}>
          <TextInput
            id="api-key-name"
            dir="auto"
            autoComplete="off"
            maxLength={API_KEY_NAME_MAX}
            value={name}
            aria-invalid={nameError || undefined}
            onChange={(event) => {
              setName(event.target.value);
              setNameError(false);
            }}
          />
        </Field>

        <fieldset className="min-w-0">
          <legend className="mb-2 text-(length:--s-fs-md) font-bold text-(--s-text)">{t("create.permissions")}</legend>
          <div className="flex flex-col divide-y divide-(--s-line-soft) rounded-[18px] border border-(--s-line)">
            {API_KEY_SCOPES.map((scope) => (
              <PermissionRow
                key={scope}
                scope={scope}
                checked={scopes.includes(scope)}
                onChange={(on) => setScopes((current) => (on ? [...current, scope] : current.filter((s) => s !== scope)))}
              />
            ))}
          </div>
        </fieldset>

        <Field label={t("create.expiry")} htmlFor="api-key-expiry">
          <NativeSelect
            id="api-key-expiry"
            value={expiry ?? "none"}
            onChange={(event) => setExpiry(KEY_EXPIRY_DAYS.find((days) => String(days) === event.target.value) ?? null)}
          >
            <option value="none">{t("create.noExpiry")}</option>
            {KEY_EXPIRY_DAYS.map((days) => (
              <option key={days} value={days}>
                {t("create.days", { days })}
              </option>
            ))}
          </NativeSelect>
        </Field>

        <div role="alert" className="empty:hidden">
          {error && <Note tone="danger">{error}</Note>}
        </div>
      </form>
    </Modal>
  );
}

function PermissionRow({ scope, checked, onChange }: { scope: ApiKeyScope; checked: boolean; onChange: (on: boolean) => void }) {
  const t = useTranslations("developerApi.permissions");
  const id = `api-scope-${messageKey(scope)}`;
  const always = scope === "store.read";
  return (
    <div className="flex items-center justify-between gap-3 px-3.5 py-3">
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-(length:--s-fs-md) font-bold text-(--s-text)">
          {t(`${messageKey(scope)}.name`)}
          {always && <Tag>{t("always")}</Tag>}
          {scope === "customers.read" && <Tag tone="warning">{t("personal")}</Tag>}
        </span>
        <small className="block text-pretty text-xs leading-[1.6] text-(--s-subtle)">{t(`${messageKey(scope)}.help`)}</small>
      </label>
      <Toggle id={id} checked={always || checked} disabled={always} onCheckedChange={onChange} />
    </div>
  );
}
