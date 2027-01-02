import { getLocale, getTranslations } from "next-intl/server";
import { CHAT_PLANS, type ChatPlanId } from "@workspace/chat-agent";
import { Card } from "@/components/ui";
import { priceText } from "@/lib/price-text.lib";

const number = new Intl.NumberFormat("en");

/** One plan's price and limits, on the first page and where it is paid. */
export async function PlanCard({ id, badge, full, children }: { id: ChatPlanId; badge?: React.ReactNode; /** With every limit, for the landing page. */ full?: boolean; children?: React.ReactNode }) {
  const [t, locale] = await Promise.all([getTranslations("landing"), getLocale()]);
  const plan = CHAT_PLANS[id];
  return (
    <Card className="flex h-full flex-col gap-3 p-(--s-pad-card)">
      <div className="flex min-h-6 items-center justify-between gap-2">
        <h3 className="text-[15px] font-bold text-(--s-ink)">{t(`plans.${id}`)}</h3>
        {badge}
      </div>
      <p className="text-[13.5px] text-(--s-muted)">
        <b className="text-2xl font-bold text-(--s-ink)">{priceText(plan.pricePiastres / 100, "EGP", locale)}</b> {t("month")}
      </p>
      <ul className="flex flex-col gap-1.5 text-[13.5px]">
        <li>{t("replies", { count: number.format(plan.replies) })}</li>
        <li>{t("sites", { count: plan.sites })}</li>
        <li>{t("products", { count: number.format(plan.products) })}</li>
        {full && (
          <>
            <li>{t("answers", { count: number.format(plan.answers) })}</li>
            <li>{t("documents", { count: number.format(plan.documents) })}</li>
            {plan.hideCredit && <li>{t("credit")}</li>}
          </>
        )}
      </ul>
      {children && <div className="mt-auto flex flex-col gap-2 pt-2">{children}</div>}
    </Card>
  );
}
