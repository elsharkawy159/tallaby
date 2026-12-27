"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Timer } from "lucide-react";

import { countdownParts } from "@workspace/lib/orders/coupon-popup";
import {
  COUNTDOWN_BAR_LINK_MAX,
  COUNTDOWN_BAR_TEXT_MAX,
  cleanCountdownLink,
  countdownBarInk,
  normalizeCountdownBarInput,
  type StoreCountdownBar,
} from "@workspace/lib/stores/countdown-bar";
import { Field, FieldRow, Note, OptionCard, OptionCards, SaveBar, SectionCard, TextInput } from "@/components/seller-ui";
import { InstallCard } from "../storefront-apps/install-card.client";
import { saveStoreCountdownBar } from "../storefront-apps/storefront-apps.server";
import { localInputToIso, toLocalInput } from "./countdown-bar.lib";

const COLOR_RE = /^#[0-9a-f]{6}$/i;
const UNITS = ["days", "hours", "minutes", "seconds"] as const;

/** `endsAt` as the date field holds it (the seller's own time, no seconds); null while they haven't touched it. */
type Draft = { ar: string; en: string; endsAt: string | null; link: string; color: string | null };
const toDraft = (bar: StoreCountdownBar): Draft => ({ ...bar, endsAt: null });

const noChanges = () => () => {};
/** False on the server and the first client render: only the browser knows the seller's time zone. */
const useInBrowser = () => useSyncExternalStore(noChanges, () => true, () => false);

