"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { LoaderCircle, Plus, Trash2 } from "lucide-react";
import { shippingRuleInputSchema, type ShippingRule } from "@workspace/lib/shipping/rules-dto";
import { CurrencyInput } from "@/components/form/currency-input";
import { toAsciiDigits } from "@/components/form/form-ui";
import { MoneyText } from "@/components/money";
import { CheckRow, Field, FieldRow, IconButton, Modal, NativeSelect, Note, SellerButton, TextInput, Toggle } from "@/components/seller-ui";
import { moneyUnitMarked } from "@/lib/i18n/format";
import { RuleProductPicker } from "./rule-product-picker.client";
import { findRuleProducts } from "./rule-products.server";
import {
  ACTION_TYPES,
  CONDITION_TYPES,
  emptyCondition,
  toRuleInput,
  type ActionDraft,
  type ConditionDraft,
  type ConditionType,
  type RuleDraft,
} from "./rule-form.lib";
import { ruleSentence, type RuleNames, type RuleTranslate } from "./rule-sentence.lib";
import { saveShippingRule } from "./rules.server";
import type { RuleOption, RulesMoney } from "./rules.types";

/** Keeps digits and one dot, as the amount inputs do. */
const decimal = (v: string) => {
  const ascii = toAsciiDigits(v).replace(",", ".").replace(/[^\d.]/g, "");
  const [head, ...rest] = ascii.split(".");
  return rest.length ? `${head}.${rest.join("")}` : head!;
};

/**
 * Add or edit one shipping rule (ROADMAP.md F-150e): "When" (conditions, all
 * must match) and "Then" (one action), with the rule read back as a sentence
 * at the top. The server checks everything again, ids included.
 */
