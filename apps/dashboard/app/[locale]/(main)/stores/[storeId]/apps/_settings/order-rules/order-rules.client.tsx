"use client";

import { useState } from "react";
import { ListChecks, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { EmptyState, Field, FieldRow, IconButton, NativeSelect, SaveBar, SectionCard, SellerButton, Tag, TextInput } from "@/components/seller-ui";
import { useTransition } from "@/hooks/use-transition";
import {
  ORDER_RULES_MAX,
  ORDER_RULE_LABEL_MAX,
  ORDER_RULE_PAYMENTS,
  ORDER_RULE_PRODUCT_MAX,
  ORDER_RULE_TONES,
  normalizeOrderRules,
  type OrderRule,
  type OrderRulePayment,
  type OrderRuleTone,
} from "@/lib/order-rules/order-rules.lib";
import { saveOrderRules } from "./order-rules.server";

/** A rule as the form holds it: numbers are text while they are typed. */
type Draft = { key: number; label: string; tone: OrderRuleTone; minTotal: string; minItems: string; payment: OrderRulePayment | ""; product: string };

const toDrafts = (rules: readonly OrderRule[]): Draft[] =>
  rules.map((rule, key) => ({
    key,
    label: rule.label,
    tone: rule.tone,
    minTotal: rule.minTotal === null ? "" : String(rule.minTotal),
    minItems: rule.minItems === null ? "" : String(rule.minItems),
    payment: rule.payment ?? "",
    product: rule.product ?? "",
  }));
const toRules = (drafts: readonly Draft[]) =>
  drafts.map(({ label, tone, minTotal, minItems, payment, product }) => ({
    label,
    tone,
    minTotal: minTotal ? Number(minTotal) : null,
    minItems: minItems ? Number(minItems) : null,
    payment: payment || null,
    product,
  }));

/** Apps › Order rules (ROADMAP.md F-212): which orders get which label. */
export function OrderRulesApp({ storeId, currency, initial, readOnly }: { storeId: string; currency: string; initial: OrderRule[]; readOnly: boolean }) {
  const t = useTranslations("orderRules");
  const [saved, setSaved] = useState(() => toDrafts(initial));
  const [drafts, setDrafts] = useState(saved);
  const [isSaving, startSaving] = useTransition();
  const disabled = readOnly || isSaving;
  const dirty = JSON.stringify(toRules(drafts)) !== JSON.stringify(toRules(saved));

  const change = (key: number, over: Partial<Draft>) => setDrafts((list) => list.map((draft) => (draft.key === key ? { ...draft, ...over } : draft)));
  const add = () =>
    setDrafts((list) => [
      ...list,
      { key: Math.max(-1, ...list.map(({ key }) => key)) + 1, label: "", tone: "info", minTotal: "", minItems: "", payment: "", product: "" },
    ]);

  const save = () => {
    const checked = normalizeOrderRules(toRules(drafts));
    if (!checked.success) {
      toast.error(t(`errors.${checked.error}`));
      return;
    }
    startSaving(async () => {
      const result = await saveOrderRules(storeId, checked.rules).catch(() => ({ success: false as const, error: "generic" as const }));
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      const next = toDrafts(result.rules);
      setSaved(next);
      setDrafts(next);
      toast.success(t("saved"));
    });
  };

  return (
    <SectionCard icon={ListChecks} title={t("title")} description={t("description")}>
      {!drafts.length && <EmptyState icon={ListChecks} title={t("empty")} description={t("emptyHint")} />}
      {drafts.map((draft, index) => {
        const id = (name: string) => `order-rule-${draft.key}-${name}`;
        return (
          <fieldset key={draft.key} disabled={disabled} className="flex min-w-0 flex-col gap-3 rounded-(--s-r-row) border border-(--s-line) p-4">
            <legend className="sr-only">{t("rule", { number: index + 1 })}</legend>
            <div className="flex items-center justify-between gap-3">
              <Tag tone={draft.tone}>{draft.label.trim() || t("labelPlaceholder")}</Tag>
              <IconButton type="button" aria-label={t("remove", { number: index + 1 })} onClick={() => setDrafts((list) => list.filter(({ key }) => key !== draft.key))}>
                <Trash2 aria-hidden className="size-4" />
              </IconButton>
            </div>
            <FieldRow>
              <Field label={t("label")} htmlFor={id("label")} hint={`${draft.label.length}/${ORDER_RULE_LABEL_MAX}`}>
                <TextInput id={id("label")} maxLength={ORDER_RULE_LABEL_MAX} placeholder={t("labelPlaceholder")} value={draft.label} onChange={(event) => change(draft.key, { label: event.target.value })} />
              </Field>
              <Field label={t("colour")} htmlFor={id("tone")}>
                <NativeSelect id={id("tone")} value={draft.tone} onChange={(event) => change(draft.key, { tone: event.target.value as OrderRuleTone })}>
                  {ORDER_RULE_TONES.map((tone) => (
                    <option key={tone} value={tone}>{t(`tones.${tone}`)}</option>
                  ))}
                </NativeSelect>
              </Field>
            </FieldRow>
            <p className="text-xs text-(--s-subtle)">{t("when")}</p>
            <FieldRow>
              <Field label={t("minTotal", { currency })} htmlFor={id("total")}>
                <TextInput id={id("total")} type="number" inputMode="decimal" min={0.01} step="any" value={draft.minTotal} placeholder={t("any")} onChange={(event) => change(draft.key, { minTotal: event.target.value })} />
              </Field>
              <Field label={t("minItems")} htmlFor={id("items")}>
                <TextInput id={id("items")} type="number" inputMode="numeric" min={1} step={1} value={draft.minItems} placeholder={t("any")} onChange={(event) => change(draft.key, { minItems: event.target.value })} />
              </Field>
            </FieldRow>
            <FieldRow>
              <Field label={t("payment")} htmlFor={id("payment")}>
                <NativeSelect id={id("payment")} value={draft.payment} onChange={(event) => change(draft.key, { payment: event.target.value as Draft["payment"] })}>
                  <option value="">{t("any")}</option>
                  {ORDER_RULE_PAYMENTS.map((payment) => (
                    <option key={payment} value={payment}>{t(`payments.${payment}`)}</option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label={t("product")} htmlFor={id("product")}>
                <TextInput id={id("product")} maxLength={ORDER_RULE_PRODUCT_MAX} value={draft.product} placeholder={t("any")} onChange={(event) => change(draft.key, { product: event.target.value })} />
              </Field>
            </FieldRow>
          </fieldset>
        );
      })}
      {!readOnly && (
        <SellerButton type="button" variant="outline" className="self-start" disabled={isSaving || drafts.length >= ORDER_RULES_MAX} onClick={add}>
          <Plus aria-hidden className="size-4" />
          {t("add")}
        </SellerButton>
      )}
      {drafts.length >= ORDER_RULES_MAX && <p className="text-xs text-(--s-subtle)">{t("max", { count: ORDER_RULES_MAX })}</p>}
      {!readOnly && <SaveBar dirty={dirty} saving={isSaving} onSave={save} onDiscard={() => setDrafts(saved)} />}
    </SectionCard>
  );
}
