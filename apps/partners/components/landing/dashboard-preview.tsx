import { getLocale, getTranslations } from "next-intl/server";
import { DEFAULT_PARTNER_TERMS } from "@workspace/lib/partners";
import { StatusBadge, type BadgeTone } from "@/components/ui";
import { calculatorPlans } from "@/lib/calculator.lib";
import { formatEgp, formatNumber } from "@/lib/i18n/format.lib";
import { exampleDashboard } from "@/lib/landing.lib";

const MERCHANTS = [
  { key: "first", stage: "active", tone: "success" },
  { key: "second", stage: "on_trial", tone: "info" },
  { key: "third", stage: "trial_ended", tone: "warning" },
] as const satisfies { key: string; stage: string; tone: BadgeTone }[];

/** What the dashboard looks like, with the dashboard's own words and example numbers. */
export async function DashboardPreview() {
  const [t, tOverview, tStages, locale] = await Promise.all([getTranslations("landing.dashboard"), getTranslations("overview"), getTranslations("stages"), getLocale()]);
  const example = exampleDashboard(calculatorPlans()[0]!.price, DEFAULT_PARTNER_TERMS);
  const highest = Math.max(...example.months);
  const numbers = [
    { label: tOverview("numbers.signUps"), value: formatNumber(example.signUps, locale) },
    { label: tOverview("numbers.active"), value: formatNumber(example.active, locale) },
    { label: tOverview("numbers.earned"), value: formatEgp(example.earned, locale) },
    { label: tOverview("numbers.available"), value: formatEgp(example.available, locale) },
  ];
  return (
    <figure className="m-0 min-w-0">
      <div className="overflow-hidden rounded-[24px] border border-(--s-line) bg-(--s-surface) shadow-(--s-shadow-hover)">
        <dl className="m-0 grid grid-cols-2 border-b border-(--s-line)">
          {numbers.map(({ label, value }, index) => (
            <div key={label} className={`min-w-0 p-[clamp(14px,2vw,22px)] ${index % 2 ? "border-s border-(--s-line)" : ""} ${index > 1 ? "border-t border-(--s-line)" : ""}`}>
              <dt className="text-[13px] text-(--s-muted)">{label}</dt>
              <dd className="m-0 text-[clamp(17px,2.2vw,24px)] leading-[1.5] font-bold whitespace-nowrap text-(--s-ink)">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="p-[clamp(14px,2vw,22px)]">
          <p className="text-[14px] font-bold text-(--s-ink)">{tOverview("earnings.title")}</p>
          <div aria-hidden className="mt-4 flex h-24 items-end gap-2.5 border-b border-(--s-line)">
            {example.months.map((amount, month) => (
              <span key={month} style={{ height: `${(amount / highest) * 100}%` }} className="flex-1 rounded-t-[6px] bg-(--s-primary)" />
            ))}
          </div>
        </div>
        <ul className="m-0 list-none border-t border-(--s-line) p-0 px-[clamp(14px,2vw,22px)]">
          {MERCHANTS.map(({ key, stage, tone }) => (
            <li key={key} className="flex items-center justify-between gap-3 border-b border-(--s-line-soft) py-3 text-[14px] font-semibold text-(--s-body) last:border-0">
              {t(`names.${key}`)}
              <StatusBadge tone={tone}>{tStages(stage)}</StatusBadge>
            </li>
          ))}
        </ul>
      </div>
      <figcaption className="mt-3 text-[12.5px] text-(--s-subtle)">{t("example")}</figcaption>
    </figure>
  );
}
