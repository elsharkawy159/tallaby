"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Users } from "lucide-react";
import {
  CAMPAIGN_AUDIENCES,
  CAMPAIGN_SCHEDULE_MAX_DAYS,
  INACTIVE_DAYS_DEFAULT,
  INACTIVE_DAYS_MAX,
  INACTIVE_DAYS_MIN,
  type CampaignAudience,
} from "@workspace/lib/email-campaigns";
import type { AudiencePreview } from "@workspace/lib/email-campaigns/server";
import { Field, OptionCard, OptionCards, SectionCard, Segmented, TextAction, TextInput } from "@/components/seller-ui";
import { formatNumber } from "@/lib/i18n/format";
import { DaysInput } from "../days-input.client";
import { readSchedule, toLocalInputValue, type ScheduleState } from "../email-campaigns.lib";
import { previewAudience } from "../email-campaigns.server";

export type AudienceChoice = { audience: CampaignAudience; inactiveDays: number };

/** How many people the chosen audience holds, counted when the choice settles. */
export function useAudienceCount(storeId: string, { audience: name, inactiveDays }: AudienceChoice) {
  const [audience, setAudience] = useState<AudiencePreview | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(async () => {
      const res = await previewAudience({ storeId, audience: name, inactiveDays }).catch(() => null);
      if (!alive) return;
      setAudience(res?.success ? res.data : null);
      setFailed(!res?.success);
    }, 300);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [storeId, name, inactiveDays, attempt]);

  const retry = () => {
    setFailed(false);
    setAttempt((n) => n + 1);
  };
  return { audience, failed, retry };
}

/** Send now, or at a time the seller picks. */
export function useSendTime() {
  const [mode, setMode] = useState<"now" | "schedule">("now");
  const [at, setAt] = useState("");
  const [schedule, setSchedule] = useState<ScheduleState>("missing");
  const [bounds, setBounds] = useState({ min: "", max: "" });

  const pickMode = (next: "now" | "schedule") => {
    setMode(next);
    if (next === "now") return;
    const now = Date.now();
    setBounds({
      min: toLocalInputValue(new Date(now + 6 * 60_000)),
      max: toLocalInputValue(new Date(now + CAMPAIGN_SCHEDULE_MAX_DAYS * 86_400_000)),
    });
    setSchedule(readSchedule(at, new Date(now)));
  };
  const pickAt = (value: string) => {
    setAt(value);
    setSchedule(readSchedule(value, new Date()));
  };
  const iso = mode === "schedule" && typeof schedule === "object" ? schedule.iso : null;
  return { mode, at, schedule, bounds, iso, pickMode, pickAt };
}

/** Who gets the email, and when. `children`: the save, test and send buttons. */
export function EmailAudienceCard({
  value,
  count,
  when,
  onChange,
  children,
}: {
  value: AudienceChoice;
  count: ReturnType<typeof useAudienceCount>;
  when: ReturnType<typeof useSendTime>;
  onChange: (value: AudienceChoice) => void;
  children: React.ReactNode;
}) {
  const t = useTranslations("emailCampaigns");
  const locale = useLocale();
  return (
    <SectionCard icon={Users} title={t("composer.sendTitle")} description={t("composer.sendDescription")}>
      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="mb-2 text-(length:--s-fs-md) font-bold text-(--s-text)">{t("composer.audience")}</legend>
        <OptionCards>
          {CAMPAIGN_AUDIENCES.map((a) => (
            <OptionCard
              key={a}
              name="campaign-audience"
              value={a}
              title={t(`audience.${a}.label`)}
              description={t(`audience.${a}.body`)}
              checked={value.audience === a}
              onChange={() => onChange({ ...value, audience: a })}
            />
          ))}
        </OptionCards>
        {value.audience === "inactive" && (
          <Field label={t("composer.inactiveDays")} htmlFor="campaign-days">
            <DaysInput
              id="campaign-days"
              value={value.inactiveDays}
              onCommit={(days) => onChange({ ...value, inactiveDays: days })}
              range={{ min: INACTIVE_DAYS_MIN, max: INACTIVE_DAYS_MAX, fallback: INACTIVE_DAYS_DEFAULT }}
            />
          </Field>
        )}
        <p className="flex flex-wrap items-center gap-1.5 text-[13px] text-(--s-muted)" aria-live="polite">
          <Users className="size-4 text-(--s-subtle)" aria-hidden />
          {count.audience
            ? t("composer.recipients", {
                count: count.audience.recipients,
                formatted: formatNumber(count.audience.recipients, locale),
              })
            : count.failed
              ? t("composer.countFailed")
              : t("composer.counting")}
          {count.failed && (
            <TextAction
              type="button"
              className="min-h-(--s-h-md)"
              onClick={count.retry}
            >
              {t("preview.retry")}
            </TextAction>
          )}
          {count.audience && count.audience.overCap > 0 && (
            <span className="text-xs">{t("composer.overCap", { max: formatNumber(count.audience.max, locale) })}</span>
          )}
        </p>
        {count.audience && (count.audience.unsubscribed > 0 || count.audience.noEmail > 0) && (
          <p className="text-xs text-(--s-faint)">
            {t("composer.excluded", {
              unsubscribed: formatNumber(count.audience.unsubscribed, locale),
              noEmail: formatNumber(count.audience.noEmail, locale),
            })}
          </p>
        )}
      </fieldset>

      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="mb-2 text-(length:--s-fs-md) font-bold text-(--s-text)">{t("composer.when")}</legend>
        <Segmented
          className="self-start max-[600px]:w-full"
          value={when.mode}
          onChange={when.pickMode}
          options={[
            { value: "now", label: t("composer.now") },
            { value: "schedule", label: t("composer.schedule") },
          ]}
        />
        {when.mode === "now" && <p className="text-xs text-(--s-faint)">{t("composer.nowHint")}</p>}
        {when.mode === "schedule" && (
          <div className="flex flex-col gap-1">
            <TextInput
              type="datetime-local"
              value={when.at}
              min={when.bounds.min}
              max={when.bounds.max}
              onChange={(e) => when.pickAt(e.target.value)}
              aria-label={t("composer.scheduleAt")}
              aria-invalid={when.schedule === "invalid"}
              className="sm:max-w-xs"
            />
            <p className="text-xs text-(--s-faint)">{t("composer.scheduleHint")}</p>
          </div>
        )}
      </fieldset>
      {children}
    </SectionCard>
  );
}
