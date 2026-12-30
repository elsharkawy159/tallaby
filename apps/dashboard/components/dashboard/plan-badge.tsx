import { useTranslations } from "next-intl";
import type { PlanId } from "@workspace/lib/plans";
import { Tag, type BadgeTone } from "@/components/seller-ui";

const TONES: Record<PlanId, BadgeTone> = { free: "muted", basic: "warning", pro: "info" };

/** The seller's plan as a small pill: Free, Plus (stored as `basic`) or Pro. */
export function PlanBadge({ plan }: { plan: PlanId }) {
  const t = useTranslations("planNames");
  return (
    <Tag tone={TONES[plan]} className="px-2.5 uppercase">
      {t(plan)}
    </Tag>
  );
}
