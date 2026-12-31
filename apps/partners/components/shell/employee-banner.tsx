import { Info } from "lucide-react";
import { getTranslations } from "next-intl/server";

/** On every partner page of somebody who works at Tallaby now: no new merchant counts for them as a partner meanwhile (sales design §4). */
export async function EmployeeBanner() {
  const t = await getTranslations("team");
  return (
    <div role="status" className="flex items-start gap-2 border-b border-(--s-line) bg-primary-soft px-(--s-pad-page) py-2.5 text-[13px] leading-[1.7] text-primary-ink max-[600px]:px-3">
      <Info aria-hidden className="mt-[3px] size-4 shrink-0" />
      <span className="min-w-0">{t("partnerLinkPaused")}</span>
    </div>
  );
}
