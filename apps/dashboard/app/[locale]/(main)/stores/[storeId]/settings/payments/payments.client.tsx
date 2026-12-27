"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useRouter } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { AtSign, Banknote, Check, CircleDashed, CreditCard, Eye, HandCoins, Landmark, Link2, LoaderCircle, Pencil, Plus, Settings2, Smartphone, TriangleAlert } from "lucide-react";
import {
  DEPOSIT_MAX_PERCENT,
  DEPOSIT_MIN_PERCENT,
  DEPOSIT_PRESETS,
  MAX_DEPOSIT_AMOUNT,
  MAX_DEPOSIT_MIN_TOTAL,
  MAX_DEPOSIT_PLACES,
  computeDepositPiastres,
  type CodDepositSetting,
  type DepositPlaceMode,
} from "@workspace/lib/orders/cod-deposit";

import {
  INSTAPAY_RECEIVE_TYPES,
  STORE_PAYMENT_METHODS,
  codSettingsSchema,
  instapayDetailsSchema,
  instapayReceiveType,
  operatorHint,
  walletDetailsSchema,
  type InstapayReceiveType,
  type StorePayments,
} from "@workspace/lib/payments/store-methods";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@workspace/ui/components/sheet";
import { ChoiceCheck, Field, Note, Rows, SectionCard, SellerButton, Tag, TextArea, TextInput, Toggle, fieldClass, toggleCardClass } from "@/components/seller-ui";
import { DEFAULT_CURRENCY } from "@workspace/lib";
import { FREE_ORDER_FEE_PIASTRES } from "@workspace/lib/billing";
import { gatewaySupportsCurrency, isTransferAllowedForCurrency } from "@workspace/lib/payments/store-methods";
import { CurrencyInput } from "@/components/form/currency-input";
import { formatNumber, formatPiastres, moneyUnitText, type MoneyUnit } from "@/lib/i18n/format";
import { PaymentMethodLogo } from "@/components/payments/payment-method-logo";
import { cn } from "@/lib/utils";
import { TutorialVideoButton } from "@/components/tutorials/tutorial-video-button.client";
import { saveCodDeposit, saveDefaultPaymentMethod, saveStorePaymentMethod } from "./payments.server";
import { toDetails, type PaymentDetailsFormValues } from "./payments.dto";
import type { StoreGatewayOverview } from "@workspace/lib/payments/store-gateways/server";
import { APP_DRAWER_CLASS, APP_DRAWER_FOOTER_CLASS } from "../../apps/app-drawer.lib";
import { StoreGatewaysCard } from "./gateways.client";
import { PlacePicker, useShippingLib } from "../../shipping/place-picker.client";

export type LiveKey = "cod" | "vodafone_cash" | "e_cash" | "we_pay" | "orange_cash" | "instapay";
export type Entry = { enabled: boolean; details?: Record<string, string>; fee?: number; maxOrder?: number; note?: string };
export type Change = { enabled: boolean; details?: unknown; fee?: number; maxOrder?: number | null; note?: string };

const LIVE = STORE_PAYMENT_METHODS.filter((m) => m.status === "live");
const WALLETS = LIVE.filter((m) => m.key !== "cod").map((m) => m.key as LiveKey);
const EMPTY: PaymentDetailsFormValues = { holderName: "", phone: "", ipa: "", iban: "", paymentLink: "" };

/** InstaPay "receive by" choices: the field each one fills and how it reads. */
const RECEIVE_INPUT: Record<
  InstapayReceiveType,
  { icon: typeof AtSign; placeholder: string; inputMode?: "tel" | "email" | "url" }
> = {
  ipa: { icon: AtSign, placeholder: "name@instapay", inputMode: "email" },
  phone: { icon: Smartphone, placeholder: "01XXXXXXXXX", inputMode: "tel" },
  iban: { icon: Landmark, placeholder: "EG00 0000 0000 0000 0000 0000 0000 0" },
  paymentLink: { icon: Link2, placeholder: "https://ipn.eg/…", inputMode: "url" },
};

/** The order the drawer lists them in: the payment link first, as the easiest for customers. */
const RECEIVE_BY_OPTIONS: InstapayReceiveType[] = [
  "paymentLink",
  ...INSTAPAY_RECEIVE_TYPES.filter((type) => type !== "paymentLink"),
];

/** Field errors from the shared detail schemas, keyed by field. */
function fieldErrors(
  kind: "wallet" | "instapay",
  v: PaymentDetailsFormValues,
  receiveBy: InstapayReceiveType,
): Partial<Record<keyof PaymentDetailsFormValues, string>> {
  // The picked InstaPay identifier is required; the schema alone would call an empty one "invalid".
  if (kind === "instapay" && !v[receiveBy].trim()) {
    const rest = fieldErrors(kind, { ...v, [receiveBy]: "x" }, receiveBy);
    return { ...rest, [receiveBy]: "identifier_required" };
  }
  const schema = kind === "wallet" ? walletDetailsSchema : instapayDetailsSchema;
  const parsed = schema.safeParse(toDetails(kind, v, receiveBy));
  if (parsed.success) return {};
  const out: Partial<Record<keyof PaymentDetailsFormValues, string>> = {};
  for (const issue of parsed.error.issues) {
    const field = (issue.path[0] as keyof PaymentDetailsFormValues) ?? "holderName";
    out[field] ??= ["phone_invalid", "ipa_invalid", "iban_invalid", "iban_checksum", "link_invalid", "identifier_required"].includes(issue.message)
      ? issue.message
      : field === "holderName"
        ? "holder_invalid"
        : "invalid";
  }
  return out;
}

