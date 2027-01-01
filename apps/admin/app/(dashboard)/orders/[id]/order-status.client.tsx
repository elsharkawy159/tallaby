"use client";

import type { ReactNode } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select";
import { Panel, PanelBody, PanelHeader, statusMeta } from "@/components/admin-ui";
import { orderStatusChoices, PAYMENT_STATUSES } from "@/lib/orders/order-status.lib";
import { useOrderChange, type EditablePaymentStatus } from "../_components/use-order-change.client";
import { isAdminEditablePaymentMethod } from "../orders.lib";
import type { Order } from "../orders.types";

/** Changes the order's status and payment status; the ones that reach someone or move money ask first. */
export function OrderStatusPanel({
  order,
}: {
  order: Pick<Order, "id" | "orderNumber" | "status" | "paymentStatus" | "paymentMethod" | "isDigitalOnly">;
}) {
  const { changeStatus, changePaymentStatus, pending, dialog } = useOrderChange();
  const paymentEditable = isAdminEditablePaymentMethod(order.paymentMethod);

  return (
    <Panel>
      <PanelHeader title="Change status" />
      <PanelBody className="gap-4 sm:grid sm:grid-cols-2 xl:flex">
        <Field
          label="Order"
          hint={order.status === "payment_processing" ? "The seller is told about it once it is paid." : undefined}
        >
          <Select value={order.status} onValueChange={(status) => changeStatus(order, status as Order["status"])} disabled={pending}>
            <SelectTrigger aria-label="Order status" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {orderStatusChoices(order).map((status) => (
                <SelectItem key={status} value={status}>
                  {statusMeta("order", status).label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field
          label="Payment"
          hint={
            paymentEditable
              ? "This only records the payment. It doesn't move money."
              : "Can only be changed for online and transfer payments."
          }
        >
          <Select
            value={order.paymentStatus}
            onValueChange={(status) => changePaymentStatus(order, status as EditablePaymentStatus)}
            disabled={pending || !paymentEditable}
          >
            <SelectTrigger aria-label="Payment status" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAYMENT_STATUSES.filter((status) => status !== "collected" || order.paymentStatus === status).map((status) => (
                <SelectItem key={status} value={status} disabled={status === "collected"}>
                  {statusMeta("payment", status).label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </PanelBody>
      {dialog}
    </Panel>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  );
}
