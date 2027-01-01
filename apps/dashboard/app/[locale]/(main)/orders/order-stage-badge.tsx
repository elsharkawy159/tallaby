import { useTranslations } from "next-intl";
import { StatusBadge, type BadgeTone } from "@/components/seller-ui";
import { shownOrderStage, type SellerOrderStage } from "./order-flow.lib";
import type { SellerOrderRow } from "./orders.types";
import { orderWord } from "./pickup-words.lib";

/** Same tones as the delivery workspace's shipment badges. */
const STAGE_TONE: Record<SellerOrderStage | "confirmed", BadgeTone> = {
  awaiting_payment: "muted",
  awaiting_deposit: "warning",
  new: "warning",
  confirmed: "info",
  to_ship: "info",
  out_for_delivery: "info",
  failed: "danger",
  delivered: "success",
  returned: "warning",
  cancelled: "muted",
  refund: "warning",
};

export function OrderStageBadge({ order, className }: { order: Pick<SellerOrderRow, "flow" | "isDigitalOnly" | "paymentStatus" | "pickup">; className?: string }) {
  const t = useTranslations("orders.stage");
  const stage = shownOrderStage(order);
  return (
    <StatusBadge tone={STAGE_TONE[stage]} className={className}>
      {orderWord(t, order.pickup, stage)}
    </StatusBadge>
  );
}
