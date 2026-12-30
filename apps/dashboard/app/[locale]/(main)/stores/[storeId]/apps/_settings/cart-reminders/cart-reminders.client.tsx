"use client";

import { useId, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Clock, Download, Gauge, LoaderCircle, MessageCircle, Send, ShoppingBag, Wallet } from "lucide-react";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";

import {
  CART_REMINDER_APPS,
  CART_REMINDER_DAILY_LIMIT_MAX,
  CART_REMINDER_DELAYS,
  CART_REMINDER_END_HOUR,
  CART_REMINDER_MAX_PER_CART,
  CART_REMINDER_PER_PERSON,
  CART_REMINDER_PER_PERSON_DAYS,
  CART_REMINDER_PRICE_PIASTRES,
  CART_REMINDER_START_HOUR,
  CART_REMINDER_TOTAL_LIMIT_MAX,
  cartReminderCostPiastres,
  cartReminderSettingsSchema,
  type CartReminderChannel,
  type CartReminderSettings,
} from "@workspace/lib/cart-reminders";
import type { CartReminderResults } from "@workspace/lib/cart-reminders/server";
import { CART_REMINDER_EVENT } from "@workspace/lib/whatsapp/events";
import { toAsciiDigits } from "@/components/form/form-ui";
import { useTransition } from "@/hooks/use-transition";
import { Link } from "@/i18n/navigation";
import {
  Field,
  FieldRow,
  NativeSelect,
  Note,
  SaveBar,
  SectionCard,
  Segmented,
  SellerButton,
  SellerCard,
  StatItem,
  StatStrip,
  Tag,
  TextInput,
  Toggle,
} from "@/components/seller-ui";
import { formatNumber, formatPiastres } from "@/lib/i18n/format";
import { useAppPriceLabel, useInstallApp, WALLET_TOP_UP_HREF } from "../../app-install.client";
import { MessagePreview } from "../whatsapp/message-preview.client";
import { saveCartReminders } from "./cart-reminders.server";

const PER_CART = Array.from({ length: CART_REMINDER_MAX_PER_CART }, (_, i) => String(i + 1));
const onlyDigits = (value: string) => toAsciiDigits(value).replace(/\D/g, "").slice(0, 6);

/** The form keeps what the seller typed; `parse` turns it into settings, or null while a number is missing or out of range. */
type Draft = { delayHours: string; maxPerCart: string; dailyLimit: string; totalOn: boolean; totalLimit: string };

const toDraft = (settings: CartReminderSettings): Draft => ({
  delayHours: String(settings.delayHours),
  maxPerCart: String(settings.maxPerCart),
  dailyLimit: String(settings.dailyLimit),
  totalOn: settings.totalLimit !== null,
  totalLimit: settings.totalLimit === null ? "" : String(settings.totalLimit),
});

const parse = (draft: Draft): CartReminderSettings | null => {
  const parsed = cartReminderSettingsSchema.safeParse({
    delayHours: Number(draft.delayHours),
    maxPerCart: Number(draft.maxPerCart),
    dailyLimit: Number(draft.dailyLimit),
    totalLimit: draft.totalOn ? Number(draft.totalLimit) : null,
  });
  return parsed.success ? parsed.data : null;
};

const inRange = (value: string, max: number) => Number(value) >= 1 && Number(value) <= max;

/**
 * Store › Apps › Cart reminders on WhatsApp / by email (ROADMAP.md F-158): when
 * reminders go out, the limits with the most they can cost, and the last 30
 * days. One screen for both apps. While Tallaby has the app off, everything is
 * read-only with a "Coming soon" note.
 */
