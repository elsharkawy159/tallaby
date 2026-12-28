"use client";

import { useEffect, useId, useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { LoaderCircle, Trash2, Truck } from "lucide-react";
import { toast } from "sonner";
import {
  ORDER_EDIT_MAX_LINES,
  ORDER_EDIT_MAX_QUANTITY,
  orderEditTotals,
  type OrderEditEntry,
  type OrderEditRequest,
} from "@workspace/lib/orders/edit";
import type { OrderEditData } from "@workspace/lib/orders/edit/server";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@workspace/ui/components/dialog";
import { CurrencyInput } from "@/components/form/currency-input";
import { useWholeNumberInput } from "@/components/form/whole-number.client";
import { Money } from "@/components/money";
import { Field, FieldRow, IconButton, Note, SellerButton, TextInput } from "@/components/seller-ui";
import { useTransition } from "@/hooks/use-transition";
import { useRouter } from "@/i18n/navigation";
import { formatDateTime, moneyDir } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { ProductSearch } from "../new/manual-order.client";
import { DIALOG_CLOSE_40, PanelSection } from "../orders-ui";
import { loadOrderEditForm, saveOrderEditForm } from "./order-edit.server";

const QUANTITY_RANGE = { min: 1, max: ORDER_EDIT_MAX_QUANTITY, fallback: 1 };
const text = (piastres: number) => String(piastres / 100);
const piastres = (value: string) => Math.round((Number(value) || 0) * 100);

type Line = {
  key: string;
  /** The order line; a product just added has a product instead. */
  id?: string;
  productId?: string;
  variantId?: string;
  name: string;
  variantName: string | null;
  image: string | null;
  quantity: number;
  price: string;
  fixedQuantity: boolean;
  removable: boolean;
};

/** "Edit order" as a dialog, a bottom sheet on a phone (ROADMAP.md F-188b, F-188c). */
export function OrderEditDialog({ orderId, orderNumber, onClose }: { orderId: string; orderNumber: string; onClose: () => void }) {
  const t = useTranslations("orders.edit");
  const tCommon = useTranslations("common");
  const [data, setData] = useState<OrderEditData | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  /** Closing with unsaved changes asks first: a finger pulling the sheet down can be a slip. */
  const [leaving, setLeaving] = useState(false);
  const [, startLoading] = useTransition();

  useEffect(() => {
    let stale = false;
    startLoading(
      async () => {
        const result = await loadOrderEditForm(orderId);
        if (stale) return;
        if (result.success) setData(result.data);
        else {
          toast.error(result.error);
          onClose();
        }
      },
      () => !stale && onClose(),
    );
    return () => {
      stale = true;
    };
    // Read once per opening: a refresh behind the dialog must not restart the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  const requestClose = () => {
    if (saving) return;
    if (dirty) setLeaving(true);
    else onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && requestClose()}>
      <DialogContent
        closeLabel={tCommon("close")}
        style={{ maxWidth: 640, padding: 0 }}
        className={cn("flex max-h-[90dvh] flex-col gap-0 overflow-hidden", DIALOG_CLOSE_40)}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <header className="shrink-0 border-b border-(--s-line-soft) px-6 py-4 pe-14 max-[720px]:px-[18px] max-[720px]:pe-12">
          <DialogTitle className="text-lg font-bold leading-normal text-(--s-ink)">{t("title", { number: orderNumber })}</DialogTitle>
          <DialogDescription className="text-[13px] text-(--s-muted)">{t("subtitle")}</DialogDescription>
        </header>
        {data ? (
          <EditForm
            data={data}
            leaving={leaving}
            onStay={() => setLeaving(false)}
            onDirty={() => setDirty(true)}
            onSaving={setSaving}
            onClose={onClose}
          />
        ) : (
          <div className="grid min-h-60 place-items-center" role="status" aria-label={t("loading")}>
            <LoaderCircle className="size-6 animate-spin text-(--s-subtle)" aria-hidden />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function EditForm({
  data,
  leaving,
  onStay,
  onDirty,
  onSaving,
  onClose,
}: {
  data: OrderEditData;
  leaving: boolean;
  onStay: () => void;
  onDirty: () => void;
  onSaving: (saving: boolean) => void;
  onClose: () => void;
}) {
  const t = useTranslations("orders.edit");
  const router = useRouter();
  const ids = useId();
  const unit = { currency: data.currency };
  const [saving, startSaving] = useTransition();

  const [lines, setLines] = useState<Line[]>(() => data.lines.map((line) => ({ ...line, key: line.id, price: text(line.price) })));
  const [shipping, setShipping] = useState(text(data.shipping));
  const [discount, setDiscount] = useState(text(data.discount));
  /** Null: worked out from the products, delivery and discount. */
  const [typedTotal, setTypedTotal] = useState<string | null>(data.typedTotal === null ? null : text(data.typedTotal));
  const [hasDeposit, setHasDeposit] = useState(Boolean(data.deposit));
  const [depositAmount, setDepositAmount] = useState(data.deposit ? text(data.deposit.amount) : "");
  const [received, setReceived] = useState(data.deposit ? data.deposit.status === "paid" : !data.canWaitForDeposit);

  /** Every change goes through here, so closing knows there is something to lose. */
  const edit =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      onDirty();
      set(value);
    };
  const editLine = (key: string, change: Partial<Line>) => {
    onDirty();
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...change } : line)));
  };

  const totals = orderEditTotals({
    lines: lines.map((line) => ({ quantity: line.quantity, price: piastres(line.price) })),
    shipping: piastres(shipping),
    tax: data.tax,
    discount: piastres(discount),
    typedTotal: typedTotal === null ? null : piastres(typedTotal),
    fee: data.fee,
  });
  const deposit = hasDeposit ? piastres(depositAmount) : 0;
  const depositLocked = !data.canEditDeposit || data.depositPaidByCard;
  const depositError = hasDeposit && deposit > totals.total ? t("depositTooHigh") : null;
  const canSave = lines.length > 0 && lines.every((line) => line.price !== "") && typedTotal !== "" && !depositError && (!hasDeposit || deposit > 0);

  const save = () => {
    onSaving(true);
    startSaving(
      async () => {
        const input: OrderEditRequest = {
          orderId: data.orderId,
          version: data.version,
          lines: lines.map(({ id, productId, variantId, quantity, price }) =>
            id ? { id, quantity, price: Number(price) || 0 } : { productId: productId!, variantId, quantity, price: Number(price) || 0 },
          ),
          shipping: Number(shipping) || 0,
          discount: Number(discount) || 0,
          total: typedTotal === null ? null : Number(typedTotal) || 0,
          deposit: hasDeposit ? { amount: Number(depositAmount) || 0, received } : null,
        };
        const result = await saveOrderEditForm(input);
        onSaving(false);
        if (!result.success) {
          toast.error(result.error);
          return;
        }
        toast.success(t("saved"));
        router.refresh();
        onClose();
      },
      () => onSaving(false),
    );
  };

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-5 max-[720px]:px-[18px] max-[720px]:py-4">
        {data.moneyIn && <Note tone="amber">{t("moneyInNote")}</Note>}
        {data.withCarrier && (
          <Note tone="amber" icon={Truck}>
            {t("carrierNote")}
          </Note>
        )}

        <PanelSection title={t("products")}>
          {data.addProducts && data.storeId && lines.length < ORDER_EDIT_MAX_LINES && (
            <ProductSearch
              storeId={data.storeId}
              onPick={(product, variant) => {
                onDirty();
                setLines((current) => {
                  const added = current.find((line) => line.productId === product.id && line.variantId === variant?.id);
                  if (added) return current.map((line) => (line === added ? { ...line, quantity: Math.min(QUANTITY_RANGE.max, line.quantity + 1) } : line));
                  return [
                    ...current,
                    {
                      key: `${product.id}:${variant?.id ?? ""}`,
                      productId: product.id,
                      variantId: variant?.id,
                      name: product.title,
                      variantName: variant?.title ?? null,
                      image: product.image,
                      quantity: 1,
                      price: String(variant?.price ?? product.price),
                      fixedQuantity: false,
                      removable: true,
                    },
                  ];
                });
              }}
            />
          )}
          <ul className="divide-y divide-(--s-line-soft) rounded-2xl border border-(--s-line)">
            {lines.map((line) => (
              <li key={line.key} className="flex flex-col gap-2.5 p-3">
                <div className="flex items-center gap-3">
                  {line.image ? (
                    <Image src={line.image} alt="" width={44} height={44} className="size-11 shrink-0 rounded-xl object-cover" />
                  ) : (
                    <div className="size-11 shrink-0 rounded-xl bg-(--s-fill)" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 break-words text-(length:--s-fs-md) font-semibold text-(--s-text)">{line.name}</p>
                    {line.variantName && <p className="break-words text-xs text-(--s-subtle)">{line.variantName}</p>}
                    {!line.removable && <p className="text-xs text-(--s-subtle)">{t(line.fixedQuantity ? "fixedLine" : "keptLine")}</p>}
                  </div>
                  {line.removable && (
                    <IconButton
                      aria-label={t("remove", { product: line.name })}
                      disabled={lines.length === 1}
                      onClick={() => {
                        onDirty();
                        setLines((current) => current.filter((item) => item.key !== line.key));
                      }}
                    >
                      <Trash2 aria-hidden />
                    </IconButton>
                  )}
                </div>
                <div className="flex items-end gap-2.5">
                  <Field label={t("quantity")} htmlFor={`${ids}-q-${line.key}`} className="w-20 shrink-0">
                    <QuantityInput
                      id={`${ids}-q-${line.key}`}
                      value={line.quantity}
                      disabled={line.fixedQuantity}
                      onCommit={(quantity) => editLine(line.key, { quantity })}
                    />
                  </Field>
                  <Field label={t("price")} htmlFor={`${ids}-p-${line.key}`} className="min-w-0 flex-1">
                    <CurrencyInput id={`${ids}-p-${line.key}`} value={line.price} onChange={(price) => editLine(line.key, { price })} {...unit} />
                  </Field>
                </div>
              </li>
            ))}
          </ul>
        </PanelSection>

        <PanelSection title={t("amount")}>
          <FieldRow>
            <Field label={t("shipping")} htmlFor={`${ids}-shipping`}>
              <CurrencyInput id={`${ids}-shipping`} value={shipping} onChange={edit(setShipping)} {...unit} />
            </Field>
            <Field label={t("discount")} htmlFor={`${ids}-discount`}>
              <CurrencyInput id={`${ids}-discount`} value={discount} onChange={edit(setDiscount)} {...unit} />
            </Field>
          </FieldRow>
          <CheckRow
            id={`${ids}-manual`}
            checked={typedTotal !== null}
            onChange={edit((checked: boolean) => setTypedTotal(checked ? text(totals.total - totals.paymentFee) : null))}
            label={t("typeTotal")}
          />
          {typedTotal !== null && (
            <Field label={t("total")} htmlFor={`${ids}-total`} note={t("typeTotalHint")}>
              <CurrencyInput id={`${ids}-total`} value={typedTotal} onChange={edit(setTypedTotal)} {...unit} />
            </Field>
          )}
        </PanelSection>

        {(data.isCod || data.deposit) && (
          <PanelSection title={t("deposit")}>
            {depositLocked && <Note>{t(data.depositPaidByCard ? "depositByCard" : "depositNotAllowed")}</Note>}
            <CheckRow id={`${ids}-deposit`} checked={hasDeposit} disabled={depositLocked} onChange={edit(setHasDeposit)} label={t("hasDeposit")} />
            {hasDeposit && (
              <>
                <Field label={t("depositAmount")} htmlFor={`${ids}-deposit-amount`} error={depositError ?? undefined}>
                  <CurrencyInput
                    id={`${ids}-deposit-amount`}
                    value={depositAmount}
                    disabled={depositLocked}
                    invalid={Boolean(depositError)}
                    onChange={edit(setDepositAmount)}
                    {...unit}
                  />
                </Field>
                <CheckRow
                  id={`${ids}-received`}
                  checked={received}
                  // Once the order has left, only a deposit already in hand makes sense.
                  disabled={depositLocked || (received && !data.canWaitForDeposit)}
                  onChange={edit(setReceived)}
                  label={t("depositReceived")}
                />
                {!received && <p className="text-xs leading-relaxed text-(--s-subtle)">{t("depositWaitHint")}</p>}
              </>
            )}
          </PanelSection>
        )}

        {data.edits.length > 0 && <EditHistory edits={data.edits} currency={data.currency} />}
      </div>

      <footer className="flex shrink-0 flex-col gap-3 border-t border-(--s-line-soft) bg-(--s-surface) px-6 py-3 pb-[calc(12px+env(safe-area-inset-bottom))] max-[720px]:px-[18px]">
        {leaving ? (
          <div role="alertdialog" aria-label={t("leaveTitle")} className="flex flex-wrap items-center gap-2">
            <p className="min-w-0 flex-1 basis-48 text-[13px] font-semibold text-(--s-text)">{t("leaveTitle")}</p>
            <SellerButton size="sm" variant="outline" onClick={onClose}>
              {t("leave")}
            </SellerButton>
            <SellerButton size="sm" onClick={onStay}>
              {t("stay")}
            </SellerButton>
          </div>
        ) : (
          <>
            <dl className="flex flex-col gap-1 text-[13px]" aria-live="polite">
              <AmountRow label={t("products")} value={totals.subtotal} currency={data.currency} />
              <AmountRow label={t("shipping")} value={totals.shipping} currency={data.currency} />
              {totals.tax > 0 && <AmountRow label={t("tax")} value={totals.tax} currency={data.currency} />}
              {totals.discount > 0 && <AmountRow label={t("discount")} value={-totals.discount} currency={data.currency} />}
              {totals.extra > 0 && <AmountRow label={t("extra")} value={totals.extra} currency={data.currency} />}
              {totals.paymentFee > 0 && <AmountRow label={t("paymentFee")} value={totals.paymentFee} currency={data.currency} />}
              <AmountRow strong label={t("total")} value={totals.total} currency={data.currency} />
              {hasDeposit && deposit > 0 && !depositError && (
                <AmountRow label={t("onDelivery")} value={totals.total - deposit} currency={data.currency} />
              )}
            </dl>
            <SellerButton disabled={saving || !canSave} onClick={save}>
              {saving && <LoaderCircle className="animate-spin" aria-hidden />}
              {t("save")}
            </SellerButton>
          </>
        )}
      </footer>
    </>
  );
}

function QuantityInput({ value, onCommit, ...props }: { id: string; value: number; disabled?: boolean; onCommit: (quantity: number) => void }) {
  const input = useWholeNumberInput(value, onCommit, QUANTITY_RANGE);
  return <TextInput dir="ltr" className="px-1 text-center font-montserrat" {...props} {...input} />;
}

function CheckRow({
  id,
  label,
  checked,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label htmlFor={id} className={cn("flex min-h-10 cursor-pointer items-center gap-2.5 text-[13px] font-semibold text-(--s-text)", disabled && "cursor-default opacity-60")}>
      <Checkbox id={id} checked={checked} disabled={disabled} onCheckedChange={(value) => onChange(value === true)} />
      {label}
    </label>
  );
}

function AmountRow({ label, value, currency, strong = false }: { label: string; value: number; currency: string; strong?: boolean }) {
  const locale = useLocale();
  const unit = { currency };
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4">
      <dt className={strong ? "font-bold text-(--s-ink)" : "text-(--s-subtle)"}>{label}</dt>
      <dd
        className={cn("font-montserrat tabular-nums", strong ? "text-lg font-bold text-(--s-ink)" : "font-semibold text-(--s-text)")}
        dir={moneyDir(locale, unit)}
      >
        <Money value={value / 100} locale={locale} unit={unit} />
      </dd>
    </div>
  );
}

