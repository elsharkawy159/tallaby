"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Calculator, LayoutTemplate, Pencil, Plus, Scale, SlidersHorizontal, Trash2 } from "lucide-react";
import { MAX_SHIPPING_RULES_PER_STORE, type ShippingRule, type ShippingRuleInput, type ShippingRulesSettings } from "@workspace/lib/shipping/rules-dto";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog";
import { SortableList } from "@/components/form/sortable-list.client";
import { MoneyText } from "@/components/money";
import { IconButton, Modal, Note, SectionCard, SellerButton, Tag, Toggle } from "@/components/seller-ui";
import { useRouter } from "@/i18n/navigation";
import { moneyUnitMarked } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { NoWeightNotice } from "./no-weight-notice";
import { EMPTY_RULE, toRuleDraft, type RuleDraft } from "./rule-form.lib";
import { ruleSentence, type RuleNames, type RuleTranslate } from "./rule-sentence.lib";
import { RuleSheet } from "./rule-sheet.client";
import { RULE_TEMPLATES } from "./rule-templates.lib";
import { deleteShippingRule, reorderShippingRules, saveShippingRule } from "./rules.server";
import { RulesSettingsForm } from "./rules-settings.client";
import type { RuleOption, RuleZoneOption, RulesMoney } from "./rules.types";
import type { StoreShippingErrorKey } from "./shipping.dto";
import { TryCart } from "./try-cart.client";

type Editing = { rule: ShippingRule | null; draft: RuleDraft };

const toInput = (rule: ShippingRule, enabled: boolean): ShippingRuleInput => ({
  ...(rule.name.ar ? { nameAr: rule.name.ar } : {}),
  ...(rule.name.en ? { nameEn: rule.name.en } : {}),
  enabled,
  stopAfter: rule.stopAfter,
  conditions: rule.conditions,
  action: rule.action,
});

/**
 * Store settings › Delivery prices › Price rules (ROADMAP.md F-150e, spec
 * §5.6): the store's ordered rules as sentences (Drag & Drop order, on/off,
 * edit, delete, add, ready rules), the "Try a cart" tester, the price limits
 * with the default weight, and the products that have no weight. Every
 * change goes through the rules actions, which check the store again.
 */