export function RuleSheet({
  storeId,
  money,
  rule,
  initial,
  zones,
  categories,
  brands,
  productNames,
  onClose,
  onSaved,
}: {
  storeId: string;
  money: RulesMoney;
  /** The rule being edited, or null for a new one. */
  rule: ShippingRule | null;
  initial: RuleDraft;
  zones: RuleOption[];
  categories: RuleOption[];
  brands: RuleOption[];
  /** Names of products already in saved rules. */
  productNames: Map<string, string>;
  onClose: () => void;
  /** Called with the names of products picked here, so the list can name them. */
  onSaved: (pickedNames: Map<string, string>) => void;
}) {
  const t = useTranslations("storeShippingRules");
  // The actions answer with the delivery page's error keys (storeShipping.errors).
  const tErrors = useTranslations("storeShipping");
  const locale = useLocale();
  const [draft, setDraft] = useState<RuleDraft>(initial);
  const [picked, setPicked] = useState<Map<string, string>>(() => new Map());
  const [submitted, setSubmitted] = useState(false);
  const [isPending, startTransition] = useTransition();

  const parsed = shippingRuleInputSchema.safeParse(toRuleInput(draft));
  const names: RuleNames = {
    zones: new Map(zones.map((z) => [z.id, z.name])),
    categories: new Map(categories.map((c) => [c.id, c.name])),
    brands: new Map(brands.map((b) => [b.id, b.name])),
    products: new Map([...productNames, ...picked]),
  };
  const tr: RuleTranslate = (key, values) => t(key as never, values as never);
  const sentence = parsed.success ? ruleSentence(parsed.data, tr, names, moneyUnitMarked(locale, money)) : null;

  const used = new Set(draft.conditions.map((c) => c.type));
  const free = CONDITION_TYPES.filter((type) => !used.has(type));
  const hasContains = draft.conditions.some((c) => c.type.startsWith("contains_"));

  const setCondition = (index: number, next: ConditionDraft) =>
    setDraft((d) => ({ ...d, conditions: d.conditions.map((c, i) => (i === index ? next : c)) }));
  const removeCondition = (index: number) => setDraft((d) => ({ ...d, conditions: d.conditions.filter((_, i) => i !== index) }));
  const addCondition = (type: ConditionType) => setDraft((d) => ({ ...d, conditions: [...d.conditions, emptyCondition(type)] }));
  const setAction = (patch: Partial<ActionDraft>) => setDraft((d) => ({ ...d, action: { ...d.action, ...patch } }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!parsed.success) return;
    startTransition(async () => {
      const result = await saveShippingRule(storeId, rule?.id ?? null, parsed.data);
      if (result.success) {
        toast.success(t("saved"));
        onSaved(picked);
      } else {
        toast.error(tErrors(`errors.${result.error}`));
      }
    });
  };

  return (
    <Modal
      open
      onOpenChange={(open) => !open && !isPending && onClose()}
      width={600}
      className="max-h-[calc(100dvh-32px)] overflow-hidden"
      title={rule ? t("sheet.editTitle") : t("sheet.addTitle")}
      description={t("sheet.description")}
      footer={
        <>
          <SellerButton variant="outline" onClick={onClose} disabled={isPending}>
            {t("cancel")}
          </SellerButton>
          <SellerButton type="submit" form="rule-form" variant="solid" disabled={isPending}>
            {isPending && <LoaderCircle className="animate-spin" aria-hidden />}
            {t("sheet.save")}
          </SellerButton>
        </>
      }
    >
      <form id="rule-form" onSubmit={submit} noValidate className="-mx-1 flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-1 pb-1">
        {sentence && (
          <Note tone="info">
            <b className="font-bold" aria-live="polite">
              <MoneyText locale={locale}>{sentence}</MoneyText>
            </b>
          </Note>
        )}

        <fieldset className="flex min-w-0 flex-col gap-3">
          <legend className="mb-1 text-(length:--s-fs-sub) font-bold text-(--s-ink)">{t("sheet.when")}</legend>
          <p className="text-pretty text-xs text-(--s-faint)">{t("sheet.whenHelp")}</p>
          {draft.conditions.map((c, index) => (
            <div key={c.type} className="flex flex-col gap-2.5 rounded-[16px] border border-(--s-line) bg-(--s-surface) p-3.5 max-[600px]:p-3">
              <div className="flex items-center justify-between gap-2">
                <b className="text-(length:--s-fs-md) font-bold text-(--s-text)">{t(`cond.${c.type}`)}</b>
                <IconButton
                  type="button"
                  className="hover:bg-destructive-soft hover:text-destructive"
                  aria-label={`${t("sheet.removeCondition")}: ${t(`cond.${c.type}`)}`}
                  onClick={() => removeCondition(index)}
                >
                  <Trash2 aria-hidden />
                </IconButton>
              </div>
              <ConditionFields
                storeId={storeId}
                money={money}
                condition={c}
                submitted={submitted}
                zones={zones}
                categories={categories}
                brands={brands}
                productNames={names.products}
                onPick={(id, title) => setPicked((m) => new Map(m).set(id, title))}
                onChange={(next) => setCondition(index, next)}
              />
            </div>
          ))}
          {free.length > 0 && (
            <div className="flex items-center gap-2">
              <Plus className="size-4 shrink-0 text-(--s-primary)" aria-hidden />
              <NativeSelect
                aria-label={t("sheet.addCondition")}
                value=""
                onChange={(e) => e.target.value && addCondition(e.target.value as ConditionType)}
              >
                <option value="">{t("sheet.addCondition")}</option>
                {free.map((type) => (
                  <option key={type} value={type}>
                    {t(`cond.${type}`)}
                  </option>
                ))}
              </NativeSelect>
            </div>
          )}
        </fieldset>

        <fieldset className="flex min-w-0 flex-col gap-3">
          <legend className="mb-1 text-(length:--s-fs-sub) font-bold text-(--s-ink)">{t("sheet.then")}</legend>
          <NativeSelect
            aria-label={t("sheet.then")}
            value={draft.action.type}
            onChange={(e) => setAction({ type: e.target.value as ActionDraft["type"] })}
          >
            {ACTION_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`act.${type}`)}
              </option>
            ))}
          </NativeSelect>
          <ActionFields money={money} action={draft.action} submitted={submitted} hasContains={hasContains} onChange={setAction} />
        </fieldset>

        <div className="flex flex-col gap-3">
          {draft.action.type !== "free" && (
            <Toggle
              className="w-full flex-row-reverse justify-between text-(length:--s-fs-md) text-(--s-text)"
              label={t("sheet.stop")}
              checked={draft.stopAfter}
              onCheckedChange={(on) => setDraft((d) => ({ ...d, stopAfter: on }))}
            />
          )}
          <Toggle
            className="w-full flex-row-reverse justify-between text-(length:--s-fs-md) text-(--s-text)"
            label={t("ruleOn")}
            checked={draft.enabled}
            onCheckedChange={(on) => setDraft((d) => ({ ...d, enabled: on }))}
          />
        </div>

        {submitted && !parsed.success && (
          <p role="alert" className="text-xs font-semibold text-destructive">
            {t("sheet.invalid")}
          </p>
        )}
      </form>
    </Modal>
  );
}

