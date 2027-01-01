import { ArrowLeftRight, Flag, Store, UserPlus, Wallet, type LucideIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cairoMonth, type KpiKey, type OwnMonth } from "@workspace/lib/sales";
import { creditWaitingDays, getOwnMonth } from "@workspace/lib/sales/server";
import { Card, IconTile, Note, SectionCard } from "@/components/ui";
import { formatEgp, formatNumber, formatPercent } from "@/lib/i18n/format.lib";
import { bonusLines, hasTarget, leftTo, nextStep } from "./performance.lib";

const ICONS: Record<KpiKey, LucideIcon> = { registered: UserPlus, paying: Store };

/** An employee's month so far: both counts against their targets, what to work for next, the bonus, and who went on to pay. Nothing before they start. */
export async function ThisMonth({ userId }: { userId: string }) {
  const [t, locale, answer, days] = await Promise.all([getTranslations("team.performance"), getLocale(), getOwnMonth(userId, cairoMonth(new Date())), creditWaitingDays()]);
  if (!answer.ok) return null;
  const { month } = answer;
  const { money, share } = month;
  const step = nextStep(month, t, locale);
  return (
    <>
      <section aria-label={t("month.title")} className="flex flex-col gap-3">
        <h2 className="text-(length:--s-fs-section) leading-normal font-bold text-(--s-ink)">{t("month.title")}</h2>
        <div className="grid grid-cols-2 gap-3.5 max-[600px]:gap-2.5">
          <Progress of="registered" month={month} />
          <Progress of="paying" month={month} />
        </div>
        {step ? <Note tone="info" icon={Flag}>{step}</Note> : <Note tone="amber">{t("notSet")}</Note>}
        {share.prorated && <Note>{t("share", { days: formatNumber(share.days, locale), of: formatNumber(share.of, locale) })}</Note>}
      </section>
      {money && hasTarget(month) && (
        <SectionCard icon={Wallet} title={t("money.title")}>
          <dl className="m-0 flex flex-wrap gap-x-10 gap-y-3">
            <Amount label={t("money.approved")} value={formatEgp(money.approved, locale)} />
            <Amount label={t("money.waiting")} value={formatEgp(money.pending, locale)} />
          </dl>
          <p className="m-0 text-[13px] leading-[1.7] text-pretty text-(--s-muted)">{t("money.why", { days })}</p>
          <details className="text-[13px]">
            <summary className="w-fit cursor-pointer py-1 font-semibold text-(--s-link) max-[600px]:py-2.5">{t("details.now")}</summary>
            <ul className="m-0 mt-1 flex list-none flex-col gap-1 p-0 leading-[1.7] text-(--s-text)">
              {bonusLines(month, t, locale).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </details>
        </SectionCard>
      )}
      <Conversion month={month} />
    </>
  );
}

async function Progress({ of: key, month }: { of: KpiKey; month: OwnMonth }) {
  const [t, locale] = await Promise.all([getTranslations("team.performance"), getLocale()]);
  const { done, pending, target } = month[key];
  const left = leftTo(month[key]);
  const number = (value: number) => formatNumber(value, locale);
  return (
    <Card className="flex flex-col gap-2 p-(--s-pad-card) max-[600px]:p-3.5">
      <h3 className="m-0 flex items-center justify-between gap-2 text-[13px] font-semibold text-(--s-muted)">
        {t(`kpi.${key}`)}
        <IconTile icon={ICONS[key]} className="max-[400px]:hidden" />
      </h3>
      <p className="m-0 text-(length:--s-fs-kpi) leading-[1.3] font-bold text-(--s-ink)">{target === null ? number(done) : t("of", { done: number(done), target: number(target) })}</p>
      {target !== null && (
        <div aria-hidden className="h-2 overflow-hidden rounded-full bg-(--s-fill)">
          <i className="block h-full rounded-full bg-(--s-series-1)" style={{ width: `${Math.min(100, (done / target) * 100)}%` }} />
        </div>
      )}
      <p className="m-0 text-xs text-(--s-subtle)">{target === null ? t("noTarget") : left === 0 ? t("reached") : t("left", { left: number(left) })}</p>
      {pending > 0 && <p className="m-0 text-xs text-(--s-subtle)">{t("waitingCount", { waiting: number(pending) })}</p>}
    </Card>
  );
}

const Amount = ({ label, value }: { label: string; value: string }) => (
  <div className="flex flex-col">
    <dt className="text-[13px] text-(--s-muted)">{label}</dt>
    <dd className="m-0 text-(length:--s-fs-kpi) leading-[1.3] font-bold text-(--s-ink)">{value}</dd>
  </div>
);

async function Conversion({ month: { registered, paying, cohort } }: { month: OwnMonth }) {
  const [t, locale] = await Promise.all([getTranslations("team.performance"), getLocale()]);
  const number = (value: number) => formatNumber(value, locale);
  const share = (part: number, whole: number) => formatPercent(whole > 0 ? part / whole : null, locale);
  return (
    <SectionCard icon={ArrowLeftRight} title={t("conversion.title")} description={t("conversion.body")}>
      <dl className="m-0 grid grid-cols-2 gap-x-8 gap-y-4 max-[720px]:grid-cols-1">
        <Share label={t("conversion.month")} value={share(paying.done, registered.done)} note={paying.done + registered.done > 0 ? t("conversion.monthNote", { paid: number(paying.done), registered: number(registered.done) }) : t("conversion.none")} />
        <Share label={t("conversion.cohort")} value={share(cohort.paidSince, cohort.registered)} note={cohort.registered > 0 ? t("of", { done: number(cohort.paidSince), target: number(cohort.registered) }) : t("conversion.none")} />
      </dl>
    </SectionCard>
  );
}

const Share = ({ label, value, note }: { label: string; value: string; note: string }) => (
  <div className="flex flex-col gap-0.5">
    <dt className="text-[13px] text-(--s-muted)">{label}</dt>
    <dd className="m-0 text-(length:--s-fs-kpi) leading-[1.3] font-bold text-(--s-ink)">{value}</dd>
    <dd className="m-0 text-xs leading-[1.7] text-pretty text-(--s-subtle)">{note}</dd>
  </div>
);
