import { useTranslations } from "next-intl";
import type { OfferSwitch } from "@workspace/lib/stores/offer-switches";
import { Note } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";
import { marketingToolsHref } from "../../apps/app-home.lib";

/** On the page where these offers are set, while their Marketing tools switch is off: they are saved but not applied. */
export function OfferOffNote({ storeId, tool }: { storeId: string; tool: OfferSwitch }) {
  const t = useTranslations("marketingTools");
  return (
    <Note tone="amber">
      {t.rich("offNote", {
        name: t(`tools.${tool}.name`),
        link: (chunks) => (
          <Link href={marketingToolsHref(storeId)} className="font-semibold underline">
            {chunks}
          </Link>
        ),
      })}
    </Note>
  );
}