export function ShippingRulesSection({
  storeId,
  money,
  rules,
  settings,
  zones,
  categories,
  brands,
  productNames,
  noWeightCount,
  storeFreeOver,
  readOnly,
}: {
  storeId: string;
  money: RulesMoney;
  rules: ShippingRule[];
  settings: ShippingRulesSettings;
  zones: RuleZoneOption[];
  categories: RuleOption[];
  brands: RuleOption[];
  /** Names of the products the saved rules name. */
  productNames: Record<string, string>;
  noWeightCount: number;
  storeFreeOver: number | null;
  readOnly: boolean;
}) {
  const t = useTranslations("storeShippingRules");
  const tErrors = useTranslations("storeShipping");
  const locale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Local copies for optimistic changes, reset whenever the server sends new ones (router.refresh).
  const [source, setSource] = useState({ rules, settings });
  const [list, setList] = useState(rules);
  const [limits, setLimits] = useState(settings);
  if (source.rules !== rules || source.settings !== settings) {
    setSource({ rules, settings });
    setList(rules);
    setLimits(settings);
  }
  const [picked, setPicked] = useState<Map<string, string>>(() => new Map());
  const [editing, setEditing] = useState<Editing | null>(null);
  const [deleting, setDeleting] = useState<ShippingRule | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);

  const names: RuleNames = {
    zones: new Map(zones.map((z) => [z.id, z.name])),
    categories: new Map(categories.map((c) => [c.id, c.name])),
    brands: new Map(brands.map((b) => [b.id, b.name])),
    products: new Map([...Object.entries(productNames), ...picked]),
  };
  const tr: RuleTranslate = (key, values) => t(key as never, values as never);
  const unit = moneyUnitMarked(locale, money);
  const sentenceOf = (rule: Pick<ShippingRule, "conditions" | "action">) => ruleSentence(rule, tr, names, unit);

  const full = list.length >= MAX_SHIPPING_RULES_PER_STORE;
  const disabled = readOnly || isPending;
  const zoneOptions: RuleOption[] = zones.map(({ id, name }) => ({ id, name }));

  const fail = (error: StoreShippingErrorKey) => toast.error(tErrors(`errors.${error}`));

  const reorder = (next: ShippingRule[]) => {
    const before = list;
    setList(next);
    startTransition(async () => {
      const result = await reorderShippingRules(storeId, next.map((r) => r.id));
      if (result.success) {
        toast.success(t("orderSaved"));
        router.refresh();
      } else {
        setList(before);
        fail(result.error);
      }
    }, () => setList(before));
  };

  const toggle = (rule: ShippingRule, enabled: boolean) => {
    const before = list;
    setList((l) => l.map((r) => (r.id === rule.id ? { ...r, enabled } : r)));
    startTransition(async () => {
      const result = await saveShippingRule(storeId, rule.id, toInput(rule, enabled));
      if (result.success) {
        router.refresh();
      } else {
        setList(before);
        fail(result.error);
      }
    }, () => setList(before));
  };

  const remove = (rule: ShippingRule) =>
    startTransition(async () => {
      const result = await deleteShippingRule(storeId, rule.id);
      if (result.success) {
        setList((l) => l.filter((r) => r.id !== rule.id));
        toast.success(t("deleted"));
        router.refresh();
      } else {
        fail(result.error);
      }
      setDeleting(null);
    });

  return (
    <>
      <SectionCard
        id="shipping-rules"
        icon={SlidersHorizontal}
        title={t("title")}
        description={t("description")}
        className="sui-rise scroll-mt-24 [animation-delay:.1s]"
        action={
          list.length > 0 && <Tag>{t("count", { count: list.length, max: MAX_SHIPPING_RULES_PER_STORE })}</Tag>
        }
      >
        {zones.length === 0 && <Note tone="amber">{t("noZonesNote")}</Note>}

        {list.length === 0 ? (
          <p className="rounded-[16px] border-[1.5px] border-dashed border-(--s-field-strong) p-4 text-pretty text-[13px] text-(--s-muted)">
            {t("empty")}
          </p>
        ) : (
          <>
            {list.length > 1 && <p className="text-pretty text-xs text-(--s-faint)">{t("order")}</p>}
            <SortableList
              id="shipping-rules-order"
              items={list}
              getId={(r) => r.id}
              handleLabel={(r) => t("dragLabel", { index: list.indexOf(r) + 1 })}
              onReorder={reorder}
              disabled={disabled}
              className="gap-2"
              renderItem={(rule, index, { isDragging, handle }) => (
                <div
                  className={cn(
                    "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1.5 rounded-[16px] border border-(--s-line) bg-(--s-surface) px-2.5 py-3 max-[600px]:grid-cols-[auto_minmax(0,1fr)]",
                    !rule.enabled && "opacity-70",
                    isDragging && "shadow-(--s-shadow-card)",
                  )}
                >
                  {handle}
                  <div className="flex min-w-0 flex-col gap-1">
                    <p className="text-pretty text-(length:--s-fs-md) font-semibold text-(--s-text)">
                      <span className="me-1.5 font-montserrat text-(--s-faint) tabular-nums">{index + 1}.</span>
                      <MoneyText locale={locale}>{sentenceOf(rule)}</MoneyText>
                    </p>
                    {(!rule.enabled || rule.stopAfter) && (
                      <div className="flex flex-wrap gap-1.5">
                        {!rule.enabled && <Tag>{t("off")}</Tag>}
                        {rule.stopAfter && <Tag>{t("stops")}</Tag>}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-0.5 max-[600px]:col-span-2 max-[600px]:justify-end">
                    <Toggle
                      aria-label={t("ruleOn")}
                      checked={rule.enabled}
                      disabled={disabled}
                      onCheckedChange={(on) => toggle(rule, on)}
                      className="me-1.5"
                    />
                    <IconButton disabled={disabled} aria-label={t("edit")} onClick={() => setEditing({ rule, draft: toRuleDraft(rule) })}>
                      <Pencil aria-hidden />
                    </IconButton>
                    <IconButton
                      className="hover:bg-destructive-soft hover:text-destructive"
                      disabled={disabled}
                      aria-label={t("delete")}
                      onClick={() => setDeleting(rule)}
                    >
                      <Trash2 aria-hidden />
                    </IconButton>
                  </div>
                </div>
              )}
            />
          </>
        )}

        {full ? (
          <Note>{t("limitReached", { max: MAX_SHIPPING_RULES_PER_STORE })}</Note>
        ) : (
          !readOnly && (
            <div className="flex flex-wrap gap-2 max-[600px]:flex-col">
              <SellerButton variant="solid" className="flex-1 max-[600px]:flex-none" disabled={disabled} onClick={() => setEditing({ rule: null, draft: EMPTY_RULE })}>
                <Plus aria-hidden />
                {t("add")}
              </SellerButton>
              <SellerButton variant="outline" className="flex-1 max-[600px]:flex-none" disabled={disabled} onClick={() => setTemplatesOpen(true)}>
                <LayoutTemplate aria-hidden />
                {t("ready")}
              </SellerButton>
            </div>
          )
        )}
      </SectionCard>

      <SectionCard icon={Calculator} title={t("tester.title")} description={t("tester.description")} className="sui-rise [animation-delay:.12s]">
        <TryCart
          storeId={storeId}
          money={money}
          rules={list}
          settings={limits}
          zones={zones}
          storeFreeOver={storeFreeOver}
          sentenceOf={sentenceOf}
        />
      </SectionCard>

      <SectionCard icon={Scale} title={t("limits.title")} description={t("limits.description")} className="sui-rise [animation-delay:.14s]">
        <RulesSettingsForm storeId={storeId} money={money} initial={limits} readOnly={readOnly} onSaved={setLimits} key={JSON.stringify(settings)} />
        <NoWeightNotice storeId={storeId} count={noWeightCount} defaultWeightGrams={limits.defaultWeightGrams} />
      </SectionCard>

      <Modal open={templatesOpen} onOpenChange={setTemplatesOpen} title={t("templates.title")} description={t("templates.description")} width={560}>
        <ul className="-mx-1 flex max-h-[60dvh] flex-col gap-2 overflow-y-auto px-1">
          {RULE_TEMPLATES.map((template) => {
            const input = template.build({ categoryIds: [] });
            return (
              <li key={template.key}>
                <button
                  type="button"
                  className="flex w-full cursor-pointer flex-col gap-1 rounded-[16px] border-[1.5px] border-(--s-field) bg-(--s-surface) p-3.5 text-start outline-none transition-colors hover:border-(--s-primary) focus-visible:outline-[3px] focus-visible:outline-(--s-focus)"
                  onClick={() => {
                    setTemplatesOpen(false);
                    setEditing({ rule: null, draft: toRuleDraft(input) });
                  }}
                >
                  <b className="text-(length:--s-fs-md) font-bold text-(--s-ink)">{t(`templates.${template.key}`)}</b>
                  <small className="text-pretty text-xs text-(--s-subtle)">
                    {template.key === "bulky_category" ? (
                      t("templates.pickCategories")
                    ) : (
                      <MoneyText locale={locale}>{sentenceOf(input)}</MoneyText>
                    )}
                  </small>
                </button>
              </li>
            );
          })}
        </ul>
      </Modal>

      {editing && (
        <RuleSheet
          key={editing.rule?.id ?? "new"}
          storeId={storeId}
          money={money}
          rule={editing.rule}
          initial={editing.draft}
          zones={zoneOptions}
          categories={categories}
          brands={brands}
          productNames={names.products}
          onClose={() => setEditing(null)}
          onSaved={(newNames) => {
            setPicked((m) => new Map([...m, ...newNames]));
            setEditing(null);
            router.refresh();
          }}
        />
      )}

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting && <MoneyText locale={locale}>{sentenceOf(deleting)}</MoneyText>}
              <br />
              {t("deleteDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={isPending}
              onClick={(e) => {
                e.preventDefault();
                if (deleting) remove(deleting);
              }}
            >
              {t("deleteConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
