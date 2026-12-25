"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { getPendingCartById } from "@/actions/pending-carts";
import { DataTable } from "@/components/admin-ui";
import { CartQuickViewDialog } from "./_components/cart-quick-view-dialog";
import { getPendingCartsColumns, pendingCartsFilters } from "./_components/table-columns";
import { PENDING_CARTS_DEFAULT_SORT } from "./pending-carts.params";
import type { PendingCart } from "./pending-carts.types";

export function PendingCartsTable({ carts, totalCount }: { carts: PendingCart[]; totalCount: number }) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [selectedCart, setSelectedCart] = useState<PendingCart | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const handleQuickView = useCallback(async (cart: PendingCart) => {
    setSelectedCart(cart);
    setIsLoadingDetail(true);

    try {
      const result = await getPendingCartById(cart.id);
      if (result.success && result.data) {
        setSelectedCart(result.data as PendingCart);
      } else {
        toast.error(result.error || "Failed to load cart details");
      }
    } catch {
      toast.error("Failed to load cart details");
    } finally {
      setIsLoadingDetail(false);
    }
  }, []);

  const handleReminded = useCallback(
    (cartId: string, reminderSentAt: string | null) => {
      setSelectedCart((current) =>
        current?.id === cartId
          ? { ...current, reminderSentAt: reminderSentAt ?? current.reminderSentAt ?? new Date().toISOString() }
          : current
      );
      startRefresh(() => router.refresh());
    },
    [router]
  );

  const columns = useMemo(() => getPendingCartsColumns(handleQuickView), [handleQuickView]);

  return (
    <>
      <DataTable
        columns={columns}
        data={carts}
        getRowId={(cart) => cart.id}
        filterableColumns={pendingCartsFilters}
        enableRowSelection={false}
        emptyMessage="No pending carts match these filters."
        isLoading={isRefreshing}
        serverSide={{
          rowCount: totalCount,
          defaultSort: PENDING_CARTS_DEFAULT_SORT,
          searchPlaceholder: "Customer, store or cart ID",
        }}
      />

      <CartQuickViewDialog
        cart={selectedCart}
        open={!!selectedCart}
        isLoadingItems={isLoadingDetail}
        onOpenChange={() => setSelectedCart(null)}
        onReminded={handleReminded}
      />
    </>
  );
}
