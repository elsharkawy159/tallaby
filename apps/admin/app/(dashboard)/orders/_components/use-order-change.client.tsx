"use client";

import { useCallback, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog";
import { Button } from "@workspace/ui/components/button";
import { updateOrderPaymentStatus, updateOrderStatus } from "@/actions/orders";
import { statusMeta } from "@/components/admin-ui";
import { orderPaymentConfirm, orderStatusConfirm, type OrderConfirm } from "../order-confirm.lib";
import type { Order } from "../orders.types";

type ChangeableOrder = Pick<Order, "id" | "orderNumber">;
/** `updateOrderPaymentStatus` doesn't take "collected". */
export type EditablePaymentStatus = Exclude<Order["paymentStatus"], "collected">;
interface Change {
  run: () => Promise<{ success: boolean; error?: string }>;
  done: string;
  failed: string;
}

/**
 * Changing an order's status or payment status, for the list's row menu and the order page.
 * A change that messages the customer or moves money asks first (order-confirm.lib.ts).
 * Render `dialog` once.
 */
export function useOrderChange() {
  const router = useRouter();
  const [asking, setAsking] = useState<{ confirm: OrderConfirm; change: Change } | null>(null);
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const save = useCallback(
    ({ run, done, failed }: Change) =>
      startTransition(async () => {
        try {
          const result = await run();
          if (result.success) {
            toast.success(done);
            // Still pending until the new status is on screen.
            startTransition(() => router.refresh());
          } else {
            toast.error(result.error || failed);
          }
        } catch {
          toast.error(failed);
        }
        setOpen(false);
      }),
    [router],
  );

  const start = useCallback(
    (confirm: OrderConfirm | null, change: Change) => {
      if (!confirm) return save(change);
      setAsking({ confirm, change });
      setOpen(true);
    },
    [save],
  );

  const changeStatus = useCallback(
    (order: ChangeableOrder, status: Order["status"]) =>
      start(orderStatusConfirm(order.orderNumber, status), {
        run: () => updateOrderStatus(order.id, status),
        done: `Order status changed to ${statusMeta("order", status).label}`,
        failed: "Failed to update order status",
      }),
    [start],
  );

  const changePaymentStatus = useCallback(
    (order: ChangeableOrder, status: EditablePaymentStatus) =>
      start(orderPaymentConfirm(order.orderNumber, status), {
        run: () => updateOrderPaymentStatus(order.id, status),
        done: status === "paid" ? "Payment marked as paid" : `Payment status changed to ${statusMeta("payment", status).label}`,
        failed: "Failed to update payment status",
      }),
    [start],
  );

  const dialog = (
    <AlertDialog open={open} onOpenChange={(next) => !next && !pending && setOpen(false)}>
      {asking && (
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{asking.confirm.title}</AlertDialogTitle>
            <AlertDialogDescription>{asking.confirm.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Back</AlertDialogCancel>
            <Button
              variant={asking.confirm.destructive ? "destructive" : "default"}
              onClick={() => save(asking.change)}
              disabled={pending}
            >
              {pending ? "Saving…" : asking.confirm.confirmLabel}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );

  return { changeStatus, changePaymentStatus, pending, dialog };
}
