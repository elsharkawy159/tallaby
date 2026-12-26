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
import { deleteOrders, exportOrders } from "@/actions/orders";
import { DataTable } from "@/components/admin-ui";
import { getOrdersColumns, getOrdersFilters } from "./_components/table-columns";
import { useOrderChange } from "./_components/use-order-change.client";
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

  const { changeStatus, changePaymentStatus, pending: isChanging, dialog: changeDialog } = useOrderChange();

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

  const columns = useMemo(
    () =>
      getOrdersColumns({
        onStatusChange: changeStatus,
        onMarkPaid: (order) => changePaymentStatus(order, "paid"),
      }),
    [changeStatus, changePaymentStatus]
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
        isLoading={isRefreshing || isChanging}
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

      {changeDialog}
    </>
  );
}
