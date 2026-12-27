import type { ReactNode } from "react";
import { Check } from "lucide-react";
import type { getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { Reveal } from "@/components/marketing/site/reveal.client";
import { formatNumber } from "@/lib/marketing/pricing.lib";
import { type PlanCardId, planCardLimits } from "./plan-cards.lib";

/** One line of a plan's checkmark list. */
export type PlanLine = { id: string; node: ReactNode };

type Translator = Awaited<ReturnType<typeof getTranslations>>;

/** A message with <b>…</b> around the part that differs between the plans: only that part is bold. */
export function planLine(t: Translator, key: string, values: Record<string, string | number> = {}): PlanLine {
  return {
    id: key + JSON.stringify(values),
    node: t.rich(key as never, { ...values, b: (chunks: ReactNode) => <strong className="font-bold">{chunks}</strong> } as never),
  };
}

/** The plan's limits as plain sentences, straight from the plans module. `t` reads `pricing.plans`. */
export function planLimitLines(t: Translator, plan: PlanCardId): Record<"stores" | "languages" | "staff" | "emails", PlanLine> {
  const limits = planCardLimits(plan);
  return {
    stores: planLine(t, "featureStoresCount", { n: limits.stores }),
    languages: limits.storeLanguages === null ? planLine(t, "featureLanguagesUnlimited") : planLine(t, "featureLanguagesCount", { n: limits.storeLanguages }),
    staff: planLine(t, "featureStaffCount", { n: limits.staff }),
    emails: planLine(t, "featureEmailsCount", { count: formatNumber(limits.emailsMonthly) }),
  };
}

/** The checkmark list. Bold = what differs between the plans. `inverted` on the dark teal card. */
export function PlanLines({ items, inverted = false, className }: { items: PlanLine[]; inverted?: boolean; className?: string }) {
  return (
    <ul className={cn("m-0 mt-1 flex list-none flex-col gap-2.5 p-0 text-[15px]", inverted ? "text-white/90" : "text-ink-700", className)}>
      {items.map((item) => (
        <li key={item.id} className={cn("flex items-start gap-2.5", inverted ? "[&_strong]:text-white" : "[&_strong]:text-ink-900")}>
          <Check className={cn("mt-1 size-[18px] flex-none", inverted ? "text-amber-500" : "text-ok")} aria-hidden />
          <span>{item.node}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * One plan card (home, /pricing and /subscription). The featured one is dark teal with a ribbon.
 * From 1001 px its rows line up with the cards beside it, so the parent is a grid.
 */
export function PlanCard({
  reveal,
  featured,
  ribbon,
  name,
  tagline,
  price,
  cta,
  items,
}: {
  /** Fade in on scroll. Off above the fold, where it would delay the page's LCP. */
  reveal: boolean;
  featured: boolean;
  /** Shown on the featured card only. */
  ribbon?: string;
  name: string;
  tagline: string;
  price: ReactNode;
  cta: ReactNode;
  items: PlanLine[];
}) {
  const Card = reveal ? Reveal : "article";
  return (
    <Card
      {...(reveal ? { as: "article" } : {})}
      className={cn(
        "relative flex flex-col gap-3.5 rounded-card border p-6 min-[641px]:rounded-card-lg min-[641px]:p-8 min-[1001px]:row-span-5 min-[1001px]:grid min-[1001px]:grid-rows-subgrid min-[1001px]:p-7",
        featured ? "border-teal-900 bg-teal-900 text-white shadow-raise" : "border-line bg-surface shadow-soft",
      )}
    >
      {/* One child: Reveal passes its children on as a prop array, which made React ask for keys. */}
      <>
        {featured ? (
          <span className="absolute -top-[17px] start-7 max-w-[calc(100%-56px)] rounded-full bg-amber-600 px-[18px] py-[3px] text-sm font-bold text-teal-900">
            {ribbon}
          </span>
        ) : null}
        <div>
          <h3 className={cn("text-[22px] font-bold", featured ? "text-white" : "text-ink-900", "font-latin")}>{name}</h3>
          <p className={cn("text-sm", featured ? "text-white/75" : "text-ink-500")}>{tagline}</p>
        </div>
        {price}
        {cta}
        <PlanLines items={items} inverted={featured} />
      </>
    </Card>
  );
}
