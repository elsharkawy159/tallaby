import { ChevronLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { SellerButton } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";
import { marketingToolsHref, trackingHref } from "../apps/app-home.lib";

const LISTS = {
  tools: { href: marketingToolsHref, label: "marketingTools" },
  tracking: { href: trackingHref, label: "tracking" },
} as const;

/** The header button of a tool's page, back to the list it belongs to. */
export function BackToList({ storeId, list }: { storeId: string; list: keyof typeof LISTS }) {
  const t = useTranslations("nav");
  return (
    <SellerButton asChild variant="outline">
      <Link href={LISTS[list].href(storeId)}>
        <ChevronLeft className="rtl:rotate-180" aria-hidden />
        {t(LISTS[list].label)}
      </Link>
    </SellerButton>
  );
}