/** "010 •••• 5678": enough to recognise the number without showing it. */
const maskNumber = (n: string) => (n.length > 7 ? `${n.slice(0, 3)} •••• ${n.slice(-4)}` : n);

/**
 * Store settings › Payment methods: a Cash card and a Wallets & instant transfer
 * card, then the seller's card gateway, beside what the customer sees at
 * checkout. COD is always set up; a wallet is "not set up" until
 * it has details. Each change saves at once, except the deposit rules, which
 * have their own Save button.
 */
export function StorePaymentsSettings({
  money,
  storeId,
  initial,
  initialDeposit,
  depositPlaceLabels,
  gateways,
  easykashCallbackUrl,
  readOnly,
  feeOnDelivery = false,
}: {
  /** The store's currency: the cash fee and maximum are in it. */
  money: MoneyUnit;
  storeId: string;
  initial: StorePayments;
  /** `stores.settings.codDeposit` (F-21). */
  initialDeposit: CodDepositSetting | null;
  /** Labels of the saved deposit places, read on the server. */
  depositPlaceLabels?: Record<string, string>;
  gateways: StoreGatewayOverview;
  /** This seller's EasyKash Callback URL, computed on the server (null: no public backend URL). */
  easykashCallbackUrl: string | null;
  readOnly: boolean;
  /** `fee_on_delivery` (owner, 2026-11-26): the order fee is taken when the order is delivered. */
  feeOnDelivery?: boolean;
}) {
  const t = useTranslations("storePayments");
  const tSetup = useTranslations("storeSetup");
  const tApp = useTranslations("storeApps.providers");
  const locale = useLocale();
  const router = useRouter();
  const [payments, setPayments] = useState<StorePayments>(initial);
  const [editing, setEditing] = useState<LiveKey | null>(null);
  const [isPending, startTransition] = useTransition();
  const entry = (key: LiveKey) => payments[key] as Entry | undefined;
  const isSetUp = (key: LiveKey) => key === "cod" || !!entry(key)?.details;
  // Egyptian wallets, InstaPay and card payment work only in pounds. The saved settings stay, in case the store goes back to EGP.
  const egyptian = (money.currency ?? DEFAULT_CURRENCY) === DEFAULT_CURRENCY;
  const egyptOnly = (key: LiveKey) => !egyptian && key !== "cod" && !isTransferAllowedForCurrency(key, money.currency ?? DEFAULT_CURRENCY);
  const enabledKeys = LIVE.map((m) => m.key as LiveKey).filter((key) => entry(key)?.enabled && !egyptOnly(key));
  const enabledCount = enabledKeys.length;

  const save = (key: LiveKey, change: Change, onDone?: () => void) =>
    startTransition(async () => {
      const result = await saveStorePaymentMethod(storeId, key, change);
      if (result.success) {
        setPayments(result.data);
        toast.success(t("saved"));
        onDone?.();
        router.refresh();
      } else {
        toast.error(t(`errors.${result.error}`));
      }
    });

  const toggle = (key: LiveKey, on: boolean) => {
    // The last enabled method stays on; the server refuses it too.
    if (!on && enabledCount <= 1) {
      toast.error(t("errors.lastMethod"));
      return;
    }
    save(key, { enabled: on });
  };

  const row = (key: LiveKey) => {
    const e = entry(key);
    const setUp = isSetUp(key);
    const off = egyptOnly(key);
    const on = !!e?.enabled && !off;
    const locked = on && enabledCount <= 1;
    const label = t(`methods.${key}.name`);
    return (
      <div key={key} className="flex flex-wrap items-center gap-3 px-3.5 py-3 transition-colors duration-150 hover:bg-(--s-tint) [&+&]:border-t [&+&]:border-(--s-line-soft)">
        <PaymentMethodLogo method={key} label={label} className="size-10 rounded-xl border-(--s-line)" />
        <div className="min-w-0 flex-1 basis-[180px]">
          <b className="flex flex-wrap items-center gap-2 text-sm font-bold text-(--s-text)">
            {label}
            <StatusTag setUp={setUp} on={on} />
          </b>
          <small className="block text-xs leading-relaxed text-(--s-subtle)">{t(`methods.${key}.description`)}</small>
          <DetailsLine methodKey={key} entry={e} money={money} />
        </div>
        <div className="ms-auto flex items-center gap-2.5">
          {setUp ? (
            <>
              <SellerButton variant="mini" size="xs" disabled={readOnly || isPending || off} onClick={() => setEditing(key)}>
                <Pencil aria-hidden />
                {t("edit")}
              </SellerButton>
              <Toggle
                checked={on}
                disabled={readOnly || isPending || off}
                aria-disabled={locked || undefined}
                className={cn("max-[600px]:min-h-10", locked && "opacity-55")}
                title={locked ? t("lastMethodLocked") : undefined}
                onCheckedChange={(next) => toggle(key, next)}
                aria-label={t("toggle", { method: label })}
              />
            </>
          ) : (
            <SellerButton variant="solid" size="xs" disabled={readOnly || isPending || off} onClick={() => setEditing(key)}>
              <Plus aria-hidden />
              {t("setUp")}
            </SellerButton>
          )}
        </div>
      </div>
    );
  };

  const connectedGateway = gateways.connected?.provider;
  const codFee = entry("cod")?.fee;
  // A deposit is paid to the seller: an enabled wallet / InstaPay, or the card gateway in this currency (F-21).
  const gatewayPays = Boolean(connectedGateway && gatewaySupportsCurrency(connectedGateway, money.currency ?? DEFAULT_CURRENCY));
  const depositPayable = gatewayPays || enabledKeys.some((key) => key !== "cod");
  const codOn = enabledKeys.includes("cod");

  // The customer's list in checkout order (cash, card, then transfers), as checkout values.
  const previewMethods: { value: string; label: string; logo?: string }[] = [
    ...(enabledKeys.includes("cod") ? [{ value: "cash_on_delivery", label: t("methods.cod.name"), logo: "cod" }] : []),
    ...(connectedGateway && gatewaySupportsCurrency(connectedGateway, money.currency ?? DEFAULT_CURRENCY) ? [{ value: "online_payment", label: tApp(`${connectedGateway}.name`), logo: "card" }] : []),
    ...enabledKeys.filter((key) => key !== "cod").map((key) => ({ value: key, label: t(`methods.${key}.name`), logo: key })),
  ];
  // As checkout: the seller's pick while it is offered, else the first method.
  const effectiveDefault = previewMethods.some((m) => m.value === payments.defaultMethod) ? payments.defaultMethod : previewMethods[0]?.value;

  const chooseDefault = (method: string) =>
    startTransition(async () => {
      const result = await saveDefaultPaymentMethod(storeId, method);
      if (result.success) {
        setPayments(result.data);
        toast.success(t("defaultMethodSaved"));
        router.refresh();
      } else {
        toast.error(t(`errors.${result.error}`));
      }
    });

  return (
    <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] items-start gap-4 max-[860px]:grid-cols-1">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex justify-end">
          <TutorialVideoButton video="T-07" />
        </div>
        {readOnly && <Note tone="amber">{t("readOnly")}</Note>}
        {!egyptian && <Note tone="amber">{t("currencyNotice", { unit: moneyUnitText(locale, money) })}</Note>}
        <Note tone="info">{t("checkoutNotice", { fee: formatPiastres(FREE_ORDER_FEE_PIASTRES, locale) })}</Note>

        <SectionCard icon={Banknote} tone="success" title={t("cashTitle")} description={t("cashDescription")}>
          <Rows>{row("cod")}</Rows>
          <DepositSettings
            storeId={storeId}
            initial={initialDeposit}
            placeLabels={depositPlaceLabels}
            codOn={codOn}
            payable={depositPayable}
            money={money}
            readOnly={readOnly}
          />
        </SectionCard>

        <SectionCard
          id="payments-wallets"
          icon={Smartphone}
          title={
            <>
              {t("walletsTitle")}
              <Tag>{t("walletsCount", { on: WALLETS.filter((k) => entry(k)?.enabled).length, total: WALLETS.length })}</Tag>
            </>
          }
          description={t("walletsDescription")}
        >
          <Rows>{WALLETS.map(row)}</Rows>
        </SectionCard>

        <div id="payments-card-gateway" className="scroll-mt-24">
          <StoreGatewaysCard storeId={storeId} initial={gateways} readOnly={readOnly} feeOnDelivery={feeOnDelivery} currency={money.currency ?? DEFAULT_CURRENCY} easykashCallbackUrl={easykashCallbackUrl} />
        </div>
      </div>

      {/* Follows every save; the store's real checkout list, with no sample amounts. Tapping a method makes it the one checkout selects first. */}
      <SectionCard
        icon={Eye}
        title={tSetup("customerSeesTitle")}
        description={t("defaultMethodHint")}
        className="sticky top-[76px] max-[860px]:static"
      >
        <div role="radiogroup" aria-label={t("defaultMethodLabel")} className="flex flex-col gap-2 rounded-[18px] border border-(--s-line) bg-(--s-tint) p-3.5">
          <b className="text-sm font-bold text-(--s-ink)">{tSetup("customerSeesHeading")}</b>
          {previewMethods.map((method) => {
            const selected = method.value === effectiveDefault;
            return (
              <button
                key={method.value}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={readOnly || isPending}
                onClick={() => !selected && chooseDefault(method.value)}
                className={cn(
                  "flex min-h-(--s-h-lg) w-full items-center gap-2.5 rounded-(--s-r-field) border-[1.5px] border-(--s-line) bg-(--s-surface) px-3 py-2.5 text-start transition-colors duration-150 enabled:hover:border-(--s-field-strong) disabled:cursor-default",
                  selected && "border-(--s-primary) enabled:hover:border-(--s-primary)",
                )}
              >
                <span className={cn("size-4 shrink-0 rounded-full border-2 border-(--s-field-strong)", selected && "border-[5px] border-(--s-primary)")} />
                {method.logo && <PaymentMethodLogo method={method.logo} label="" className="size-7 rounded-lg border-(--s-line) text-[9px]" />}
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-(--s-text)">{method.label}</span>
                {selected ? (
                  <Tag tone="success">{t("defaultMethodTag")}</Tag>
                ) : method.value === "cash_on_delivery" && codFee ? (
                  <small className="text-[11.5px] whitespace-nowrap text-(--s-subtle)">{t("codFeeLine", { fee: codFee, currency: moneyUnitText(locale, money) })}</small>
                ) : null}
              </button>
            );
          })}
        </div>
      </SectionCard>

      {editing && (
        <MethodSheet
          key={editing}
          methodKey={editing}
          money={money}
          entry={entry(editing)}
          pending={isPending}
          onClose={() => setEditing(null)}
          onSave={(change) => save(editing, change, () => setEditing(null))}
        />
      )}
    </div>
  );
}

