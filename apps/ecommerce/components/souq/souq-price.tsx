import { cn } from "@workspace/ui/lib/utils";
import type { SouqLocale } from "@/lib/souq/souq-links.lib";
import { souqPriceParts } from "@/lib/souq/souq-price.lib";

/**
 * A Souq price: bold amount with a smaller currency word, "950 جنيه" or
 * "EGP 950" (souq-price.lib.ts). No hooks, so server and client components
 * both use it. Colour and size come from `className`.
 */
export function SouqPrice({
  value,
  locale,
  className,
  currencyClassName = "text-[0.7em] font-semibold",
}: {
  value: number;
  locale: SouqLocale;
  className?: string;
  currencyClassName?: string;
}) {
  const { amount, currency, currencyFirst } = souqPriceParts(value, locale);
  const unit = <span className={currencyClassName}>{currency}</span>;
  return (
    <span className={cn("whitespace-nowrap", className)} data-souq-price>
      {currencyFirst ? (
        <>
          {unit} {amount}
        </>
      ) : (
        <>
          {amount} {unit}
        </>
      )}
    </span>
  );
}
