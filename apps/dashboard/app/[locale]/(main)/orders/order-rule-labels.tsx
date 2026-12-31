import { Tag } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import type { SellerOrderRow } from "./orders.types";

/** The labels of the seller's own rules this order matches (Apps › Order rules, F-212). */
export function OrderRuleLabels({ order, className }: { order: SellerOrderRow; className?: string }) {
  if (!order.ruleLabels?.length) return null;
  return (
    <span className={cn("flex flex-wrap gap-1", className)}>
      {order.ruleLabels.map(({ label, tone }, index) => (
        <Tag key={index} tone={tone}>{label}</Tag>
      ))}
    </span>
  );
}