export function CartRemindersApp({
  channel,
  storeId,
  storeName,
  live,
  installed,
  readOnly,
  initial,
  results,
  resultsDays,
  walletPiastres,
}: {
  channel: CartReminderChannel;
  storeId: string;
  storeName: string;
  /** Tallaby turned the app on (Admin). */
  live: boolean;
  installed: boolean;
  readOnly: boolean;
  initial: CartReminderSettings;
  results: CartReminderResults;
  resultsDays: number;
  /** The wallet's balance; null when unknown. */
  walletPiastres: number | null;
}) {
  const t = useTranslations("cartReminders");
  const locale = useLocale();
  const id = useId();
  const priceLabel = useAppPriceLabel();
  const install = useInstallApp(storeId);
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(() => toDraft(initial));
  const [pending, startTransition] = useTransition();

  const disabled = pending || readOnly || !live;
  const settings = parse(draft);
  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(saved));
  const change = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }));
  const money = (messages: number) => formatPiastres(cartReminderCostPiastres(messages), locale);
  const number = (value: number) => formatNumber(value, locale);
  const dailyOk = inRange(draft.dailyLimit, CART_REMINDER_DAILY_LIMIT_MAX);
  const totalOk = !draft.totalOn || inRange(draft.totalLimit, CART_REMINDER_TOTAL_LIMIT_MAX);
  const times = { hours: Number(draft.delayHours), count: Number(draft.maxPerCart) };
  const totalReached = saved.totalLimit !== null && results.total >= saved.totalLimit;
  const walletEmpty = walletPiastres !== null && walletPiastres < CART_REMINDER_PRICE_PIASTRES;

  const save = () =>
    startTransition(async () => {
      if (!settings) return;
      const result = await saveCartReminders(storeId, channel, settings);
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      setSaved(settings);
      setDraft(toDraft(settings));
      toast.success(t("saved"));
    });

  return (
    <>
      {!live && (
        <Note tone="amber" icon={Clock}>
          <b className="block text-(--s-ink)">{t("comingSoon.title")}</b>
          {t("comingSoon.body")}
        </Note>
      )}
      {readOnly && live && <Note tone="amber">{t("readOnly")}</Note>}

      {live && !installed && (
        <SellerCard className="flex flex-wrap items-center gap-4 px-6 py-5 max-[720px]:px-4">
          <div className="min-w-0 flex-1 basis-60">
            <div className="flex flex-wrap items-center gap-2">
              <b className="text-[15px] text-(--s-ink)">{t("notInstalled.title")}</b>
              <Tag tone="info">{priceLabel({ model: "usage", unit: "message", piastres: CART_REMINDER_PRICE_PIASTRES })}</Tag>
            </div>
            <p className="mt-1 text-pretty text-[13px] text-(--s-subtle)">{t(`notInstalled.${channel}`)}</p>
          </div>
          <SellerButton disabled={pending || readOnly || dirty} onClick={() => startTransition(async () => void (await install(CART_REMINDER_APPS[channel])))}>
            {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Download aria-hidden />}
            {t("notInstalled.install")}
          </SellerButton>
        </SellerCard>
      )}

      {live && installed && walletEmpty && (
        <Note tone="amber" icon={Wallet}>
          {t("walletEmpty", { price: money(1) })}{" "}
          <Link href={WALLET_TOP_UP_HREF} className="hover:underline">
            {t("topUp")}
          </Link>
        </Note>
      )}
      {live && installed && totalReached && <Note tone="amber">{t("totalReached", { count: number(saved.totalLimit ?? 0) })}</Note>}

      <SectionCard icon={Clock} title={t("timing.title")} description={t("timing.body")}>
        <FieldRow>
          <Field label={t("timing.delay")} htmlFor={`${id}-delay`}>
            <NativeSelect id={`${id}-delay`} value={draft.delayHours} disabled={disabled} onChange={(event) => change({ delayHours: event.target.value })}>
              {CART_REMINDER_DELAYS.map((hours) => (
                <option key={hours} value={String(hours)}>
                  {t("timing.after", { hours })}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label={t("timing.perCart")}>
            <fieldset disabled={disabled} className="min-w-0 disabled:opacity-60">
              <Segmented
                label={t("timing.perCart")}
                value={draft.maxPerCart}
                onChange={(maxPerCart) => change({ maxPerCart })}
                options={PER_CART.map((value) => ({ value, label: t("timing.times", { count: Number(value) }) }))}
                className="flex h-[46px] items-center [&>button]:h-10 [&>button]:flex-1"
              />
            </fieldset>
          </Field>
        </FieldRow>
        <p className="text-pretty text-[13px] text-(--s-muted)">{times.count === 1 ? t("timing.once", times) : t("timing.repeat", times)}</p>
        <p className="text-pretty text-[12.5px] text-(--s-subtle)">{t("timing.hours", { start: CART_REMINDER_START_HOUR, end: CART_REMINDER_END_HOUR - 12 })}</p>
      </SectionCard>

      <SectionCard icon={Gauge} title={t("limits.title")} description={t(`limits.${channel}`, { price: money(1) })}>
        <FieldRow>
          <Field
            label={t("limits.daily")}
            htmlFor={`${id}-daily`}
            note={dailyOk ? t("limits.dailyCost", { amount: money(Number(draft.dailyLimit)) }) : null}
            error={dailyOk ? null : t("limits.range", { max: number(CART_REMINDER_DAILY_LIMIT_MAX) })}
          >
            <TextInput
              id={`${id}-daily`}
              inputMode="numeric"
              value={draft.dailyLimit}
              disabled={disabled}
              aria-invalid={!dailyOk}
              onChange={(event) => change({ dailyLimit: onlyDigits(event.target.value) })}
            />
          </Field>
          <Field
            label={t("limits.total")}
            htmlFor={draft.totalOn ? `${id}-total` : undefined}
            hint={
              <Toggle
                aria-label={t("limits.total")}
                checked={draft.totalOn}
                disabled={disabled}
                onCheckedChange={(totalOn) => change({ totalOn, totalLimit: totalOn ? draft.totalLimit || String(results.total + 100) : draft.totalLimit })}
              />
            }
            note={!draft.totalOn ? t("limits.noTotal") : totalOk ? t("limits.totalCost", { amount: money(Number(draft.totalLimit)), count: results.total }) : null}
            error={totalOk ? null : t("limits.range", { max: number(CART_REMINDER_TOTAL_LIMIT_MAX) })}
          >
            {draft.totalOn && (
              <TextInput
                id={`${id}-total`}
                inputMode="numeric"
                value={draft.totalLimit}
                disabled={disabled}
                aria-invalid={!totalOk}
                onChange={(event) => change({ totalLimit: onlyDigits(event.target.value) })}
              />
            )}
          </Field>
        </FieldRow>
      </SectionCard>

      <section aria-label={t("results.title", { days: resultsDays })} className="flex flex-col gap-2">
        <h2 className="px-1 text-[13px] font-semibold text-(--s-muted)">{t("results.title", { days: resultsDays })}</h2>
        <StatStrip>
          <StatItem icon={Send} tone="info" label={t("results.sent")} value={number(results.sent)} />
          <StatItem icon={ShoppingBag} tone="success" label={t("results.orders")} value={number(results.orders)} />
          <StatItem icon={Wallet} tone="accent" label={t("results.spent")} value={formatPiastres(results.spentPiastres, locale)} />
          <StatItem icon={Clock} tone="neutral" label={t("results.today")} value={number(results.today)} note={t("results.ofLimit", { count: number(saved.dailyLimit) })} />
        </StatStrip>
        <p className="px-1 text-pretty text-xs text-(--s-faint)">{t("results.note")}</p>
      </section>

      <SectionCard icon={channel === "whatsapp" ? WhatsAppIcon : MessageCircle} title={t("message.title")} description={t(`message.${channel}`)}>
        {channel === "whatsapp" && <MessagePreview event={CART_REMINDER_EVENT} storeName={storeName} />}
        <ul className="flex list-disc flex-col gap-1.5 ps-5 text-[13px] text-(--s-muted)">
          <li>{t(`rules.${channel}`)}</li>
          <li>{t("rules.stop")}</li>
          <li>{t("rules.person", { count: CART_REMINDER_PER_PERSON, days: CART_REMINDER_PER_PERSON_DAYS })}</li>
        </ul>
      </SectionCard>

      {!readOnly && live && (
        <SaveBar dirty={dirty} saving={pending} saveDisabled={!settings} onSave={save} onDiscard={() => setDraft(toDraft(saved))} />
      )}
    </>
  );
}
