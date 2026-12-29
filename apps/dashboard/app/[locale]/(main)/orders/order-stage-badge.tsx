import { useTranslations } from "next-intl";
import { StatusBadge, type BadgeTone } from "@/components/seller-ui";
import type { SellerOrderStage } from "./order-flow.lib";
import { orderWord } from "./pickup-words.lib";

/** Same tones as the delivery workspace's shipment badges. */
const STAGE_TONE: Record<SellerOrderStage, BadgeTone> = {
  awaiting_payment: "muted",
  awaiting_deposit: "warning",
  new: "warning",
  to_ship: "info",
  out_for_delivery: "info",
  failed: "danger",
  delivered: "success",
  returned: "warning",
  cancelled: "muted",
  refund: "warning",
};

export function OrderStageBadge({ stage, pickup, className }: { stage: SellerOrderStage; pickup?: boolean; className?: string }) {
  const t = useTranslations("orders.stage");
  return (
    <StatusBadge tone={STAGE_TONE[stage]} className={className}>
      {orderWord(t, pickup, stage)}
    </StatusBadge>
  );
}
