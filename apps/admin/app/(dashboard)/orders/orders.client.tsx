"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Trash2 } from "lucide-react";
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
import { deleteOrders, exportOrders, updateOrderPaymentStatus, updateOrderStatus } from "@/actions/orders";
import { DataTable, statusMeta } from "@/components/admin-ui";
import { getOrdersColumns, getOrdersFilters } from "./_components/table-columns";
import { ordersCsv } from "./orders.lib";
import { ORDERS_DEFAULT_SORT } from "./orders.params";
import type { Order } from "./orders.types";

/** Downloads every order (not only the filtered ones) as CSV. */
export function ExportOrdersButton() {
  const [pending, startTransition] = useTransition();

  const download = () =>
    startTransition(async () => {
      try {
        const result = await exportOrders("csv");
        if (!result.success) {
          toast.error(result.error || "Failed to export orders");
          return;
        }
        const href = URL.createObjectURL(new Blob([ordersCsv(result.data ?? [])], { type: "text/csv" }));
        const link = document.createElement("a");
        link.href = href;
        link.download = `orders-${new Date().toISOString().split("T")[0]}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(href);
        toast.success("Orders exported");
      } catch {
        toast.error("Failed to export orders");
      }
    });

  return (
    <Button variant="outline" size="sm" onClick={download} disabled={pending} title="Every order, not only the filtered ones">
      <Download className="size-4" aria-hidden />
      {pending ? "Exporting…" : "Export all"}
    </Button>
  );
}

interface OrdersTableProps {
  orders: Order[];
  totalCount: number;
  paymentMethods: string[];
}

export function OrdersTable({ orders, totalCount, paymentMethods }: OrdersTableProps) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [deleting, setDeleting] = useState<{ orders: Order[]; clearSelection: () => void } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  /** Both can send the customer a message, so they ask first. */
  const [confirming, setConfirming] = useState<{ order: Order; action: "cancel" | "paid" } | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);

  const refresh = useCallback(() => {
    startRefresh(() => router.refresh());
  }, [router]);

  const handleDelete = async () => {
    if (!deleting) return;
    setIsDeleting(true);
    try {
      const result = await deleteOrders(deleting.orders.map((order) => order.id));
      if (result.success) {
        toast.success(`${result.data.count} ${result.data.count === 1 ? "order" : "orders"} deleted`);
        deleting.clearSelection();
        setDeleting(null);
        refresh();
      } else {
        setDeleteError(result.error);
      }
    } catch {
      setDeleteError("The orders could not be deleted. Try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  const deletingLabel =
    deleting?.orders.length === 1
      ? `order ${deleting.orders[0]!.orderNumber}`
      : `${deleting?.orders.length ?? 0} orders`;

  const changeStatus = useCallback(
    async (orderId: string, status: Order["status"]) => {
      try {
        const result = await updateOrderStatus(orderId, status);
        if (result.success) {
          toast.success(`Order status changed to ${statusMeta("order", status).label}`);
          refresh();
        } else {
          toast.error(result.error || "Failed to update order status");
        }
      } catch {
        toast.error("Failed to update order status");
      }
    },
    [refresh]
  );

  const markPaid = useCallback(
    async (orderId: string) => {
      try {
        const result = await updateOrderPaymentStatus(orderId, "paid");
        if (result.success) {
          toast.success("Payment marked as paid");
          refresh();
        } else {
          toast.error(result.error || "Failed to update payment status");
        }
      } catch {
        toast.error("Failed to update payment status");
      }
    },
    [refresh]
  );

  const handleConfirm = async () => {
    if (!confirming) return;
    setIsConfirming(true);
    if (confirming.action === "cancel") await changeStatus(confirming.order.id, "cancelled");
    else await markPaid(confirming.order.id);
    setIsConfirming(false);
    setConfirming(null);
  };

  const columns = useMemo(
    () =>
      getOrdersColumns({
        onStatusChange: (order, status) =>
          status === "cancelled" ? setConfirming({ order, action: "cancel" }) : changeStatus(order.id, status),
        onMarkPaid: (order) => setConfirming({ order, action: "paid" }),
      }),
    [changeStatus]
  );
  const filters = useMemo(() => getOrdersFilters(paymentMethods), [paymentMethods]);

  return (
    <>
      <DataTable
        columns={columns}
        data={orders}
        getRowId={(order) => order.id}
        filterableColumns={filters}
        emptyMessage="No orders match these filters."
        isLoading={isRefreshing}
        serverSide={{
          rowCount: totalCount,
          defaultSort: ORDERS_DEFAULT_SORT,
          searchPlaceholder: "Order number, name or phone",
        }}
        bulkActions={(selected, clearSelection) => (
          <Button
            variant="destructive"
            size="sm"
            onClick={() => {
              setDeleteError(null);
              setDeleting({ orders: selected, clearSelection });
            }}
          >
            <Trash2 className="size-4" aria-hidden />
            Delete selected
          </Button>
        )}
      />

      <AlertDialog open={Boolean(deleting)} onOpenChange={(open) => !open && !isDeleting && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{deleteError ? "No orders were deleted" : `Delete ${deletingLabel}?`}</AlertDialogTitle>
            <AlertDialogDescription className="max-h-60 overflow-y-auto whitespace-pre-line [overflow-wrap:anywhere]">
              {deleteError ??
                "This can't be undone. Only cancelled or test orders with no payment, refund or wallet record can be deleted. If one of them can't be, none are."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>{deleteError ? "Close" : "Keep"}</AlertDialogCancel>
            {!deleteError && (
              <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
                {isDeleting ? "Deleting…" : "Delete"}
              </Button>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={Boolean(confirming)} onOpenChange={(open) => !open && !isConfirming && setConfirming(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirming?.action === "cancel" ? "Cancel" : "Mark"} order {confirming?.order.orderNumber}
              {confirming?.action === "cancel" ? "?" : " as paid?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirming?.action === "cancel"
                ? "The customer and the seller may get a message about it."
                : "If it has digital products, the customer gets their download links by email now."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isConfirming}>Back</AlertDialogCancel>
            <Button
              variant={confirming?.action === "cancel" ? "destructive" : "default"}
              onClick={handleConfirm}
              disabled={isConfirming}
            >
              {confirming?.action === "cancel" ? "Cancel order" : "Mark as paid"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
