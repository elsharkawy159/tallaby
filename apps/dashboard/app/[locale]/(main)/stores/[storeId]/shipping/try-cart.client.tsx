"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { evaluateShippingRules, type RuleCartLine } from "@workspace/lib/shipping/rules";
import type { ShippingRule, ShippingRulesSettings } from "@workspace/lib/shipping/rules-dto";
import { CurrencyInput } from "@/components/form/currency-input";
import { toAsciiDigits } from "@/components/form/form-ui";
import { MoneyText } from "@/components/money";
import { Field, FieldRow, NativeSelect, Note, Segmented, TextInput, Toggle } from "@/components/seller-ui";
import { moneyUnitMarked } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { RuleProductPicker } from "./rule-product-picker.client";
import { findRuleProducts, type RuleProductOption } from "./rule-products.server";
import { formatRuleNumber } from "./rule-sentence.lib";
import type { RuleZoneOption, RulesMoney } from "./rules.types";

type Picked = { option: RuleProductOption; quantity: string };

const toPiastres = (n: number) => Math.round(n * 100);
const parse = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));

/**
 * "Try a cart" (ROADMAP.md F-150e, spec §5.6): the delivery price a customer
 * pays for a cart the seller describes, with the saved rules. Display only:
 * it runs the same `evaluateShippingRules` as checkout, and checkout always
 * prices the order again on the server.
 */