function StatusTag({ setUp, on }: { setUp: boolean; on: boolean }) {
  const t = useTranslations("storePayments");
  if (!setUp) {
    return (
      <Tag tone="warning">
        <CircleDashed aria-hidden />
        {t("status.notSetUp")}
      </Tag>
    );
  }
  if (on) {
    return (
      <Tag tone="success">
        <Check aria-hidden />
        {t("status.on")}
      </Tag>
    );
  }
  return <Tag>{t("status.off")}</Tag>;
}

function DetailsLine({ methodKey, entry, money }: { methodKey: LiveKey; entry?: Entry; money: MoneyUnit }) {
  const t = useTranslations("storePayments");
  const locale = useLocale();
  const unit = moneyUnitText(locale, money);
  const line = "mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-(--s-muted)";
  const icon = "size-3.5 text-(--s-subtle)";
  if (methodKey === "cod") {
    const parts = [entry?.fee ? t("codFeeLine", { fee: entry.fee, currency: unit }) : t("codNoFee")];
    if (entry?.maxOrder) parts.push(t("codMaxSummary", { max: entry.maxOrder, currency: unit }));
    return (
      <p className={line}>
        <Settings2 className={icon} aria-hidden />
        {parts.join(" · ")}
      </p>
    );
  }
  const d = entry?.details;
  if (!d) return null;
  const type = methodKey === "instapay" ? instapayReceiveType(d) : "phone";
  const id =
    type === "ipa" ? d.ipa
    : type === "phone" ? maskNumber(d.phone ?? "")
    : type === "iban" ? `•••• ${d.iban?.slice(-4)}`
    : t("receiveBy.paymentLink");
  const Icon = RECEIVE_INPUT[type].icon;
  return (
    <p className={line}>
      <Icon className={icon} aria-hidden />
      <bdi dir="ltr" className="font-montserrat">
        {id}
      </bdi>
      · {t("holderSummary", { name: d.holderName })}
    </p>
  );
}

