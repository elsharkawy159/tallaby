import { ADMIN_PRODUCT_LABELS, adminNotificationProduct, type NotificationItem } from "@workspace/lib/notifications";
import { Pill } from "@/components/admin-ui/pill";

/** The Tallaby product a notification came from. */
export function ProductBadge({ item }: { item: Pick<NotificationItem, "type" | "data" | "storeId"> }) {
  const product = adminNotificationProduct(item);
  return product && <Pill>{ADMIN_PRODUCT_LABELS[product]}</Pill>;
}
