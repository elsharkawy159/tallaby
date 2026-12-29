"use client";

import { useCan } from "@/lib/auth/can.client";
import { useState } from "react";
import dynamic from "next/dynamic";
import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { SellerButton } from "@/components/seller-ui";
import type { SellerOrderRow } from "../orders.types";

/** The form loads on the first tap: most visits to an order never edit it. */
const OrderEditDialog = dynamic(() => import("./order-edit.client").then((module) => module.OrderEditDialog), { ssr: false });

/** An order the seller can edit: all theirs, and a real sale (`saveOrderEdit` checks it again). */
const canEditOrder = ({ flow, isTest }: SellerOrderRow) => !isTest && (flow.readOnly === null || flow.readOnly === "digital");

export function OrderEditButton({ order }: { order: SellerOrderRow }) {
  const t = useTranslations("orders.edit");
  const [open, setOpen] = useState(false);
  const canManage = useCan()("orders.manage");
  if (!canManage || !canEditOrder(order)) return null;
  return (
    <>
      <SellerButton variant="outline" size="xs" onClick={() => setOpen(true)}>
        <Pencil aria-hidden />
        {t("button")}
      </SellerButton>
      {open && <OrderEditDialog orderId={order.id} orderNumber={order.orderNumber} onClose={() => setOpen(false)} />}
    </>
  );
}