function OptionChecks({
  options,
  value,
  empty,
  invalid,
  onChange,
}: {
  options: RuleOption[];
  value: string[];
  empty: string;
  invalid: boolean;
  onChange: (ids: string[]) => void;
}) {
  const t = useTranslations("storeShippingRules.sheet");
  if (options.length === 0) return <p className="text-[13px] text-(--s-muted)">{empty}</p>;
  return (
    <>
      <div className="flex max-h-48 flex-col gap-2 overflow-y-auto rounded-(--s-r-field) border border-(--s-line) p-2.5">
        {options.map((o) => (
          <CheckRow
            key={o.id}
            label={o.name}
            checked={value.includes(o.id)}
            onChange={(e) => onChange(e.target.checked ? [...value, o.id] : value.filter((id) => id !== o.id))}
          />
        ))}
      </div>
      {invalid && <p className="text-xs font-semibold text-destructive">{t("pickOne")}</p>}
    </>
  );
}

function ConditionFields({
  storeId,
  money,
  condition: c,
  submitted,
  zones,
  categories,
  brands,
  productNames,
  onPick,
  onChange,
}: {
  storeId: string;
  money: RulesMoney;
  condition: ConditionDraft;
  submitted: boolean;
  zones: RuleOption[];
  categories: RuleOption[];
  brands: RuleOption[];
  productNames: Map<string, string>;
  onPick: (id: string, title: string) => void;
  onChange: (next: ConditionDraft) => void;
}) {
  const t = useTranslations("storeShippingRules");
  switch (c.type) {
    case "item_count":
    case "total_weight":
    case "subtotal": {
      const empty = submitted && c.min.trim() === "" && c.max.trim() === "";
      const input = (key: "min" | "max") =>
        c.type === "subtotal" ? (
          <CurrencyInput {...money} id={`rule-${c.type}-${key}`} invalid={empty} value={c[key]} onChange={(v) => onChange({ ...c, [key]: v })} />
        ) : (
          <TextInput
            id={`rule-${c.type}-${key}`}
            inputMode={c.type === "item_count" ? "numeric" : "decimal"}
            dir="ltr"
            aria-invalid={empty || undefined}
            className="font-montserrat"
            value={c[key]}
            onChange={(e) =>
              onChange({ ...c, [key]: c.type === "item_count" ? toAsciiDigits(e.target.value).replace(/\D/g, "") : decimal(e.target.value) })
            }
          />
        );
      const unit = c.type === "total_weight" ? ` (${t("sheet.kg")})` : "";
      return (
        <>
          <FieldRow>
            <Field label={`${t("sheet.from")}${unit}`} htmlFor={`rule-${c.type}-min`}>
              {input("min")}
            </Field>
            <Field label={`${t("sheet.to")}${unit}`} htmlFor={`rule-${c.type}-max`}>
              {input("max")}
            </Field>
          </FieldRow>
          <p className={empty ? "text-xs font-semibold text-destructive" : "text-xs text-(--s-faint)"}>{t("sheet.rangeHelp")}</p>
        </>
      );
    }
    case "contains_category":
    case "contains_brand":
    case "contains_product": {
      const invalid = submitted && c.ids.length === 0;
      return (
        <>
          {c.type === "contains_product" ? (
            <>
              <RuleProductPicker
                storeId={storeId}
                find={findRuleProducts}
                selected={c.ids.map((id) => ({ id, title: productNames.get(id) ?? "" }))}
                invalid={invalid}
                onAdd={(p) => {
                  onPick(p.id, p.title);
                  onChange({ ...c, ids: [...c.ids, p.id] });
                }}
                onRemove={(id) => onChange({ ...c, ids: c.ids.filter((x) => x !== id) })}
              />
              {invalid && <p className="text-xs font-semibold text-destructive">{t("sheet.pickOne")}</p>}
            </>
          ) : (
            <OptionChecks
              options={c.type === "contains_category" ? categories : brands}
              value={c.ids}
              empty={c.type === "contains_category" ? t("sheet.noCategories") : t("sheet.noBrands")}
              invalid={invalid}
              onChange={(ids) => onChange({ ...c, ids })}
            />
          )}
          <Field label={t("sheet.mode")} htmlFor={`rule-${c.type}-mode`}>
            <NativeSelect id={`rule-${c.type}-mode`} value={c.mode} onChange={(e) => onChange({ ...c, mode: e.target.value as typeof c.mode })}>
              {(["any", "all", "only"] as const).map((mode) => (
                <option key={mode} value={mode}>
                  {t(`mode.${mode}`)}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </>
      );
    }
    case "zone":
      return (
        <OptionChecks
          options={zones}
          value={c.ids}
          empty={t("sheet.noZones")}
          invalid={submitted && c.ids.length === 0}
          onChange={(ids) => onChange({ ...c, ids })}
        />
      );
    default:
      return null;
  }
}

function ActionFields({
  money,
  action: a,
  submitted,
  hasContains,
  onChange,
}: {
  money: RulesMoney;
  action: ActionDraft;
  submitted: boolean;
  hasContains: boolean;
  onChange: (patch: Partial<ActionDraft>) => void;
}) {
  const t = useTranslations("storeShippingRules.sheet");
  const amountEmpty = submitted && a.amount.trim() === "";
  const percentEmpty = submitted && a.percent.trim() === "";
  const amount = (
    <Field label={t("amount")} htmlFor="rule-amount">
      <CurrencyInput {...money} id="rule-amount" invalid={amountEmpty} value={a.amount} onChange={(v) => onChange({ amount: v })} />
    </Field>
  );
  const percent = (
    <Field label={t("percent")} htmlFor="rule-percent">
      <TextInput
        id="rule-percent"
        inputMode="decimal"
        dir="ltr"
        className="font-montserrat"
        aria-invalid={percentEmpty || undefined}
        value={a.percent}
        onChange={(e) => onChange({ percent: decimal(e.target.value) })}
      />
    </Field>
  );
  const direction = (
    <Field label={t("direction")} htmlFor="rule-direction">
      <NativeSelect id="rule-direction" value={a.direction} onChange={(e) => onChange({ direction: e.target.value as ActionDraft["direction"] })}>
        <option value="increase">{t("increase")}</option>
        <option value="decrease">{t("decrease")}</option>
      </NativeSelect>
    </Field>
  );

  switch (a.type) {
    case "add_fixed":
      return (
        <FieldRow>
          {direction}
          {amount}
        </FieldRow>
      );
    case "add_percent_shipping":
      return (
        <FieldRow>
          {direction}
          {percent}
        </FieldRow>
      );
    case "add_percent_subtotal":
      return percent;
    case "set_price":
      return amount;
    case "per_unit_over":
      return (
        <>
          <FieldRow>
            <Field label={t("unit")} htmlFor="rule-unit">
              <NativeSelect id="rule-unit" value={a.unit} onChange={(e) => onChange({ unit: e.target.value as ActionDraft["unit"] })}>
                <option value="item">{t("unitItem")}</option>
                <option value="kg">{t("unitKg")}</option>
              </NativeSelect>
            </Field>
            <Field label={a.unit === "kg" ? t("overKg") : t("overItems")} htmlFor="rule-over">
              <TextInput
                id="rule-over"
                inputMode="decimal"
                dir="ltr"
                placeholder="0"
                className="font-montserrat"
                value={a.over}
                onChange={(e) => onChange({ over: decimal(e.target.value) })}
              />
            </Field>
          </FieldRow>
          <FieldRow>
            {amount}
            <Field label={t("scope")} htmlFor="rule-scope" note={hasContains ? t("matchingHelp") : undefined}>
              <NativeSelect id="rule-scope" value={a.scope} onChange={(e) => onChange({ scope: e.target.value as ActionDraft["scope"] })}>
                <option value="cart">{t("scopeCart")}</option>
                {/* "Matching" counts only items the rule's category / product / brand condition matches. */}
                {(hasContains || a.scope === "matching") && <option value="matching">{t("scopeMatching")}</option>}
              </NativeSelect>
            </Field>
          </FieldRow>
        </>
      );
    default:
      return <p className="text-xs text-(--s-faint)">{t("freeHelp")}</p>;
  }
}
