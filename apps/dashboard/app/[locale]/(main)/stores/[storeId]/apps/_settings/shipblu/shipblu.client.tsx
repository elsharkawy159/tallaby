"use client";

import { useEffect, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Check, ExternalLink, KeyRound, LoaderCircle, RefreshCw, TriangleAlert, Truck } from "lucide-react";

import { SHIPBLU_NOTE_MAX, SHIPBLU_PACKAGE_SIZES, type ShipbluSettings } from "@workspace/lib/integrations";
import type { ShipbluOverview } from "@workspace/lib/integrations/server";
import { Field, Note, OptionCard, OptionCards, SectionCard, SellerButton, StatusBadge, TextInput, Toggle, toggleCardClass } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { disconnectStoreApp } from "../../apps.server";
import { DisconnectAppButton } from "../../disconnect-button.client";
import { updateShipbluSettings, verifyShipbluKey } from "./shipblu.server";

const SIGN_UP_URL = "https://business.shipblu.com/en/sign-up";
const DASHBOARD_URL = "https://app.shipblu.com";

/** Store › Apps › ShipBlu (F-210): paste the key, then how shipments are made. */
export function ShipbluApp({ storeId, initial, readOnly }: { storeId: string; initial: ShipbluOverview | null; readOnly: boolean }) {
  const t = useTranslations("storeApps.shipblu");
  const tApps = useTranslations("storeApps");
  const tErr = useTranslations("storeApps.errors");
  const router = useRouter();
  const [overview, setOverview] = useState(initial);
  const [replacing, setReplacing] = useState(false);
  const [testing, startTest] = useTransition();
  const [pending, startTransition] = useTransition();
  useEffect(() => setOverview(initial), [initial]);

  const connected = Boolean(overview?.summary.credentialsSaved);
  const failing = overview?.summary.status === "error";

  const test = () =>
    startTest(async () => {
      const result = await verifyShipbluKey(storeId, "");
      if (result.success) {
        setOverview(result.data);
        toast.success(t("testOk"));
      } else {
        toast.error(tErr(result.error));
      }
      router.refresh();
    });

  const remove = () =>
    startTransition(async () => {
      const result = await disconnectStoreApp(storeId, "shipblu");
      if (!result.success) {
        toast.error(tErr(result.error));
        return;
      }
      toast.success(tApps("removed"));
      router.push(`/stores/${storeId}/apps/shipblu`);
      router.refresh();
    });

  return (
    <div data-clarity-mask="true" className="flex flex-col gap-4">
      {readOnly && <Note tone="amber">{t("readOnly")}</Note>}

      <SectionCard icon={KeyRound} title={t("keyTitle")} description={connected ? undefined : t("keyBody")}>
        {connected && (
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={failing ? "danger" : "success"}>{tApps(failing ? "error" : "connected")}</StatusBadge>
            <span dir="ltr" className="font-montserrat text-[13px] text-(--s-text)">
              ••••{overview?.settings.keyHint ?? "????"}
            </span>
            <div className="ms-auto flex gap-2">
              <SellerButton variant="mini" size="xs" disabled={readOnly || testing} onClick={test}>
                {testing ? <LoaderCircle className="animate-spin" aria-hidden /> : <RefreshCw aria-hidden />}
                {t("test")}
              </SellerButton>
              <SellerButton variant="mini" size="xs" disabled={readOnly} aria-expanded={replacing} onClick={() => setReplacing((open) => !open)}>
                <KeyRound aria-hidden />
                {t("replaceKey")}
              </SellerButton>
            </div>
          </div>
        )}
        {failing && (
          <Note tone="danger" icon={TriangleAlert}>
            {t("errorHelp")}
          </Note>
        )}
        {(!connected || replacing) && (
          <KeyForm
            storeId={storeId}
            readOnly={readOnly}
            onSaved={(next) => {
              setOverview(next);
              setReplacing(false);
              toast.success(t(connected ? "keyReplaced" : "connectedToast"));
              router.refresh();
            }}
          />
        )}
      </SectionCard>

      {connected && overview && (
        <>
          <PreferencesForm storeId={storeId} settings={overview.settings} readOnly={readOnly} onSaved={setOverview} />
          <section className="flex flex-wrap items-center gap-3 rounded-[22px] border-[1.5px] border-dashed border-(--s-field-strong) p-[18px]">
            <div className="min-w-0 flex-1 basis-[220px] text-[13px] text-(--s-muted)">
              <b className="block font-bold text-(--s-text)">{t("dangerTitle")}</b>
              {t("dangerBody")}
            </div>
            <SellerButton asChild variant="mini">
              <a href={DASHBOARD_URL} target="_blank" rel="noopener noreferrer">
                {t("openShipblu")}
                <ExternalLink aria-hidden />
              </a>
            </SellerButton>
            <DisconnectAppButton disabled={readOnly} pending={pending} description={t("disconnectConfirm")} onConfirm={remove} />
          </section>
        </>
      )}
    </div>
  );
}

