"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { BookOpen, Gauge, MessageCircle, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { NAME_MAX, VISITOR_DAILY, WELCOME_MAX } from "@workspace/chat-agent/settings";
import { CheckRow, Field, FieldRow, Note, OptionCard, OptionCards, SaveBar, SectionCard, TextArea, TextInput, Toggle } from "@/components/seller-ui";
import { useTransition } from "@/hooks/use-transition";
import { Link, useRouter } from "@/i18n/navigation";
import { RuleProductPicker } from "../../../shipping/rule-product-picker.client";
import { ChatButtonFields, ChatLookPreview } from "./chat-look.client";
import { changedChatSettings, toChatDraft, toChatSettings, type ChatDraft } from "./chat-draft.lib";
import type { ChatOption, TallabyChatProps } from "./tallaby-chat.dto";
import { findChatProducts, saveTallabyChatSettings } from "./tallaby-chat.server";

const HEX = /^#[0-9a-f]{6}$/i;
const USES = ["returns", "delivery", "payment", "about"] as const;
type SwitchId = (typeof USES)[number] | (typeof CANS)[number] | "showCredit";
const CANS = ["suggestProducts", "shareContact"] as const;

export function ChatSettingsForm({ storeId, readOnly, settings, brandColor, hasContact, hiddenProducts, categories, plan }: TallabyChatProps) {
  const t = useTranslations("tallabyChatApp");
  const router = useRouter();
  // A product deleted since the last save is left out, so saving again drops it.
  const [saved, setSaved] = useState<ChatDraft>(() => toChatDraft(settings, hiddenProducts.map(({ id }) => id)));
  const [draft, setDraft] = useState(saved);
  const [titles, setTitles] = useState(() => new Map(hiddenProducts.map(({ id, title }) => [id, title])));
  const [isSaving, startSaving] = useTransition();

  const disabled = readOnly || isSaving;
  const set = <K extends keyof ChatDraft>(key: K, value: ChatDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const next = toChatSettings(draft);
  const badColor = draft.color !== null && !HEX.test(draft.color);

  const save = () => {
    if (!next) {
      toast.error(t(badColor ? "errors.color" : "errors.number"));
      return;
    }
    startSaving(async () => {
      const result = await saveTallabyChatSettings(storeId, next);
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      setSaved(draft);
      toast.success(t("saved"));
      router.refresh();
    });
  };

  const toggleIn = (list: string[], id: string) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  const addProduct = ({ id, title }: ChatOption) => {
    setTitles((current) => new Map(current).set(id, title));
    set("hiddenProductIds", [...draft.hiddenProductIds, id]);
  };
  const choices = <V extends string>(name: string, label: string, value: V, options: readonly (readonly [V, string])[], pick: (value: V) => void) => (
    <Field label={label}>
      <OptionCards>
        {options.map(([option, title]) => (
          <OptionCard key={option} name={`chat-${name}`} value={option} checked={value === option} disabled={disabled} onChange={() => pick(option)} title={title} />
        ))}
      </OptionCards>
    </Field>
  );
  const switchRow = (id: SwitchId, checked: boolean, change: (on: boolean) => void, note?: string) => (
    <Toggle
      key={id}
      checked={checked}
      disabled={disabled}
      onCheckedChange={change}
      label={
        <span className="flex flex-col">
          <b className="text-(length:--s-fs-md) text-(--s-ink)">{t(`switches.${id}`)}</b>
          {note && <small className="text-xs text-(--s-subtle)">{note}</small>}
        </span>
      }
    />
  );

  return (
    <div className="flex flex-col gap-5">
      <SectionCard icon={MessageCircle} title={t("look.title")} description={t("look.description")}>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="flex min-w-0 flex-col gap-5">
        <Field label={t("name.label")} htmlFor="chat-name" hint={`${draft.name.length}/${NAME_MAX}`}>
          <TextInput id="chat-name" maxLength={NAME_MAX} placeholder={t("name.placeholder")} value={draft.name} disabled={disabled} onChange={(event) => set("name", event.target.value)} />
        </Field>
        <FieldRow>
          {(["ar", "en"] as const).map((language) => (
            <Field key={language} label={t(`welcome.${language}`)} htmlFor={`chat-welcome-${language}`} hint={`${draft.welcome[language].length}/${WELCOME_MAX}`}>
              <TextArea
                id={`chat-welcome-${language}`}
                dir={language === "ar" ? "rtl" : "ltr"}
                rows={3}
                maxLength={WELCOME_MAX}
                placeholder={t(`welcome.${language}Placeholder`)}
                value={draft.welcome[language]}
                disabled={disabled}
                onChange={(event) => set("welcome", { ...draft.welcome, [language]: event.target.value })}
              />
            </Field>
          ))}
        </FieldRow>
        {choices("tone", t("tone.label"), draft.tone, (["friendly", "formal"] as const).map((value) => [value, t(`tone.${value}`)] as const), (value) => set("tone", value))}
        <Field label={t("color.label")}>
          <OptionCards>
            <OptionCard name="chat-color" value="store" checked={draft.color === null} disabled={disabled} onChange={() => set("color", null)} title={t("color.store")} />
            <OptionCard name="chat-color" value="own" checked={draft.color !== null} disabled={disabled} onChange={() => set("color", saved.color ?? brandColor)} title={t("color.own")} />
          </OptionCards>
        </Field>
        {draft.color !== null && (
          <Field label={t("color.code")} htmlFor="chat-hex" error={badColor ? t("errors.color") : undefined}>
            <div className="flex items-center gap-2.5" dir="ltr">
              <input
                type="color"
                aria-label={t("color.label")}
                value={badColor ? brandColor : draft.color}
                disabled={disabled}
                onChange={(event) => set("color", event.target.value)}
                className="h-(--s-h-lg) w-14 shrink-0 cursor-pointer rounded-(--s-r-field) border-[1.5px] border-(--s-field) bg-(--s-surface) p-1 disabled:cursor-not-allowed"
              />
              <TextInput id="chat-hex" maxLength={7} spellCheck={false} autoComplete="off" value={draft.color} disabled={disabled} aria-invalid={badColor} onChange={(event) => set("color", event.target.value.trim())} className="max-w-[140px] font-montserrat" />
            </div>
          </Field>
        )}
        {choices("theme", t("theme.label"), draft.theme ?? "store", (["store", "light", "dark"] as const).map((value) => [value, t(`theme.${value}`)] as const), (value) => set("theme", value === "store" ? null : value))}
        {choices("icon", t("icon.label"), draft.icon, (["chat", "help", "spark", "bag"] as const).map((value) => [value, t(`icon.${value}`)] as const), (value) => set("icon", value))}
        <ChatButtonFields storeId={storeId} draft={draft} disabled={disabled} onChange={(change) => setDraft((current) => ({ ...current, ...change }))} />
        {choices("shape", t("shape.label"), draft.shape, (["round", "square"] as const).map((value) => [value, t(`shape.${value}`)] as const), (value) => set("shape", value))}
        {choices("side", t("side.label"), draft.side, (["right", "left"] as const).map((value) => [value, t(`side.${value}`)] as const), (value) => set("side", value))}
        {choices("pages", t("pages.label"), draft.pages, (["all", "products", "home"] as const).map((value) => [value, t(`pages.${value}`)] as const), (value) => set("pages", value))}
        {plan?.canHideCredit && switchRow("showCredit", draft.showCredit, (on) => set("showCredit", on))}
          </div>
          <div className="lg:sticky lg:top-24">
            <ChatLookPreview draft={draft} brandColor={brandColor} />
          </div>
        </div>
      </SectionCard>

      <SectionCard icon={ShieldCheck} title={t("can.title")} description={t("can.description")}>
        {CANS.map((key) => switchRow(key, draft.can[key], (on) => set("can", { ...draft.can, [key]: on }), t(`can.${key}`)))}
        {draft.can.shareContact && !hasContact && (
          <Note tone="amber">
            {t("can.noContact")} <Link href={`/stores/${storeId}/settings#contact`}>{t("can.noContactLink")}</Link>
          </Note>
        )}
      </SectionCard>

      <SectionCard icon={BookOpen} title={t("use.title")} description={t("use.description")}>
        {USES.map((key) => switchRow(key, draft.use[key], (on) => set("use", { ...draft.use, [key]: on })))}
        <Field label={t("use.products")} note={t("use.productsNote")}>
          <fieldset disabled={disabled} className="min-w-0">
            <RuleProductPicker
              storeId={storeId}
              find={findChatProducts}
              selected={draft.hiddenProductIds.map((id) => ({ id, title: titles.get(id) ?? "" }))}
              onAdd={addProduct}
              onRemove={(id) => set("hiddenProductIds", draft.hiddenProductIds.filter((item) => item !== id))}
            />
          </fieldset>
        </Field>
        {categories.length > 0 && (
          <Field label={t("use.categories")}>
            <div className="flex max-h-56 flex-col gap-3 overflow-y-auto rounded-2xl border border-(--s-line) bg-(--s-surface) p-3.5">
              {categories.map(({ id, name }) => (
                <CheckRow key={id} label={name} checked={draft.hiddenCategoryIds.includes(id)} disabled={disabled} onChange={() => set("hiddenCategoryIds", toggleIn(draft.hiddenCategoryIds, id))} />
              ))}
            </div>
          </Field>
        )}
      </SectionCard>

      <SectionCard icon={Gauge} title={t("limits.title")} description={t("limits.description")}>
        <FieldRow>
          <Field label={t("limits.visitor")} htmlFor="chat-visitor" note={t("limits.visitorNote", VISITOR_DAILY)}>
            <TextInput id="chat-visitor" type="number" inputMode="numeric" dir="ltr" min={VISITOR_DAILY.min} max={VISITOR_DAILY.max} value={draft.perVisitorDaily} disabled={disabled} onChange={(event) => set("perVisitorDaily", event.target.value)} className="font-montserrat" />
          </Field>
          <Field label={t("limits.daily")} htmlFor="chat-daily" note={plan?.defaultDailyCap ? t("limits.dailyNote", { count: plan.defaultDailyCap }) : t("limits.dailyNoteShort")}>
            <TextInput id="chat-daily" type="number" inputMode="numeric" dir="ltr" min={1} value={draft.dailyCap} disabled={disabled} onChange={(event) => set("dailyCap", event.target.value)} className="font-montserrat" />
          </Field>
        </FieldRow>
      </SectionCard>

      {!readOnly && <SaveBar dirty={changedChatSettings(draft, saved)} saving={isSaving} onSave={save} onDiscard={() => setDraft(saved)} />}
    </div>
  );
}
