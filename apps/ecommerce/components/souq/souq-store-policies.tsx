import { RotateCcwIcon, TruckIcon } from "lucide-react";
import { useTranslations } from "next-intl";

/**
 * Links to the store's own shipping and returns pages (design proposal §7):
 * every store serves `/shipping` and `/returns` (its builder page, or the
 * seller's policy text and contact details, F-46), so Souq links them and
 * never restates them. New tab, with the Souq attribution; `nofollow`, since
 * a store without its own text keeps those pages out of search.
 */
export function SouqStorePolicies({ shippingHref, returnsHref }: { shippingHref: string; returnsHref: string }) {
  const t = useTranslations("souq.product");
  const link = "inline-flex min-h-9 items-center gap-2 text-sm font-medium text-(--souq-ink) underline-offset-2 hover:text-(--souq-brand) hover:underline";
  return (
    <div className="space-y-1 border-t border-(--souq-line) pt-3">
      <p className="text-xs text-(--souq-muted)">{t("policies")}</p>
      <ul>
        <li>
          {/* eslint-disable-next-line react/jsx-no-target-blank -- noopener without noreferrer: the store sees Souq as the referrer */}
          <a href={shippingHref} target="_blank" rel="nofollow noopener" className={link}>
            <TruckIcon className="size-4 text-(--souq-muted)" aria-hidden />
            {t("shippingPolicy")}
          </a>
        </li>
        <li>
          {/* eslint-disable-next-line react/jsx-no-target-blank -- noopener without noreferrer: the store sees Souq as the referrer */}
          <a href={returnsHref} target="_blank" rel="nofollow noopener" className={link}>
            <RotateCcwIcon className="size-4 text-(--souq-muted)" aria-hidden />
            {t("returnsPolicy")}
          </a>
        </li>
      </ul>
    </div>
  );
}
