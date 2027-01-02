import type { AdminPayoutRow } from "@workspace/lib/admin/server";
import { AdminTable, NameLink, StatusBadge, dateTime, money, type AdminTableColumn, type ReviewFact } from "@/components/admin-ui";

/** Where a withdrawal goes, in full: only for an admin who may pay it. */
export function destinationFacts({ destination: d, destinationRemoved }: AdminPayoutRow): ReviewFact[] {
  if (destinationRemoved) return [{ label: "Pay to", value: "Deleted when the account closed" }];
  if (!d) return [{ label: "Pay to", value: <span className="text-destructive-foreground">Unreadable destination</span> }];
  const mono = (value: string) => <span className="font-mono">{value}</span>;
  return [
    { label: "Method", value: d.method === "bank" ? "Bank transfer" : "Vodafone Cash" },
    { label: "Holder", value: d.holderName },
    ...(d.method === "bank"
      ? [
          { label: "Bank", value: d.bankName },
          { label: "Account", value: mono(d.accountNumber) },
        ]
      : [{ label: "Number", value: mono(d.phone) }]),
  ];
}

const COLUMNS: AdminTableColumn[] = [
  { id: "partner", header: "Partner" },
  { id: "amount", header: "Amount", align: "end" },
  { id: "status", header: "Status" },
  { id: "paidTo", header: "Pay to" },
  { id: "note", header: "Reference or reason" },
  { id: "requested", header: "Requested" },
  { id: "reviewed", header: "Handled" },
];

/** Withdrawals in a table: the history of everyone, or of one partner on their own page. */
export function PayoutTable({
  rows,
  emptyMessage,
  showPartner = false,
  showDestination,
}: {
  rows: AdminPayoutRow[];
  emptyMessage: string;
  showPartner?: boolean;
  /** False shows only the method: an admin without `canManageUsers` never sees an account number. */
  showDestination: boolean;
}) {
  return (
    <AdminTable
      columns={COLUMNS.filter(({ id }) => showPartner || id !== "partner")}
      emptyMessage={emptyMessage}
      rows={rows.map((row) => ({
        id: row.id,
        cells: {
          ...(showPartner && {
            partner: (
              <div className="min-w-0 sm:max-w-[220px]">
                <NameLink href={`/referrals/${row.partnerId}`} name={row.partnerName} className="font-medium" />
                <span className="block font-mono text-xs text-muted-foreground">{row.partnerPhone}</span>
              </div>
            ),
          }),
          amount: money(row.amount),
          status: <StatusBadge kind="payout" status={row.status} />,
          paidTo: showDestination ? (
            <div className="space-y-0.5 text-xs sm:max-w-[240px]">
              {destinationFacts(row).map((fact) => (
                <div key={fact.label} dir="auto" className="text-left whitespace-normal [overflow-wrap:anywhere]">
                  {fact.value}
                </div>
              ))}
            </div>
          ) : row.method === "bank" ? (
            "Bank transfer"
          ) : (
            "Vodafone Cash"
          ),
          note: (
            <span dir="auto" className="block text-left whitespace-normal [overflow-wrap:anywhere] sm:max-w-[260px]">
              {row.rejectionReason ?? row.reference ?? "—"}
            </span>
          ),
          requested: <span className="whitespace-nowrap">{dateTime(row.createdAt)}</span>,
          reviewed: <span className="whitespace-nowrap">{dateTime(row.reviewedAt)}</span>,
        },
      }))}
    />
  );
}