/** Each edit with the order as it was before it, so the old numbers are never lost. */
function EditHistory({ edits, currency }: { edits: OrderEditEntry[]; currency: string }) {
  const t = useTranslations("orders.edit");
  const locale = useLocale();
  const unit = { currency };
  const amount = (value: string) => (
    <bdi dir={moneyDir(locale, unit)} className="font-montserrat font-semibold tabular-nums">
      <Money value={value} locale={locale} unit={unit} />
    </bdi>
  );
  return (
    <PanelSection title={t("history")}>
      <ul className="divide-y divide-(--s-line-soft) rounded-2xl border border-(--s-line)">
        {edits.map((edit) => (
          <li key={edit.at} className="p-3 text-[13px] text-(--s-text)">
            <p className="flex flex-wrap justify-between gap-x-3 gap-y-1">
              <span className="text-(--s-subtle)">
                {formatDateTime(edit.at, locale)}
                {edit.source !== "seller" && ` · ${t("byTallaby")}`}
              </span>
              <span>{t.rich("change", { before: () => amount(edit.previousTotal), after: () => amount(edit.newTotal) })}</span>
            </p>
            {edit.before && (
              <details className="mt-1.5 text-xs">
                <summary className="cursor-pointer py-2 font-semibold text-(--s-link)">{t("before")}</summary>
                <ul className="mt-1 grid gap-1">
                  {edit.before.lines.map((line, index) => (
                    <li key={index} className="flex justify-between gap-3">
                      <span className="min-w-0 break-words" dir="auto">
                        {line.quantity} × {line.name}
                      </span>
                      {amount(line.price)}
                    </li>
                  ))}
                  <li className="flex justify-between gap-3">
                    <span>{t("shipping")}</span>
                    {amount(edit.before.shipping)}
                  </li>
                  <li className="flex justify-between gap-3">
                    <span>{t("discount")}</span>
                    {amount(edit.before.discount)}
                  </li>
                  {edit.before.deposit && (
                    <li className="flex justify-between gap-3">
                      <span>{t("deposit")}</span>
                      {amount(edit.before.deposit)}
                    </li>
                  )}
                </ul>
              </details>
            )}
          </li>
        ))}
      </ul>
    </PanelSection>
  );
}
