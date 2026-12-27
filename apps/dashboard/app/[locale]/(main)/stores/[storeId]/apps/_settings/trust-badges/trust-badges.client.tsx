"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { BadgeCheck, Banknote, Gift, Headset, Lock, Plus, RotateCcw, ShieldCheck, Trash2, Truck, type LucideIcon } from "lucide-react";

import {
  TRUST_BADGES_MAX,
  TRUST_BADGE_ICONS,
  TRUST_BADGE_TEXT_MAX,
  normalizeTrustBadgesInput,
  type StoreTrustBadges,
  type TrustBadge,
  type TrustBadgeIcon,
} from "@workspace/lib/stores/trust-badges";
import { Field, FieldRow, Note, SaveBar, SectionCard, SellerButton, IconButton, TextInput } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { InstallCard } from "../storefront-apps/install-card.client";
import { saveStoreTrustBadges } from "../storefront-apps/storefront-apps.server";

const ICONS: Record<TrustBadgeIcon, LucideIcon> = {
  cash: Banknote,
  truck: Truck,
  return: RotateCcw,
  shield: ShieldCheck,
  lock: Lock,
  support: Headset,
  gift: Gift,
  quality: BadgeCheck,
};

/** Ready lines the seller can add and edit; `trustBadgesApp.ready.<id>` holds the words in both languages. */
const READY = [
  { id: "cod", icon: "cash" },
  { id: "delivery", icon: "truck" },
  { id: "exchange", icon: "return" },
  { id: "inspect", icon: "shield" },
  { id: "secure", icon: "lock" },
  { id: "support", icon: "support" },
] as const satisfies readonly { id: string; icon: TrustBadgeIcon }[];

type Row = TrustBadge & { key: number };
const toRows = (items: readonly TrustBadge[]): Row[] => items.map((item, key) => ({ ...item, key }));

