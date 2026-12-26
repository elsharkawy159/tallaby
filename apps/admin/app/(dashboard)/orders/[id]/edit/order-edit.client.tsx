"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RotateCcw, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { Switch } from "@workspace/ui/components/switch";
import { Textarea } from "@workspace/ui/components/textarea";
import { cn } from "@workspace/ui/lib/utils";
import { updateOrderPricing } from "@/actions/orders";
import { Panel, PanelBody, PanelHeader, money } from "@/components/admin-ui";
import { orderHref } from "../../../_components/entity/entity-href.lib";
import { ProductImage } from "../../../products/_components/product-image";
import {
  initialForm,
  pricingInput,
  pricingPreview,
  toAmount,
  toInput,
  type EditableOrder,
  type PricingForm,
} from "./order-edit.lib";

/** Rewrites an order's prices. The bar at the bottom shows the old and the new total before saving. */
export function OrderEditForm({ order }: { order: EditableOrder }) {
  const router = useRouter();
  const [form, setForm] = useState<PricingForm>(() => initialForm(order));
  const [isSaving, startSaving] = useTransition();
  const { subtotal, couponDiscount, computedTotal, total, change } = pricingPreview(order, form);

  const egp = (amount: number | string) => money(amount, order.currency ?? undefined);
  const set = (patch: Partial<PricingForm>) => setForm((current) => ({ ...current, ...patch }));
  const setPrice = (id: string, price: string) =>
    setForm((current) => ({ ...current, prices: { ...current.prices, [id]: price } }));

  const save = () => {
    if (total < 0) {
      toast.error("Order total cannot be negative");
      return;
    }
    startSaving(async () => {
      try {
        const result = await updateOrderPricing(order.id, pricingInput(order, form));
        if (!result.success) {
          toast.error(result.error || "Failed to update order");
          return;
        }
        toast.success("Order pricing updated");
        router.push(orderHref(order.id));
        router.refresh();
      } catch {
        toast.error("Failed to update order");
      }
    });
  };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {order.hasPayments && (
        <div className="flex items-start gap-3 rounded-[14px] bg-accent-soft p-4 text-sm text-accent-ink">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">This order already has a payment recorded against it.</p>
            <p>
              Changing the price here doesn&apos;t move money. Payments, wallet entries and affiliate commissions keep their
              original amounts, so settle any difference yourself.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Panel>
            <PanelHeader
              title="Item prices"
              description="The price of one piece. Quantities can't be changed here, because the stock was taken when the order was placed."
            />
            <PanelBody className="pt-1 pb-3">
              <ul className="divide-y">
                {order.items.map((item) => {
                  const price = toAmount(form.prices[item.id]);
                  return (
                    <li key={item.id} className="flex flex-wrap items-start gap-x-4 gap-y-3 py-4">
                      <div className="flex min-w-0 flex-1 basis-60 gap-3">
                        <ProductImage image={item.image} alt="" sizes="56px" className="size-14" />
                        <div className="min-w-0">
                          <p dir="auto" className="text-left font-medium [overflow-wrap:anywhere]">
                            {item.productName}
                          </p>
                          {item.variantName && (
                            <p dir="auto" className="text-left text-sm [overflow-wrap:anywhere] text-muted-foreground">
                              {item.variantName}
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground">
                            SKU: {item.sku} · Quantity: {item.quantity}
                          </p>
                        </div>
                      </div>
                      <div className="flex w-full items-start justify-between gap-4 sm:w-auto">
                        <div className="flex flex-col items-start gap-1">
                          <Label htmlFor={`price-${item.id}`} className="text-xs text-muted-foreground">
                            Unit price
                          </Label>
                          <MoneyInput
                            id={`price-${item.id}`}
                            className="w-32"
                            value={form.prices[item.id] ?? ""}
                            onChange={(value) => setPrice(item.id, value)}
                          />
                          {price !== Number(item.price) && (
                            <button
                              type="button"
                              className="text-xs font-medium text-primary-ink hover:underline"
                              title="Put the old price back"
                              onClick={() => setPrice(item.id, toInput(item.price))}
                            >
                              Was {egp(item.price)}
                            </button>
                          )}
                        </div>
                        <div className="flex w-28 flex-col gap-1 text-right">
                          <span className="text-xs text-muted-foreground">Line total</span>
                          <span className="leading-9 font-semibold tabular-nums">{egp(price * item.quantity)}</span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </PanelBody>
          </Panel>

          <Panel>
            <PanelHeader title="Internal notes" description="A good place to say why the price was changed." />
            <PanelBody>
              <Textarea
                rows={3}
                dir="auto"
                aria-label="Internal notes"
                value={form.notes}
                onChange={(event) => set({ notes: event.target.value })}
                placeholder="Optional notes on this order"
              />
            </PanelBody>
          </Panel>
        </div>

        <Panel>
          <PanelHeader title="Totals" description={`Amounts are in ${order.currency ?? "EGP"}.`} />
          <PanelBody className="gap-4 text-sm">
            <Row label="Subtotal" value={egp(subtotal)} />
            <AmountField id="shipping" label="Shipping" value={form.shippingCost} onChange={(shippingCost) => set({ shippingCost })} />
            <AmountField id="tax" label="Tax" value={form.tax} onChange={(tax) => set({ tax })} />
            <AmountField
              id="discount"
              label="Discount"
              value={form.discountAmount}
              onChange={(discountAmount) => set({ discountAmount })}
              hint={couponDiscount > 0 && `${egp(couponDiscount)} of this comes from a coupon and is kept even if you enter less.`}
            />
            {Number(order.paymentFeeAmount) > 0 && (
              <Row label="Online payment fee, paid by the customer" value={egp(order.paymentFeeAmount!)} />
            )}
            <div className="flex items-center justify-between gap-3 border-t pt-4">
              <div>
                <Label htmlFor="manual-total" className="font-medium">
                  Set final total manually
                </Label>
                <p className="mt-0.5 text-xs text-muted-foreground">Otherwise it is worked out from the lines above.</p>
              </div>
              <Switch
                id="manual-total"
                checked={form.isManualTotal}
                onCheckedChange={(checked) => set({ isManualTotal: checked, ...(checked ? { manualTotal: toInput(computedTotal) } : {}) })}
              />
            </div>
            {form.isManualTotal && (
              <AmountField
                id="total"
                label="Final total"
                value={form.manualTotal}
                onChange={(manualTotal) => set({ manualTotal })}
                hint={`The lines add up to ${egp(computedTotal)}.`}
              />
            )}
          </PanelBody>
        </Panel>
      </div>

      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-[14px] border bg-card px-4 py-3 shadow-md sm:px-5">
        <dl className="flex flex-wrap items-baseline gap-x-6 gap-y-1 tabular-nums">
          <Figure label="Old total" value={egp(order.totalAmount)} />
          <Figure label="New total" value={egp(total)} strong />
          {Math.abs(change) >= 0.01 && (
            <Figure
              label="Change"
              value={`${change > 0 ? "+" : ""}${egp(change)}`}
              className={change > 0 ? "text-accent-ink" : "text-success"}
            />
          )}
        </dl>
        <div className="flex gap-2 max-sm:w-full">
          <Button variant="outline" onClick={() => setForm(initialForm(order))} disabled={isSaving}>
            <RotateCcw aria-hidden />
            Reset
          </Button>
          <Button onClick={save} disabled={isSaving} className="max-sm:flex-1">
            {isSaving && <Loader2 className="animate-spin" aria-hidden />}
            Save changes
          </Button>
        </div>
      </div>
    </div>
  );
}

function MoneyInput({
  id,
  value,
  onChange,
  className,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <Input
      id={id}
      type="number"
      min={0}
      step="0.01"
      className={cn("tabular-nums", className)}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

function AmountField({
  id,
  label,
  value,
  onChange,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string | false;
}) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className="text-muted-foreground">
        {label}
      </Label>
      <MoneyInput id={id} value={value} onChange={onChange} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="shrink-0 font-medium tabular-nums">{value}</span>
    </div>
  );
}

function Figure({ label, value, strong, className }: { label: string; value: string; strong?: boolean; className?: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("font-semibold", strong ? "text-lg leading-tight font-bold" : "text-sm", className)}>{value}</dd>
    </div>
  );
}