export function TryCart({
  storeId,
  money,
  rules,
  settings,
  zones,
  storeFreeOver,
  sentenceOf,
}: {
  storeId: string;
  money: RulesMoney;
  rules: ShippingRule[];
  settings: ShippingRulesSettings;
  zones: RuleZoneOption[];
  /** The store-wide free delivery amount (null: none, 0: every order). */
  storeFreeOver: number | null;
  sentenceOf: (rule: ShippingRule) => string;
}) {
  const t = useTranslations("storeShippingRules.tester");
  const tRules = useTranslations("storeShippingRules");
  const locale = useLocale();
  const enabled = zones.filter((z) => z.enabled);
  const [zoneId, setZoneId] = useState(enabled[0]?.id ?? "");
  const [mode, setMode] = useState<"numbers" | "products">("numbers");
  const [items, setItems] = useState("1");
  const [weight, setWeight] = useState("");
  const [amount, setAmount] = useState("");
  const [cod, setCod] = useState(false);
  const [picked, setPicked] = useState<Picked[]>([]);

  if (enabled.length === 0) return <Note>{t("noZones")}</Note>;
  const zone = enabled.find((z) => z.id === zoneId) ?? enabled[0]!;
  const unit = moneyUnitMarked(locale, money);
  const fmt = (piastres: number) => tRules("sentence.money", { amount: formatRuleNumber(piastres / 100), unit });

  let lines: RuleCartLine[];
  let subtotal: number;
  if (mode === "numbers") {
    const count = Math.max(0, Math.floor(parse(items) ?? 0));
    const kg = parse(weight);
    subtotal = Math.max(0, parse(amount) ?? 0);
    lines =
      count > 0
        ? [
            {
              productId: "",
              quantity: count,
              unitPrice: subtotal / count,
              categoryChain: [],
              brandId: null,
              // Empty weight: each item counts as the store's default weight, as at checkout.
              weightGrams: kg !== null && kg > 0 ? (kg * 1000) / count : null,
              digital: false,
            },
          ]
        : [];
  } else {
    lines = picked.map((p) => ({ ...p.option.line, quantity: Math.max(0, Math.floor(parse(p.quantity) ?? 0)) }));
    subtotal = picked.reduce((sum, p, i) => sum + p.option.price * lines[i]!.quantity, 0);
  }

  const base = toPiastres(zone.price);
  const freeOver = zone.freeOver ?? storeFreeOver;
  const freeByAmount = freeOver !== null && toPiastres(subtotal) >= toPiastres(freeOver);
  const result = freeByAmount
    ? null
    : evaluateShippingRules(
        base,
        rules,
        { lines, subtotal, zoneId: zone.id, paymentMethod: cod ? "cod" : "other", defaultWeightGrams: settings.defaultWeightGrams },
        settings,
      );
  const total = result ? result.amountPiastres : 0;
  const ruleById = new Map(rules.map((r) => [r.id, r]));

  return (
    <div className="flex flex-col gap-4">
      <FieldRow>
        <Field label={t("zone")} htmlFor="try-zone">
          <NativeSelect id="try-zone" value={zone.id} onChange={(e) => setZoneId(e.target.value)}>
            {enabled.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <div className="flex items-end pb-2.5">
          <Toggle label={t("cod")} checked={cod} onCheckedChange={setCod} />
        </div>
      </FieldRow>

      <Segmented
        value={mode}
        onChange={setMode}
        label={t("title")}
        className="max-[600px]:flex"
        options={[
          { value: "numbers", label: t("modeNumbers") },
          { value: "products", label: t("modeProducts") },
        ]}
      />

      {mode === "numbers" ? (
        <div className="grid grid-cols-3 gap-3 max-[600px]:grid-cols-1">
          <Field label={t("items")} htmlFor="try-items">
            <TextInput
              id="try-items"
              inputMode="numeric"
              dir="ltr"
              className="font-montserrat"
              value={items}
              onChange={(e) => setItems(toAsciiDigits(e.target.value).replace(/\D/g, ""))}
            />
          </Field>
          <Field label={t("weight")} htmlFor="try-weight">
            <TextInput
              id="try-weight"
              inputMode="decimal"
              dir="ltr"
              className="font-montserrat"
              placeholder={formatRuleNumber((settings.defaultWeightGrams * (Number(items) || 1)) / 1000)}
              value={weight}
              onChange={(e) => setWeight(toAsciiDigits(e.target.value).replace(/[^\d.]/g, ""))}
            />
          </Field>
          <Field label={t("amount")} htmlFor="try-amount">
            <CurrencyInput {...money} id="try-amount" value={amount} onChange={setAmount} />
          </Field>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {picked.length === 0 && <p className="text-xs text-(--s-faint)">{t("pickHint")}</p>}
          {picked.length > 0 && (
            <ul className="flex flex-col gap-2">
              {picked.map((p, i) => (
                <li key={p.option.id} className="flex items-center gap-3 text-[13px] text-(--s-text)">
                  <span className="min-w-0 flex-1 truncate">{p.option.title}</span>
                  <TextInput
                    inputMode="numeric"
                    dir="ltr"
                    aria-label={t("qty", { name: p.option.title })}
                    className="w-20 text-center font-montserrat"
                    value={p.quantity}
                    onChange={(e) => {
                      const quantity = toAsciiDigits(e.target.value).replace(/\D/g, "");
                      setPicked((list) => list.map((x, j) => (j === i ? { ...x, quantity } : x)));
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
          <RuleProductPicker
            storeId={storeId}
            find={findRuleProducts}
            selected={picked.map((p) => ({ id: p.option.id, title: p.option.title }))}
            onAdd={(option) => setPicked((list) => [...list, { option, quantity: "1" }])}
            onRemove={(id) => setPicked((list) => list.filter((p) => p.option.id !== id))}
          />
        </div>
      )}

      <dl className="flex flex-col gap-2 rounded-[16px] border border-(--s-line) bg-(--s-surface) p-4 text-[13px] max-[600px]:p-3">
        <Line label={t("base")} value={fmt(base)} locale={locale} />
        {freeByAmount ? (
          <Line label={t("freeOver", { amount: fmt(toPiastres(freeOver!)) })} value={`−${fmt(base)}`} locale={locale} />
        ) : (
          <>
            {result!.applied.length === 0 && <p className="text-xs text-(--s-faint)">{t("noRule")}</p>}
            {result!.applied.map((a) => {
              const rule = ruleById.get(a.ruleId);
              return (
                <Line
                  key={a.ruleId}
                  label={rule ? sentenceOf(rule) : ""}
                  value={`${a.deltaPiastres >= 0 ? "+" : "−"}${fmt(Math.abs(a.deltaPiastres))}`}
                  locale={locale}
                />
              );
            })}
            {result!.clamped && (
              <Line
                label={result!.clamped === "min" ? t("limitMin") : t("limitMax")}
                value={fmt(result!.amountPiastres)}
                locale={locale}
              />
            )}
          </>
        )}
        <div className="h-px bg-(--s-line-soft)" />
        <Line label={t("total")} value={total === 0 ? t("free") : fmt(total)} locale={locale} strong />
      </dl>
      <p className="text-pretty text-xs text-(--s-faint)">{t("note")}</p>
    </div>
  );
}

function Line({ label, value, locale, strong = false }: { label: string; value: string; locale: string; strong?: boolean }) {
  return (
    <div className={cn("flex items-start justify-between gap-3", strong ? "text-[15px] font-bold text-(--s-ink)" : "text-(--s-muted)")}>
      <dt className="min-w-0 text-pretty">
        <MoneyText locale={locale}>{label}</MoneyText>
      </dt>
      <dd className="shrink-0 whitespace-nowrap font-montserrat tabular-nums">
        <MoneyText locale={locale}>{value}</MoneyText>
      </dd>
    </div>
  );
}
