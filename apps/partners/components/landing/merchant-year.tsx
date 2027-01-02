import { getLocale, getTranslations } from "next-intl/server";
import { DEFAULT_PARTNER_TERMS } from "@workspace/lib/partners";
import { calculatorPlans } from "@/lib/calculator.lib";
import { formatEgp, formatRate } from "@/lib/i18n/format.lib";
import { merchantYear } from "@/lib/landing.lib";

/** One merchant's monthly payments, drawn to scale: the amber part of each bar is exactly the partner's rate. */
export async function MerchantYear() {
  const [t, locale] = await Promise.all([getTranslations("landing.year"), getLocale()]);
  const { percent, months } = DEFAULT_PARTNER_TERMS;
  const plan = calculatorPlans()[0]!;
  const { share, total } = merchantYear(plan.price, DEFAULT_PARTNER_TERMS);
  return (
    <figure className="m-0">
      <p className="text-[14px] leading-[1.8] text-(--s-muted)">{t("pays", { plan: plan.name, price: formatEgp(plan.price, locale) })}</p>
      <div aria-hidden className="mt-4 flex h-[clamp(170px,24vw,240px)] gap-[clamp(3px,.6vw,7px)]">
        {Array.from({ length: months }, (_, month) => (
          <div key={month} className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex-1 rounded-[6px] bg-white/10" />
            <span style={{ height: `${percent}%`, animationDelay: `${300 + month * 70}ms` }} className="landing-share rounded-[6px] bg-accent" />
          </div>
        ))}
      </div>
      <div aria-hidden className="mt-2 flex justify-between text-[12.5px] text-(--s-muted)">
        <span>{t("month", { month: 1 })}</span>
        <span>{t("month", { month: months })}</span>
      </div>
      <figcaption className="mt-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <span className="text-[14px] leading-[1.7] text-(--s-muted)">
          {t("share", { rate: formatRate(percent) })}
          <b className="block text-[20px] font-bold text-(--s-ink)">{formatEgp(share, locale)}</b>
        </span>
        <span className="text-[14px] leading-[1.7] text-(--s-muted)">
          {t("total", { months })}
          <b className="block text-[clamp(28px,3.6vw,38px)] leading-[1.3] font-bold text-accent">{formatEgp(total, locale)}</b>
        </span>
      </figcaption>
    </figure>
  );
}