/** Store › Apps › Trust badges (F-124j): up to four short lines with an icon under the buy buttons. */
export function TrustBadgesApp({
  storeId,
  installed,
  initial,
  readOnly,
}: {
  storeId: string;
  installed: boolean;
  initial: StoreTrustBadges;
  readOnly: boolean;
}) {
  const t = useTranslations("trustBadgesApp");
  const tShared = useTranslations("storefrontApps");
  const [saved, setSaved] = useState(initial);
  const [rows, setRows] = useState(() => toRows(initial.items));
  const [isSaving, startSaving] = useTransition();

  const next = normalizeTrustBadgesInput({ items: rows });
  const dirty = JSON.stringify(next) !== JSON.stringify(saved) || rows.length !== next.items.length;
  const disabled = readOnly || isSaving;
  const full = rows.length >= TRUST_BADGES_MAX;

  const change = (key: number, patch: Partial<TrustBadge>) => setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const add = (badge: TrustBadge) =>
    setRows((current) => (current.length >= TRUST_BADGES_MAX ? current : [...current, { ...badge, key: Math.max(-1, ...current.map((row) => row.key)) + 1 }]));

  const save = () =>
    startSaving(async () => {
      const result = await saveStoreTrustBadges(storeId, next);
      if (!result.success) {
        toast.error(tShared(`errors.${result.error}`));
        return;
      }
      setSaved(result.settings);
      setRows(toRows(result.settings.items));
      toast.success(tShared("saved"));
    });

  return (
    <div className="flex flex-col gap-5">
      <InstallCard storeId={storeId} app="trust_badges" installed={installed} readOnly={readOnly} title={t("installTitle")} />
      {readOnly && <Note tone="amber">{tShared("errors.readOnly")}</Note>}

      <SectionCard icon={ShieldCheck} title={t("title")} description={t("description", { max: TRUST_BADGES_MAX })}>
        <Note>{t("honest")}</Note>

        <div className="grid grid-cols-2 items-start gap-6 max-[860px]:grid-cols-1">
          <div className="flex min-w-0 flex-col gap-5">
            {rows.map((row, index) => (
              <fieldset key={row.key} disabled={disabled} className="flex min-w-0 flex-col gap-3 rounded-[18px] border border-(--s-line) p-4">
                <legend className="sr-only">{t("badge", { number: index + 1 })}</legend>
                <div className="flex items-start justify-between gap-2">
                  <div role="group" aria-label={t("icon")} className="flex flex-wrap gap-1.5">
                    {TRUST_BADGE_ICONS.map((icon) => {
                      const Icon = ICONS[icon];
                      return (
                        <button
                          key={icon}
                          type="button"
                          aria-pressed={row.icon === icon}
                          aria-label={t(`icons.${icon}`)}
                          title={t(`icons.${icon}`)}
                          onClick={() => change(row.key, { icon })}
                          className={cn(
                            "grid size-10 place-items-center rounded-xl border-[1.5px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-(--s-primary)",
                            row.icon === icon ? "border-(--s-primary) bg-(--s-tint) text-(--s-primary)" : "border-(--s-line) text-(--s-body)",
                          )}
                        >
                          <Icon className="size-[18px]" aria-hidden />
                        </button>
                      );
                    })}
                  </div>
                  <IconButton
                    onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))}
                    aria-label={t("remove", { number: index + 1 })}
                  >
                    <Trash2 aria-hidden />
                  </IconButton>
                </div>
                <FieldRow>
                  <Field label={tShared("arabic")} htmlFor={`trust-ar-${row.key}`}>
                    <TextInput
                      id={`trust-ar-${row.key}`}
                      dir="rtl"
                      maxLength={TRUST_BADGE_TEXT_MAX}
                      value={row.ar}
                      onChange={(event) => change(row.key, { ar: event.target.value })}
                    />
                  </Field>
                  <Field label={tShared("english")} htmlFor={`trust-en-${row.key}`}>
                    <TextInput
                      id={`trust-en-${row.key}`}
                      dir="ltr"
                      maxLength={TRUST_BADGE_TEXT_MAX}
                      value={row.en}
                      onChange={(event) => change(row.key, { en: event.target.value })}
                    />
                  </Field>
                </FieldRow>
              </fieldset>
            ))}

            <div className="flex flex-col gap-2.5">
              <span className="text-(length:--s-fs-md) font-bold text-(--s-text)">{full ? t("full", { max: TRUST_BADGES_MAX }) : t("add")}</span>
              {!full && (
                <div className="flex flex-wrap gap-2">
                  {READY.filter(({ id }) => !rows.some((row) => row.ar === t(`ready.${id}.ar`))).map(({ id, icon }) => (
                    <SellerButton
                      key={id}
                      size="sm"
                      variant="outline"
                      disabled={disabled}
                      onClick={() => add({ icon, ar: t(`ready.${id}.ar`), en: t(`ready.${id}.en`) })}
                    >
                      <Plus aria-hidden />
                      {t(`ready.${id}.label`)}
                    </SellerButton>
                  ))}
                  <SellerButton size="sm" variant="outline" disabled={disabled} onClick={() => add({ icon: "quality", ar: "", en: "" })}>
                    <Plus aria-hidden />
                    {t("own")}
                  </SellerButton>
                </div>
              )}
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-2 min-[861px]:sticky min-[861px]:top-4">
            <span className="text-(length:--s-fs-md) font-bold text-(--s-text)">{tShared("preview")}</span>
            <BadgesPreview items={next.items} />
            <p className="text-pretty text-xs text-(--s-faint)">
              {next.items.length === 0 ? t("previewEmpty") : installed ? t("previewHint") : tShared("previewOff")}
            </p>
          </div>
        </div>

        {!readOnly && <SaveBar dirty={dirty} saving={isSaving} onSave={save} onDiscard={() => setRows(toRows(saved.items))} />}
      </SectionCard>
    </div>
  );
}

/** A buy box with the badges under it, in the dashboard's language. */
function BadgesPreview({ items }: { items: readonly TrustBadge[] }) {
  const t = useTranslations("trustBadgesApp");
  const arabic = t("previewLanguage") === "ar";
  return (
    <div className="rounded-(--s-r-row) border border-(--s-line) bg-(--s-tint) p-5">
      <div className="rounded-2xl bg-(--s-surface) p-4">
        <i aria-hidden className="block h-3 w-3/5 rounded-full bg-(--s-field-strong)" />
        <i aria-hidden className="mt-2 block h-2.5 w-1/4 rounded-full bg-(--s-field)" />
        <i aria-hidden className="mt-4 block h-11 rounded-full bg-(--s-primary)" />
        {items.length > 0 && (
          <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2.5 border-t border-(--s-line) pt-4">
            {items.map((item, index) => {
              const Icon = ICONS[item.icon];
              return (
                <li key={index} className="flex min-w-0 items-center gap-2 text-[12.5px] leading-snug font-semibold text-(--s-ink)">
                  <Icon aria-hidden className="size-[18px] shrink-0 text-(--s-primary)" strokeWidth={1.75} />
                  <span className="min-w-0 break-words">{arabic ? item.ar || item.en : item.en || item.ar}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
