"use client";

import { useTranslations } from "next-intl";
import { ORDER_EMAILS_APP, ORDER_STATUS_EMAILS, type OrderMessageSettings } from "@workspace/lib/order-messages";
import { OrderMessageSwitches } from "./order-message-switches.client";

/** Store › Apps › Email customer order notifications (ROADMAP.md F-127). */
export function OrderEmailsApp({ storeId, readOnly, initial }: { storeId: string; readOnly: boolean; initial: OrderMessageSettings }) {
  const t = useTranslations("orderMessages.emails");
  return (
    <OrderMessageSwitches
      app={ORDER_EMAILS_APP}
      storeId={storeId}
      initial={initial}
      readOnly={readOnly}
      statuses={ORDER_STATUS_EMAILS.map((email) => ({ key: email, label: t(`${email}.label`), description: t(`${email}.description`) }))}
    />
  );
}