function KeyForm({ storeId, readOnly, onSaved }: { storeId: string; readOnly: boolean; onSaved: (overview: ShipbluOverview) => void }) {
  const t = useTranslations("storeApps.shipblu");
  const tErr = useTranslations("storeApps.errors");
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    // Empty means "check the saved key", which has its own button.
    if (!key.trim()) {
      setError(tErr("shipbluKeyRequired"));
      return;
    }
    startTransition(async () => {
      setError(null);
      const result = await verifyShipbluKey(storeId, key);
      if (!result.success) {
        setError(tErr(result.error));
        return;
      }
      setKey("");
      onSaved(result.data);
    });
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <ol className="flex flex-col gap-2.5 text-[13px] text-(--s-muted)">
        {(["account", "create", "paste"] as const).map((step, i) => (
          <li key={step} className="flex gap-2.5">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft font-montserrat text-[11.5px] font-bold text-primary-ink">{i + 1}</span>
            <span className="min-w-0 pt-0.5">
              {t.rich(`steps.${step}`, {
                b: (chunks) => <b className="font-bold text-(--s-text)">{chunks}</b>,
                link: (chunks) => (
                  <a href={SIGN_UP_URL} target="_blank" rel="noopener noreferrer" className="font-bold text-(--s-link) underline-offset-4 hover:underline">
                    {chunks}
                  </a>
                ),
              })}
            </span>
          </li>
        ))}
      </ol>
      <Field label={t("keyLabel")} htmlFor="shipblu-key" note={t("keyHint")} error={error ?? undefined}>
        <TextInput
          id="shipblu-key"
          type="password"
          dir="ltr"
          autoComplete="off"
          spellCheck={false}
          className="text-start font-montserrat"
          value={key}
          disabled={readOnly || pending}
          aria-invalid={Boolean(error)}
          onChange={(event) => setKey(event.target.value)}
        />
      </Field>
      <SellerButton type="submit" className="self-start" disabled={readOnly || pending}>
        {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Check aria-hidden />}
        {t(pending ? "checking" : "connect")}
      </SellerButton>
    </form>
  );
}

function PreferencesForm({
  storeId,
  settings,
  readOnly,
  onSaved,
}: {
  storeId: string;
  settings: ShipbluSettings;
  readOnly: boolean;
  onSaved: (overview: ShipbluOverview) => void;
}) {
  const t = useTranslations("storeApps.shipblu");
  const tApps = useTranslations("storeApps");
  const tErr = useTranslations("storeApps.errors");
  const [form, setForm] = useState({
    size: settings.size,
    allowToOpenPackage: settings.allowToOpenPackage,
    requestPickup: settings.requestPickup,
    note: settings.note,
  });
  const [pending, startTransition] = useTransition();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await updateShipbluSettings(storeId, form);
      if (!result.success) {
        toast.error(tErr(result.error));
        return;
      }
      onSaved(result.data);
      toast.success(tApps("saved"));
    });
  };

  return (
    <form onSubmit={submit} noValidate>
      <SectionCard icon={Truck} title={t("prefsTitle")}>
        <Field label={t("sizeTitle")} note={t("sizeHint")}>
          <OptionCards className="grid-cols-[repeat(auto-fit,minmax(min(100%,120px),1fr))]">
            {SHIPBLU_PACKAGE_SIZES.map((size) => (
              <OptionCard
                key={size}
                name="shipblu-size"
                title={t(`sizes.${size}`)}
                checked={form.size === size}
                disabled={readOnly}
                onChange={() => setForm((f) => ({ ...f, size }))}
              />
            ))}
          </OptionCards>
        </Field>
        {(["requestPickup", "allowToOpenPackage"] as const).map((name) => (
          <div key={name} className={cn("flex items-start justify-between gap-4 rounded-2xl border border-(--s-line) p-3.5", toggleCardClass)}>
            <div className="min-w-0">
              <b className="block text-(length:--s-fs-md) font-bold text-(--s-text)">{t(`${name}.title`)}</b>
              <small className="block text-xs text-(--s-subtle)">{t(`${name}.body`)}</small>
            </div>
            <Toggle
              className="max-[600px]:min-h-10"
              aria-label={t(`${name}.title`)}
              checked={form[name]}
              disabled={readOnly}
              onCheckedChange={(checked) => setForm((f) => ({ ...f, [name]: checked }))}
            />
          </div>
        ))}
        <Field label={t("noteTitle")} htmlFor="shipblu-note" note={t("noteHint")}>
          <TextInput
            id="shipblu-note"
            dir="auto"
            maxLength={SHIPBLU_NOTE_MAX}
            placeholder={t("notePlaceholder")}
            value={form.note}
            disabled={readOnly}
            onChange={(event) => setForm((f) => ({ ...f, note: event.target.value }))}
          />
        </Field>
        <SellerButton type="submit" className="self-start" disabled={readOnly || pending}>
          {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Check aria-hidden />}
          {tApps("save")}
        </SellerButton>
      </SectionCard>
    </form>
  );
}