/** Store › Apps › Countdown bar (F-124k): a message and a real end date above the store's header. */
export function CountdownBarApp({
  storeId,
  installed,
  initial,
  brandColor,
  readOnly,
}: {
  storeId: string;
  installed: boolean;
  initial: StoreCountdownBar;
  brandColor: string;
  readOnly: boolean;
}) {
  const t = useTranslations("countdownBarApp");
  const tShared = useTranslations("storefrontApps");
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState<Draft>(() => toDraft(initial));
  const inBrowser = useInBrowser();
  const [now, setNow] = useState<number | null>(null);
  const [isSaving, startSaving] = useTransition();

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);

  const disabled = readOnly || isSaving;
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((current) => ({ ...current, [key]: value }));

  const savedDate = inBrowser ? toLocalInput(saved.endsAt) : "";
  const date = draft.endsAt ?? savedDate;
  // Untouched: the saved moment itself, not the field's minutes.
  const endsAt = draft.endsAt === null ? saved.endsAt : localInputToIso(draft.endsAt);
  const past = endsAt !== null && now !== null && Date.parse(endsAt) <= now;
  const badLink = cleanCountdownLink(draft.link) === null;
  const badColor = draft.color !== null && !COLOR_RE.test(draft.color);
  const shownColor = draft.color !== null && !badColor ? draft.color : brandColor;
  const dirty =
    draft.ar.trim() !== saved.ar ||
    draft.en.trim() !== saved.en ||
    draft.link.trim() !== saved.link ||
    date !== savedDate ||
    (draft.color?.toLowerCase() ?? null) !== saved.color;

  const save = () => {
    if (badColor) {
      toast.error(t("errors.invalidColor"));
      return;
    }
    const checked = normalizeCountdownBarInput({ ...draft, endsAt });
    if (!checked.success) {
      toast.error(t(`errors.${checked.error}`));
      return;
    }
    startSaving(async () => {
      const result = await saveStoreCountdownBar(storeId, checked.settings);
      if (!result.success) {
        const { error } = result;
        toast.error(error === "invalidLink" || error === "needsText" || error === "needsDate" ? t(`errors.${error}`) : tShared(`errors.${error}`));
        return;
      }
      setSaved(result.settings);
      setDraft(toDraft(result.settings));
      toast.success(tShared("saved"));
    });
  };

  const previewText = (t("previewLanguage") === "ar" ? draft.ar || draft.en : draft.en || draft.ar) || t("textPlaceholder");

  return (
    <div className="flex flex-col gap-5">
      <InstallCard storeId={storeId} app="countdown_bar" installed={installed} readOnly={readOnly} title={t("installTitle")} />
      {readOnly && <Note tone="amber">{tShared("errors.readOnly")}</Note>}

      <SectionCard icon={Timer} title={t("title")} description={t("description")}>
        <div className="flex flex-col gap-2">
          <span className="text-(length:--s-fs-md) font-bold text-(--s-text)">{tShared("preview")}</span>
          <BarPreview text={previewText} left={endsAt && now !== null ? Date.parse(endsAt) - now : null} color={shownColor} />
          <p className="text-pretty text-xs text-(--s-faint)">{installed ? t("previewHint") : tShared("previewOff")}</p>
        </div>

        <FieldRow>
          {(["ar", "en"] as const).map((language) => (
            <Field
              key={language}
              label={t(`text.${language}`)}
              htmlFor={`countdown-text-${language}`}
              hint={`${draft[language].length}/${COUNTDOWN_BAR_TEXT_MAX}`}
            >
              <TextInput
                id={`countdown-text-${language}`}
                dir={language === "ar" ? "rtl" : "ltr"}
                maxLength={COUNTDOWN_BAR_TEXT_MAX}
                placeholder={t(`example.${language}`)}
                value={draft[language]}
                disabled={disabled}
                onChange={(event) => set(language, event.target.value)}
              />
            </Field>
          ))}
        </FieldRow>

        <FieldRow>
          <Field label={t("endsAt")} htmlFor="countdown-end" note={t("endsAtNote")} error={past ? t("past") : undefined}>
            <TextInput
              id="countdown-end"
              type="datetime-local"
              dir="ltr"
              value={date}
              disabled={disabled}
              aria-invalid={past}
              onChange={(event) => set("endsAt", event.target.value)}
            />
          </Field>
          <Field
            label={t("link")}
            htmlFor="countdown-link"
            hint={tShared("optional")}
            note={t("linkNote")}
            error={badLink ? t("errors.invalidLink") : undefined}
          >
            <TextInput
              id="countdown-link"
              dir="ltr"
              maxLength={COUNTDOWN_BAR_LINK_MAX}
              placeholder="/products"
              value={draft.link}
              disabled={disabled}
              aria-invalid={badLink}
              onChange={(event) => set("link", event.target.value)}
            />
          </Field>
        </FieldRow>

        <Field label={t("color")}>
          <OptionCards>
            <OptionCard
              name="countdown-color"
              value="brand"
              checked={draft.color === null}
              disabled={disabled}
              onChange={() => set("color", null)}
              title={t("brand")}
              description={t("brandHint")}
            />
            <OptionCard
              name="countdown-color"
              value="custom"
              checked={draft.color !== null}
              disabled={disabled}
              onChange={() => set("color", saved.color ?? brandColor)}
              title={t("custom")}
              description={t("customHint")}
            />
          </OptionCards>
        </Field>
        {draft.color !== null && (
          <Field label={t("customLabel")} htmlFor="countdown-hex" error={badColor ? t("errors.invalidColor") : undefined}>
            <div className="flex items-center gap-2.5" dir="ltr">
              <input
                type="color"
                aria-label={t("customLabel")}
                value={shownColor}
                disabled={disabled}
                onChange={(event) => set("color", event.target.value)}
                className="h-(--s-h-lg) w-14 shrink-0 cursor-pointer rounded-(--s-r-field) border-[1.5px] border-(--s-field) bg-(--s-surface) p-1 disabled:cursor-not-allowed"
              />
              <TextInput
                id="countdown-hex"
                value={draft.color}
                maxLength={7}
                spellCheck={false}
                autoComplete="off"
                disabled={disabled}
                aria-invalid={badColor}
                onChange={(event) => set("color", event.target.value.trim())}
                className="max-w-[140px] font-montserrat"
              />
            </div>
          </Field>
        )}

        {!readOnly && <SaveBar dirty={dirty} saving={isSaving} onSave={save} onDiscard={() => setDraft(toDraft(saved))} />}
      </SectionCard>
    </div>
  );
}

/** The bar over a mini page. `left`: milliseconds until the end, or null with no date. */
function BarPreview({ text, left, color }: { text: string; left: number | null; color: string }) {
  const t = useTranslations("countdownBarApp");
  const parts = left === null ? null : countdownParts(Math.max(0, left));
  return (
    <div className="overflow-hidden rounded-(--s-r-row) border border-(--s-line) bg-(--s-tint)">
      <div
        className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1.5 px-4 py-2 text-center"
        style={{ background: color, color: countdownBarInk(color) }}
      >
        <span className="min-w-0 text-sm leading-snug font-bold break-words">{text}</span>
        <span aria-hidden className="flex items-start gap-3">
          {UNITS.map((unit) => (
            <span key={unit} className="grid min-w-8">
              <span className="text-base leading-tight font-extrabold tabular-nums">{parts ? String(parts[unit]).padStart(2, "0") : "--"}</span>
              <span className="text-[11px] leading-tight opacity-85">{t(`units.${unit}`)}</span>
            </span>
          ))}
        </span>
      </div>
      <div aria-hidden className="flex items-center justify-between bg-(--s-surface) px-5 py-3.5">
        <i className="h-3 w-24 rounded-full bg-(--s-field-strong)" />
        <i className="h-3 w-12 rounded-full bg-(--s-field)" />
      </div>
      <i aria-hidden className="block h-14" />
    </div>
  );
}
