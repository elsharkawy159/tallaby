"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog";
import { deleteCoupon, setCouponActive } from "@/actions/coupons";
import { DataTable } from "@/components/admin-ui";
import { COUPONS_DEFAULT_SORT } from "./coupons.params";
import { COUPON_FILTERS, getCouponsColumns } from "./_components/table-columns";
import { CouponFormDialog } from "./_components/coupon-form-dialog";
import type { AdminCoupon } from "./coupons.types";

/** The page's main action, on the Platform tab only. */
export function CreateCouponButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus className="size-4" aria-hidden />
        Create coupon
      </Button>
      <CouponFormDialog
        coupon={null}
        open={open}
        onOpenChange={setOpen}
        onSaved={() => {
          setOpen(false);
          router.refresh();
        }}
      />
    </>
  );
}

export function CouponsTable({ coupons, totalCount }: { coupons: AdminCoupon[]; totalCount: number }) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [editing, setEditing] = useState<AdminCoupon | null>(null);
  const [deleting, setDeleting] = useState<AdminCoupon | null>(null);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());

  const refresh = useCallback(() => {
    startRefresh(() => router.refresh());
  }, [router]);

  const withBusy = useCallback(
    async (couponId: string, task: () => Promise<void>) => {
      setBusyIds((prev) => new Set(prev).add(couponId));
      try {
        await task();
      } finally {
        setBusyIds((prev) => {
          const next = new Set(prev);
          next.delete(couponId);
          return next;
        });
      }
    },
    []
  );

  const handleToggleActive = useCallback(
    (coupon: AdminCoupon) =>
      withBusy(coupon.id, async () => {
        const result = await setCouponActive(coupon.id, !coupon.isActive);
        if (!result.success) {
          toast.error(result.error);
          return;
        }
        toast.success(coupon.isActive ? "Coupon deactivated" : "Coupon activated");
        refresh();
      }),
    [refresh, withBusy]
  );

  const handleDelete = async () => {
    if (!deleting) return;
    const coupon = deleting;
    setDeleting(null);
    await withBusy(coupon.id, async () => {
      const result = await deleteCoupon(coupon.id);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(`Deleted ${coupon.code}`);
      refresh();
    });
  };

  const columns = useMemo(
    () =>
      getCouponsColumns({
        onEdit: setEditing,
        onToggleActive: handleToggleActive,
        onDelete: setDeleting,
        isBusy: (couponId) => busyIds.has(couponId),
      }),
    [busyIds, handleToggleActive]
  );

  return (
    <>
      <DataTable
        columns={columns}
        data={coupons}
        getRowId={(coupon) => coupon.id}
        filterableColumns={COUPON_FILTERS}
        emptyMessage="No coupons match. Create one to offer a discount on every product."
        isLoading={isRefreshing}
        serverSide={{
          rowCount: totalCount,
          defaultSort: COUPONS_DEFAULT_SORT,
          searchPlaceholder: "Code or name",
        }}
      />

      <CouponFormDialog
        coupon={editing}
        open={Boolean(editing)}
        onOpenChange={(open) => !open && setEditing(null)}
        onSaved={() => {
          setEditing(null);
          refresh();
        }}
      />

      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleting?.code}?</AlertDialogTitle>
            <AlertDialogDescription>
              Customers will no longer be able to use this code. This can&apos;t be
              undone. Coupons already used on orders can only be deactivated.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
