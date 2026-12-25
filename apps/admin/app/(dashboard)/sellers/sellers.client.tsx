"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { updateSellerStatus } from "./sellers.server";
import { exportSellers } from "./sellers-export.server";
import { SELLER_EXPORT_SCOPE_OPTIONS, type SellerExportScope } from "./sellers-export.lib";
import type { Seller, SellerRowAction, SellerStatus } from "./sellers.types";
import { DataTable, number } from "@/components/admin-ui";
import { getSellersColumns, sellersFilters } from "./_components/table-columns";
import { SELLERS_DEFAULT_SORT } from "./sellers.params";

const ACTION_STATUS: Record<SellerRowAction, SellerStatus> = {
  approve: "approved",
  suspend: "suspended",
  reactivate: "approved",
};

/** Saves a base64 .xlsx returned by a server action. */
function downloadWorkbook(base64: string, fileName: string) {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  const blob = new Blob([bytes], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(href);
}

/** Export menu: the table filters and search apply, plus a website scope. */
const SellersExportMenu = () => {
  const searchParams = useSearchParams();
  const [exporting, setExporting] = useState(false);
  const hasFilters = [...searchParams.keys()].some(
    (key) => !["page", "pageSize", "sort"].includes(key)
  );

  const handleExport = async (scope: SellerExportScope) => {
    setExporting(true);
    try {
      const params: Record<string, string> = {};
      searchParams.forEach((value, key) => {
        params[key] = value;
      });
      const result = await exportSellers(params, scope);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      downloadWorkbook(result.base64, result.fileName);
      toast.success(
        `Exported ${number(result.sellerCount)} sellers (${number(result.rowCount)} rows). Open it in Google Sheets with File › Import.`
      );
    } catch (error) {
      console.error("Error exporting sellers:", error);
      toast.error("Failed to export sellers");
    } finally {
      setExporting(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={exporting}>
          {exporting ? (
            <Loader2 className="animate-spin" aria-hidden />
          ) : (
            <Download aria-hidden />
          )}
          Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
          {hasFilters
            ? "Spreadsheet (.xlsx), with the table filters and search"
            : "Spreadsheet (.xlsx), one row per store"}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {SELLER_EXPORT_SCOPE_OPTIONS.map((option) => (
          <DropdownMenuItem
            key={option.value}
            onSelect={() => void handleExport(option.value)}
            className="flex-col items-start gap-0"
          >
            <span>{option.label}</span>
            <span className="text-xs text-muted-foreground">{option.description}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export function SellersActions() {
  return <SellersExportMenu />;
}

export function SellersTable({ sellers, totalCount }: { sellers: Seller[]; totalCount: number }) {
  const router = useRouter();
  const [isUpdating, startTransition] = useTransition();
  const [toSuspend, setToSuspend] = useState<Seller | null>(null);

  const setStatus = useCallback(
    (seller: Seller, action: SellerRowAction) =>
      startTransition(async () => {
        try {
          const result = await updateSellerStatus(seller.id, ACTION_STATUS[action]);
          if (result.success) {
            toast.success(result.message);
            setToSuspend(null);
            router.refresh();
          } else {
            toast.error(result.error || "Failed to update seller status");
          }
        } catch (error) {
          console.error("Error updating seller status:", error);
          toast.error("Something went wrong");
        }
      }),
    [router],
  );

  const columns = useMemo(
    () => getSellersColumns((seller, action) => (action === "suspend" ? setToSuspend(seller) : setStatus(seller, action))),
    [setStatus],
  );

  return (
    <>
      <DataTable
        columns={columns}
        data={sellers}
        getRowId={(seller) => seller.id}
        filterableColumns={sellersFilters}
        enableRowSelection={false}
        emptyMessage="No sellers match these filters."
        isLoading={isUpdating}
        serverSide={{
          rowCount: totalCount,
          defaultSort: SELLERS_DEFAULT_SORT,
          searchPlaceholder: "Search seller, store, email or phone",
        }}
      />
      <Dialog open={toSuspend !== null} onOpenChange={(open) => !open && setToSuspend(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Suspend <bdi>{toSuspend?.businessName}</bdi>?
            </DialogTitle>
            <DialogDescription>
              Their stores stop showing to shoppers until you reactivate the seller.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToSuspend(null)} disabled={isUpdating}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => toSuspend && setStatus(toSuspend, "suspend")} disabled={isUpdating}>
              Suspend seller
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
