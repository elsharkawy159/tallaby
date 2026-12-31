import { useTranslations } from "next-intl";
import type { PlanId } from "@workspace/lib/plans";
import { Tag, type BadgeTone } from "@/components/seller-ui";
import { cn } from "@/lib/utils";

const TONES: Record<PlanId, BadgeTone> = { free: "muted", basic: "warning", pro: "info" };

/** The seller's plan as a small pill: Free, Plus (stored as `basic`) or Pro. */
export function PlanBadge({ plan, className }: { plan: PlanId; className?: string }) {
  const t = useTranslations("planNames");
  return (
    <Tag tone={TONES[plan]} className={cn("px-2.5 uppercase", className)}>
      {t(plan)}
    </Tag>
  );
}