/** A method's details sheet. */
export function MethodSheet({
  methodKey,
  money,
  entry,
  pending,
  onClose,
  onSave,
}: {
  methodKey: LiveKey;
  money: MoneyUnit;
  entry?: Entry;
  pending: boolean;
  onClose: () => void;
  onSave: (change: Change) => void;
}) {
  const t = useTranslations("storePayments");
  const locale = useLocale();
  const label = t(`methods.${methodKey}.name`);
  const kind = methodKey === "cod" ? "cod" : methodKey === "instapay" ? "instapay" : "wallet";
  const setUp = kind === "cod" || !!entry?.details;
  const [values, setValues] = useState<PaymentDetailsFormValues>({ ...EMPTY, ...(entry?.details ?? {}) });
  const [receiveBy, setReceiveBy] = useState<InstapayReceiveType>(() =>
    entry?.details ? instapayReceiveType(entry.details) : "paymentLink",
  );
  const [fee, setFee] = useState(entry?.fee ? String(entry.fee) : "");
  const [maxOrder, setMaxOrder] = useState(entry?.maxOrder ? String(entry.maxOrder) : "");
  const [note, setNote] = useState(entry?.note ?? "");
  const [submitted, setSubmitted] = useState(false);

  const errors = kind === "cod" ? {} : fieldErrors(kind, values, receiveBy);
  const feeValue = fee ? Number(fee) : 0;
  const maxValue = maxOrder ? Number(maxOrder) : undefined;
  const feeValid = Number.isInteger(feeValue) && feeValue >= 0 && feeValue <= 500;
  const maxValid = codSettingsSchema.shape.maxOrder.safeParse(maxValue).success;
  const hint = kind === "wallet" && values.phone ? operatorHint(values.phone) : null;
  const hintMismatch = kind === "wallet" && hint && hint !== methodKey;
  // Saving details turns the method on; it can be switched off from the list.
  const enabled = methodKey === "cod" ? (entry?.enabled ?? true) : true;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (kind === "cod") {
      if (feeValid && maxValid) onSave({ enabled, fee: feeValue, maxOrder: maxValue ?? null, note: note.trim() });
      return;
    }
    if (Object.keys(errors).length === 0) onSave({ enabled, details: toDetails(kind, values, receiveBy) });
  };

  const field = (
    name: keyof PaymentDetailsFormValues,
    opts: { ltr?: boolean; placeholder?: string; inputMode?: "tel" | "email" | "url"; help?: string; label?: string } = {},
  ) => {
    const error = submitted ? errors[name] : undefined;
    return (
      <Field
        label={opts.label ?? t(`fields.${name}`)}
        htmlFor={`pm-${name}`}
        note={opts.help}
        error={error ? t(`fieldErrors.${error}`) : undefined}
      >
        <TextInput
          id={`pm-${name}`}
          className={cn(opts.ltr && "text-start font-montserrat")}
          dir={opts.ltr ? "ltr" : undefined}
          inputMode={opts.inputMode}
          placeholder={opts.placeholder}
          value={values[name]}
          aria-invalid={!!error}
          onChange={(ev) => setValues((v) => ({ ...v, [name]: ev.target.value }))}
        />
      </Field>
    );
  };

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent side={locale.startsWith("ar") ? "left" : "right"} className={APP_DRAWER_CLASS}>
        <SheetHeader className="border-b border-(--s-line-soft) px-[18px] py-4 pe-14">
          <div className="flex items-center gap-3">
            <PaymentMethodLogo method={methodKey} label={label} className="border-(--s-line)" />
            <div className="min-w-0">
              <SheetTitle className="text-(length:--s-fs-head) font-bold text-(--s-ink)">{t(setUp ? "editTitle" : "setUpTitle", { method: label })}</SheetTitle>
              <SheetDescription className="text-[12.5px] text-(--s-subtle)">{t(`methods.${methodKey}.setupHelp`)}</SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <form id="pm-form" onSubmit={submit} noValidate className="flex flex-1 flex-col gap-4 overflow-y-auto p-[18px]">
          {kind === "cod" ? (
            <>
              <Field
                label={t("fields.codFeeLabel")}
                hint={t("optional")}
                htmlFor="pm-fee"
                note={t("fields.codFeeHelp")}
                error={submitted && !feeValid ? t("fieldErrors.codInvalid") : undefined}
              >
                <CurrencyInput {...money} id="pm-fee" placeholder="0" decimals={false} value={fee} onChange={setFee} invalid={submitted && !feeValid} />
              </Field>
              <Field
                label={t("fields.codMax")}
                hint={t("optional")}
                htmlFor="pm-max"
                note={t("fields.codMaxHelp")}
                error={submitted && !maxValid ? t("fieldErrors.codMaxInvalid") : undefined}
              >
                <CurrencyInput
                  {...money}
                  id="pm-max"
                  placeholder={t("fields.codMaxPlaceholder")}
                  decimals={false}
                  value={maxOrder}
                  onChange={setMaxOrder}
                  invalid={submitted && !maxValid}
                />
              </Field>
              <Field label={t("fields.noteLabel")} hint={t("optional")} htmlFor="pm-note">
                <TextArea
                  id="pm-note"
                  maxLength={300}
                  placeholder={t("fields.notePlaceholder")}
                  value={note}
                  onChange={(ev) => setNote(ev.target.value)}
                />
              </Field>
            </>
          ) : (
            <>
              {kind === "wallet" && field("phone", { ltr: true, inputMode: "tel", placeholder: "01XXXXXXXXX", help: t("fields.phoneHelp") })}
              {kind === "instapay" && (
                <>
                  <Field label={t("receiveBy.label")} htmlFor="pm-receive-by">
                    <Select value={receiveBy} onValueChange={(next) => setReceiveBy(next as InstapayReceiveType)}>
                      <SelectTrigger id="pm-receive-by" className={cn(fieldClass, "!h-(--s-h-field)")}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {RECEIVE_BY_OPTIONS.map((type) => {
                          const Icon = RECEIVE_INPUT[type].icon;
                          return (
                            <SelectItem key={type} value={type}>
                              <Icon className="size-4 text-muted-foreground" aria-hidden />
                              {t(`receiveBy.${type}`)}
                              {type === "paymentLink" && <Tag tone="success">{t("receiveBy.recommended")}</Tag>}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </Field>
                  {field(receiveBy, {
                    ltr: true,
                    label: t(`receiveBy.${receiveBy}Field`),
                    placeholder: RECEIVE_INPUT[receiveBy].placeholder,
                    inputMode: RECEIVE_INPUT[receiveBy].inputMode,
                    help: t(`receiveBy.${receiveBy}Help`),
                  })}
                </>
              )}
              {field("holderName", { help: t("fields.holderHelp") })}
              {hintMismatch && (
                <Note tone="amber" icon={TriangleAlert}>
                  {t("operatorHint", { operator: t(`methods.${hint}.name`), method: label })}
                </Note>
              )}
              <ol className="flex flex-col gap-2 rounded-2xl bg-(--s-tint) px-3.5 py-3 text-[12.5px] text-(--s-muted)">
                {(["choose", "transfer", "confirm"] as const).map((step, i) => (
                  <li key={step} className="flex gap-2.5">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft font-montserrat text-[11.5px] font-bold text-primary-ink">{i + 1}</span>
                    <span className="min-w-0 pt-0.5">{t(`howItWorks.${step}`, { method: label })}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </form>

        <SheetFooter className={APP_DRAWER_FOOTER_CLASS}>
          <SellerButton variant="outline" onClick={onClose} disabled={pending}>
            {t("cancel")}
          </SellerButton>
          <SellerButton type="submit" form="pm-form" disabled={pending}>
            {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Check aria-hidden />}
            {setUp ? t("save") : t("saveAndEnable")}
          </SellerButton>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

/** Sample order for the deposit example line, in store currency units. */
const DEPOSIT_EXAMPLE_TOTAL = 1000;
/** The share a new deposit starts at. */
const DEFAULT_DEPOSIT_PERCENT = 20;

type DepositWhere = "all" | DepositPlaceMode;
/** A share of the order total, or the same fixed amount on every order (owner, 2026-12-13). */
type DepositKind = "percent" | "amount";

/** The deposit editor's values as typed ("" = empty). */
type DepositDraft = {
  kind: DepositKind;
  amount: string;
  percentChoice: number | "custom";
  customPercent: string;
  where: DepositWhere;
  places: string[];
  minTotalOn: boolean;
  minTotal: string;
};

const isPreset = (p: number) => (DEPOSIT_PRESETS as readonly number[]).includes(p);

function draftFrom(setting: CodDepositSetting | null): DepositDraft {
  const percent = setting?.percent ?? DEFAULT_DEPOSIT_PERCENT;
  return {
    kind: setting?.amount != null ? "amount" : "percent",
    amount: setting?.amount != null ? String(setting.amount) : "",
    percentChoice: isPreset(percent) ? percent : "custom",
    customPercent: isPreset(percent) ? "" : String(percent),
    where: setting?.places?.mode ?? "all",
    places: setting?.places?.keys ?? [],
    minTotalOn: setting?.minTotal != null,
    minTotal: setting?.minTotal != null ? String(setting.minTotal) : "",
  };
}

/** The draft as a setting, with what is wrong with it (the server checks it again). */
function settingFrom(draft: DepositDraft): {
  setting: CodDepositSetting | null;
  errors: { percent?: boolean; amount?: boolean; places?: "empty" | "tooMany"; minTotal?: boolean };
} {
  const percent = draft.percentChoice === "custom" ? Number(draft.customPercent) : draft.percentChoice;
  const amount = Number(draft.amount);
  const errors: ReturnType<typeof settingFrom>["errors"] = {};
  if (draft.kind === "amount") {
    if (!(draft.amount.trim() && Number.isInteger(amount) && amount >= 1 && amount <= MAX_DEPOSIT_AMOUNT)) errors.amount = true;
  } else if (!(draft.percentChoice !== "custom" || (draft.customPercent.trim() && Number.isInteger(percent) && percent >= DEPOSIT_MIN_PERCENT && percent <= DEPOSIT_MAX_PERCENT))) {
    errors.percent = true;
  }
  if (draft.where !== "all" && draft.places.length === 0) errors.places = "empty";
  if (draft.where !== "all" && draft.places.length > MAX_DEPOSIT_PLACES) errors.places = "tooMany";
  const minTotal = Number(draft.minTotal);
  if (draft.minTotalOn && !(draft.minTotal.trim() && Number.isInteger(minTotal) && minTotal > 0 && minTotal <= MAX_DEPOSIT_MIN_TOTAL)) {
    errors.minTotal = true;
  }
  if (Object.keys(errors).length > 0) return { setting: null, errors };
  return {
    setting: {
      ...(draft.kind === "amount" ? { amount } : { percent }),
      ...(draft.where !== "all" && { places: { mode: draft.where, keys: draft.places } }),
      ...(draft.minTotalOn && { minTotal }),
    },
    errors,
  };
}

const sameSetting = (a: CodDepositSetting | null, b: CodDepositSetting | null) => JSON.stringify(a) === JSON.stringify(b);

/** A segmented choice button (percent presets, where). */
function ChoiceButton({ selected, disabled, onClick, children, className }: { selected: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "relative min-h-(--s-h-lg) rounded-(--s-r-field) border-[1.5px] border-(--s-line) bg-(--s-surface) px-3 text-(length:--s-fs-md) font-bold text-(--s-text) transition-colors duration-150 enabled:hover:border-(--s-field-strong) disabled:cursor-default disabled:opacity-60",
        selected && "border-(--s-primary) bg-primary-soft text-primary-ink enabled:hover:border-(--s-primary)",
        className,
      )}
    >
      {children}
      <ChoiceCheck selected={selected} className="end-1 top-1 size-4" />
    </button>
  );
}

/**
 * Cash on delivery › Deposit (عربون, ROADMAP.md F-21): a COD order pays a
 * share first, to the seller's own wallet / InstaPay or card gateway, and the
 * rest on delivery. The seller picks 10, 20 or 50 % or their own percent, and
 * can ask it only in some places, everywhere but some, or from an order total
 * (owner, 2026-11-28). It can't be turned on without cash on delivery and an
 * online way to pay the seller; the seller is pointed to set one up first.
 */
function DepositSettings({
  storeId,
  initial,
  placeLabels,
  codOn,
  payable,
  money,
  readOnly,
}: {
  storeId: string;
  initial: CodDepositSetting | null;
  placeLabels?: Record<string, string>;
  codOn: boolean;
  payable: boolean;
  money: MoneyUnit;
  readOnly: boolean;
}) {
  const t = useTranslations("storePayments.deposit");
  const tErr = useTranslations("storePayments");
  const locale = useLocale();
  const router = useRouter();
  const [saved, setSaved] = useState<CodDepositSetting | null>(initial);
  const [draft, setDraft] = useState<DepositDraft>(() => draftFrom(initial));
  const [submitted, setSubmitted] = useState(false);
  const [askedWithoutMethod, setAskedWithoutMethod] = useState(false);
  const [pending, startTransition] = useTransition();
  const canTurnOn = codOn && payable;
  const on = Boolean(saved);
  const paused = on && !canTurnOn;
  const unit = moneyUnitText(locale, money);
  // Every number in English digits, Arabic too (owner, 2026-11-28).
  const fmt = (n: number) => formatNumber(n, locale, { maximumFractionDigits: 2 });
  const egyptian = (money.currency ?? DEFAULT_CURRENCY) === DEFAULT_CURRENCY;
  const placesLib = useShippingLib();

  const { setting, errors } = settingFrom(draft);
  const dirty = on && !sameSetting(setting, saved);
  const update = (patch: Partial<DepositDraft>) => setDraft((d) => ({ ...d, ...patch }));

  const save = (next: CodDepositSetting | null) =>
    startTransition(async () => {
      const result = await saveCodDeposit(storeId, next);
      if (result.success) {
        setSaved(result.data);
        setDraft(draftFrom(result.data));
        setSubmitted(false);
        toast.success(t(result.data ? "saved" : "turnedOff"));
        router.refresh();
      } else {
        toast.error(tErr(`errors.${result.error}`));
      }
    });

  const turn = (next: boolean) => {
    if (!next) return save(null);
    // No way to pay the seller yet: say what to set up first instead of a dead switch.
    if (!canTurnOn) {
      setAskedWithoutMethod(true);
      toast.error(tErr(!codOn ? "errors.depositCodOff" : "errors.depositNoMethod"));
      return;
    }
    save({ percent: DEFAULT_DEPOSIT_PERCENT });
  };

  const submit = () => {
    setSubmitted(true);
    if (setting) save(setting);
  };

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  // The example follows what is typed; while a fixed amount is still empty or wrong, it shows nothing.
  const exampleRule =
    setting ??
    (draft.kind === "amount"
      ? saved?.amount != null ? { amount: saved.amount } : null
      : { percent: saved?.percent ?? DEFAULT_DEPOSIT_PERCENT });
  const exampleDeposit = exampleRule ? computeDepositPiastres(DEPOSIT_EXAMPLE_TOTAL * 100, exampleRule) / 100 : null;

  return (
    <div className={cn("mt-3 flex flex-col gap-3 rounded-2xl border border-(--s-line) p-3.5", toggleCardClass)}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink">
          <HandCoins className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1 basis-[180px]">
          <b className="flex flex-wrap items-center gap-2 text-sm font-bold text-(--s-text)">
            {t("title")}
            {on && !paused && saved && (
              <Tag tone="success">
                {saved.amount != null ? t("onTagAmount", { amount: fmt(saved.amount), currency: unit }) : t("onTag", { percent: fmt(saved.percent) })}
              </Tag>
            )}
            {paused && <Tag tone="warning">{t("pausedTag")}</Tag>}
          </b>
          <small className="block text-xs leading-relaxed text-(--s-subtle)">{t("description")}</small>
        </div>
        <Toggle
          checked={on}
          disabled={readOnly || pending}
          aria-disabled={(!on && !canTurnOn) || undefined}
          className={cn("ms-auto max-[600px]:min-h-10", !on && !canTurnOn && "opacity-55")}
          onCheckedChange={turn}
          aria-label={t("toggle")}
        />
      </div>

      {!canTurnOn && (
        <Note tone={paused || askedWithoutMethod ? "amber" : "info"} icon={paused || askedWithoutMethod ? TriangleAlert : undefined}>
          <p>{t(!codOn ? "needsCod" : "needsMethod")}</p>
          {codOn && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              <SellerButton variant="mini" size="xs" onClick={() => scrollTo("payments-wallets")}>
                <Smartphone aria-hidden />
                {t("setUpWallet")}
              </SellerButton>
              {egyptian && (
                <SellerButton variant="mini" size="xs" onClick={() => scrollTo("payments-card-gateway")}>
                  <CreditCard aria-hidden />
                  {t("connectCard")}
                </SellerButton>
              )}
            </div>
          )}
        </Note>
      )}

      {on && (
        <>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-[13px] font-bold text-(--s-text)">{t("kindLabel")}</legend>
            <div role="radiogroup" aria-label={t("kindLabel")} className="grid grid-cols-2 gap-2">
              {(["percent", "amount"] as const).map((kind) => (
                <ChoiceButton key={kind} selected={draft.kind === kind} disabled={readOnly || pending} onClick={() => update({ kind })}>
                  {t(`kind.${kind}`)}
                </ChoiceButton>
              ))}
            </div>
            {draft.kind === "amount" ? (
              <Field
                htmlFor="deposit-amount"
                note={t("amountHelp")}
                error={submitted && errors.amount ? t("amountError") : undefined}
              >
                <CurrencyInput
                  {...money}
                  id="deposit-amount"
                  placeholder="100"
                  decimals={false}
                  value={draft.amount}
                  onChange={(amount) => update({ amount })}
                  invalid={submitted && !!errors.amount}
                />
              </Field>
            ) : (
            <>
            <div role="radiogroup" aria-label={t("percentLabel")} className="grid grid-cols-4 gap-2 max-[420px]:grid-cols-2">
              {DEPOSIT_PRESETS.map((p) => (
                <ChoiceButton
                  key={p}
                  selected={draft.percentChoice === p}
                  disabled={readOnly || pending}
                  onClick={() => update({ percentChoice: p })}
                  className="font-montserrat text-(length:--s-fs-sub)"
                >
                  <bdi dir="ltr">{fmt(p)}%</bdi>
                </ChoiceButton>
              ))}
              <ChoiceButton
                selected={draft.percentChoice === "custom"}
                disabled={readOnly || pending}
                onClick={() => update({ percentChoice: "custom" })}
              >
                {t("customPercent")}
              </ChoiceButton>
            </div>
            {draft.percentChoice === "custom" && (
              <Field
                htmlFor="deposit-custom-percent"
                note={t("customPercentHelp", { min: fmt(DEPOSIT_MIN_PERCENT), max: fmt(DEPOSIT_MAX_PERCENT) })}
                error={submitted && errors.percent ? t("customPercentError", { min: fmt(DEPOSIT_MIN_PERCENT), max: fmt(DEPOSIT_MAX_PERCENT) }) : undefined}
              >
                <div className="relative max-w-[180px]">
                  <TextInput
                    id="deposit-custom-percent"
                    dir="ltr"
                    inputMode="numeric"
                    autoFocus
                    className="pr-9 text-start font-montserrat"
                    placeholder="25"
                    value={draft.customPercent}
                    aria-invalid={submitted && errors.percent ? true : undefined}
                    disabled={readOnly || pending}
                    onChange={(ev) => update({ customPercent: ev.target.value.replace(/[^\d]/g, "").slice(0, 2) })}
                  />
                  {/* On the right in both languages: the input is LTR, so its padding for the sign is on the right too. */}
                  <span className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center font-montserrat text-sm font-bold text-(--s-subtle)">%</span>
                </div>
              </Field>
            )}
            </>
            )}
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-[13px] font-bold text-(--s-text)">{t("whereLabel")}</legend>
            <div role="radiogroup" aria-label={t("whereLabel")} className="grid grid-cols-3 gap-2 max-[520px]:grid-cols-1">
              {(["all", "except", "only"] as const).map((where) => (
                <ChoiceButton key={where} selected={draft.where === where} disabled={readOnly || pending} onClick={() => update({ where })}>
                  {t(`where.${where}`)}
                </ChoiceButton>
              ))}
            </div>
            {draft.where !== "all" && (
              <Field
                htmlFor="deposit-places"
                note={t(draft.where === "only" ? "where.onlyHelp" : "where.exceptHelp")}
                error={
                  submitted && errors.places
                    ? t(errors.places === "empty" ? "where.emptyError" : "where.tooManyError", { max: fmt(MAX_DEPOSIT_PLACES) })
                    : undefined
                }
              >
                <PlacePicker
                  id="deposit-places"
                  lib={placesLib}
                  country={egyptian ? "EG" : null}
                  value={draft.places}
                  labels={placeLabels}
                  invalid={submitted && !!errors.places}
                  onChange={(places) => update({ places })}
                />
              </Field>
            )}
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-[13px] font-bold text-(--s-text)">{t("whenLabel")}</legend>
            <div role="radiogroup" aria-label={t("whenLabel")} className="grid grid-cols-2 gap-2 max-[420px]:grid-cols-1">
              <ChoiceButton selected={!draft.minTotalOn} disabled={readOnly || pending} onClick={() => update({ minTotalOn: false })}>
                {t("when.any")}
              </ChoiceButton>
              <ChoiceButton selected={draft.minTotalOn} disabled={readOnly || pending} onClick={() => update({ minTotalOn: true })}>
                {t("when.from")}
              </ChoiceButton>
            </div>
            {draft.minTotalOn && (
              <Field
                htmlFor="deposit-min-total"
                note={t("when.fromHelp")}
                error={submitted && errors.minTotal ? t("when.fromError") : undefined}
              >
                <CurrencyInput
                  {...money}
                  id="deposit-min-total"
                  placeholder="1000"
                  decimals={false}
                  value={draft.minTotal}
                  onChange={(minTotal) => update({ minTotal })}
                  invalid={submitted && !!errors.minTotal}
                />
              </Field>
            )}
          </fieldset>

          {exampleDeposit != null && (
            <p className="rounded-xl bg-(--s-tint) px-3 py-2 text-[12.5px] leading-relaxed text-(--s-muted)">
              {t("example", {
                total: fmt(DEPOSIT_EXAMPLE_TOTAL),
                deposit: fmt(exampleDeposit),
                rest: fmt(DEPOSIT_EXAMPLE_TOTAL - exampleDeposit),
                currency: unit,
              })}
            </p>
          )}
          <Note tone="info">
            <ul className="flex list-disc flex-col gap-1 ps-4">
              <li>{t(draft.kind === "amount" ? "ruleAmount" : "ruleRounding")}</li>
              <li>{t("ruleWhere")}</li>
              <li>{t("ruleWait")}</li>
            </ul>
          </Note>

          <div className="flex flex-wrap items-center justify-end gap-2">
            {dirty && <small className="me-auto text-xs text-(--s-subtle)">{t("unsaved")}</small>}
            {dirty && (
              <SellerButton variant="outline" size="xs" disabled={pending} onClick={() => { setDraft(draftFrom(saved)); setSubmitted(false); }}>
                {tErr("cancel")}
              </SellerButton>
            )}
            <SellerButton size="xs" disabled={readOnly || pending || !dirty} onClick={submit}>
              {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Check aria-hidden />}
              {t("save")}
            </SellerButton>
          </div>
        </>
      )}
    </div>
  );
}
