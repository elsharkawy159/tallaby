import { ADMIN_DEFAULT_REASON, AD_STATUS_TRANSITIONS, type AdRequestStatus } from "@workspace/lib/admin";
import type { AdminAdRequestRow } from "@workspace/lib/admin/server";
import {
  AdminTable,
  ConfirmAction,
  NameLink,
  StatusBadge,
  date,
  isolate,
  money,
  statusMeta,
  time,
  type AdminTableColumn,
} from "@/components/admin-ui";
import { adStatusAction, retryAdRefundAction } from "./ad-requests.server";

const ACTION_LABELS: Record<AdRequestStatus, string> = {
  pending: "",
  approved: "Approve",
  active: "Mark live",
  completed: "Complete",
  rejected: "Reject",
};

/** Ad requests with their allowed next steps (docs/admin-saas.md §3.8). Sorts the rows it is given. */
export function AdRequestsTable({ rows, showSeller = true }: { rows: AdminAdRequestRow[]; showSeller?: boolean }) {
  const columns: AdminTableColumn[] = [
    ...(showSeller ? [{ id: "seller", header: "Seller", sortable: true }] : []),
    { id: "product", header: "Product", sortable: true },
    { id: "package", header: "Package", sortable: true },
    { id: "amount", header: "Amount", sortable: true, descFirst: true, align: "end" },
    { id: "payment", header: "Payment", sortable: true },
    { id: "status", header: "Status", sortable: true },
    { id: "createdAt", header: "Requested", sortable: true, descFirst: true },
    // In view while a narrow screen scrolls the rest.
    { id: "actions", header: "Actions", align: "end", className: "sm:sticky sm:right-0 sm:bg-card" },
  ];
  return (
    <AdminTable
      columns={columns}
      emptyMessage="No ad requests."
      rows={rows.map((row) => ({
        id: row.id,
        sortValues: {
          seller: row.sellerName,
          product: row.productName,
          package: row.packageKey,
          amount: Number(row.amount),
          payment: paymentLabel(row),
          status: statusMeta("ad", row.status).label,
          createdAt: row.createdAt,
        },
        cells: cells(row),
      }))}
    />
  );
}

const byWallet = (row: AdminAdRequestRow) => row.paymentMethod === "wallet";
const paymentLabel = (row: AdminAdRequestRow) => (byWallet(row) ? "Store wallet" : "Vodafone Cash");

function cells(row: AdminAdRequestRow) {
  const wallet = byWallet(row);
  return {
    seller: (
      <div className="min-w-0 sm:max-w-[150px]">
        <NameLink href={`/sellers/${row.sellerId}`} name={row.sellerName ?? "Seller"} className="font-medium" />
      </div>
    ),
    product: (
      <div className="min-w-0 sm:max-w-[160px]">
        <NameLink href={`/products/${row.productId}`} name={row.productName ?? "Product"} />
      </div>
    ),
    package: row.packageKey,
    amount: money(row.amount),
    payment: (
      <>
        {paymentLabel(row)}
        {!wallet && (
          <span className="block text-xs whitespace-normal text-muted-foreground [overflow-wrap:anywhere]" dir="ltr">
            {row.payerPhone}
            {row.transferReference ? ` · ${row.transferReference}` : ""}
          </span>
        )}
        {wallet && row.status === "rejected" && (
          <span className={row.refunded ? "block text-xs text-muted-foreground" : "block text-xs text-destructive-foreground"}>
            {row.refunded ? "Refunded" : "Not refunded"}
          </span>
        )}
      </>
    ),
    status: (
      <>
        <StatusBadge kind="ad" status={row.status} />
        {row.adminNotes && row.adminNotes !== ADMIN_DEFAULT_REASON && (
          <span dir="auto" className="mt-1 block text-left text-xs whitespace-normal text-muted-foreground sm:max-w-[220px]">
            {row.adminNotes}
          </span>
        )}
      </>
    ),
    createdAt: (
      <span className="whitespace-nowrap">
        {date(row.createdAt)}
        <span className="block text-xs text-muted-foreground">{time(row.createdAt)}</span>
      </span>
    ),
    actions: (
      <div className="flex justify-end gap-2">
        {AD_STATUS_TRANSITIONS[row.status].map((next) => (
          <NextStep key={next} row={row} next={next} />
        ))}
        {wallet && row.status === "rejected" && !row.refunded && (
          <ConfirmAction
            label="Retry refund"
            title={`Refund ${money(row.amount)}?`}
            description={`${money(row.amount)} goes back to the store wallet of ${sellerOf(row)}. If it was already refunded, nothing happens.`}
            confirmLabel="Refund"
            confirm
            reasonRequired={false}
            payload={{ requestId: row.id }}
            action={retryAdRefundAction}
          />
        )}
      </div>
    ),
  };
}

const sellerOf = (row: AdminAdRequestRow) => (row.sellerName ? isolate(row.sellerName) : "the seller");

/** One move along the status flow. Rejecting asks first, and says what happens to the money. */
function NextStep({ row, next }: { row: AdminAdRequestRow; next: AdRequestStatus }) {
  const label = ACTION_LABELS[next];
  const payload = { requestId: row.id, status: next };
  if (next !== "rejected") return <ConfirmAction label={label} title={label} payload={payload} action={adStatusAction} />;
  return (
    <ConfirmAction
      label={label}
      title={`Reject this ${money(row.amount)} campaign?`}
      description={
        byWallet(row)
          ? `${sellerOf(row)} paid from the store wallet: ${money(row.amount)} goes back to it automatically.`
          : `${sellerOf(row)} paid ${money(row.amount)} by Vodafone Cash. Nothing is refunded automatically: send it back yourself.`
      }
      confirmLabel="Reject"
      destructive
      confirm
      payload={payload}
      action={adStatusAction}
    />
  );
}
