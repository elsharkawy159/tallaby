import { useTranslations } from "next-intl";
import { Scale } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Note } from "@/components/seller-ui";
import { formatRuleNumber } from "./rule-sentence.lib";

/**
 * "N products have no weight" (ROADMAP.md F-150e, spec §5.6): they count as
 * the store's default weight until the seller adds one. Links to the products
 * list's No weight tab, which has the bulk "Set weight" action. Server or client.
 */
export function NoWeightNotice({ storeId, count, defaultWeightGrams }: { storeId: string; count: number; defaultWeightGrams: number }) {
  const t = useTranslations("storeShippingRules.noWeight");
  if (count <= 0) return null;
  return (
    <Note tone="amber" icon={Scale}>
      <b className="block font-bold">{t("title", { count })}</b>
      {t("body", { weight: formatRuleNumber(defaultWeightGrams / 1000) })}{" "}
      <Link href={`/stores/${storeId}/products?tab=noWeight`} className="underline-offset-2 hover:underline">
        {t("link")}
      </Link>
    </Note>
  );
}
