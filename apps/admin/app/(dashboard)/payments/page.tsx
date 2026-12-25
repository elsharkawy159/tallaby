import { Suspense } from "react";
import Link from "next/link";
import { CircleCheck, CircleX, Clock, Undo2, type LucideIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { logServerError } from "@workspace/db/log";
import { getPaymentsOverviewForAdmin, type AdminPaymentsOverview } from "@workspace/lib/admin/server";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import {
  AdminPage,
  AdminTable,
  LoadError,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  StatCard,
  StatGrid,
  StatusBadge,
  dateTime,
  money,
  number,
  statusMeta,
  type AdminTableColumn,
} from "@/components/admin-ui";
import { formatPaymentMethodLabel } from "../orders/orders.lib";
import { topUpProviderLabel } from "../wallets/store-wallets.lib";
import { summarizePayments, type PaymentGroup } from "./payments.lib";
import { pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/payments");
export const instant = true;

const GROUP_CARDS: { group: PaymentGroup; title: string; help: string; icon: LucideIcon }[] = [
  { group: "received", title: "Received", help: "Paid online or collected on delivery", icon: CircleCheck },
  { group: "pending", title: "Awaiting payment", help: "Unpaid or authorized", icon: Clock },
  { group: "failed", title: "Failed", help: "The payment attempt failed", icon: CircleX },
  { group: "refunded", title: "Refunded", help: "Fully or partly refunded, at the full order value", icon: Undo2 },
];

const METHOD_COLUMNS: AdminTableColumn[] = [
  { id: "method", header: "Method", sortable: true },
  { id: "orders", header: "Orders", sortable: true, descFirst: true, align: "end" },
  { id: "received", header: "Received", sortable: true, descFirst: true, align: "end" },
  { id: "pending", header: "Awaiting", sortable: true, descFirst: true, align: "end" },
  { id: "failed", header: "Failed / refunded", sortable: true, descFirst: true, align: "end" },
  { id: "amount", header: "Order value (EGP)", sortable: true, descFirst: true, align: "end" },
];

const TRANSACTION_COLUMNS: AdminTableColumn[] = [
  { id: "order", header: "Order", sortable: true },
  { id: "createdAt", header: "Date", sortable: true, descFirst: true },
  { id: "method", header: "Method", sortable: true },
  { id: "status", header: "Status", sortable: true },
  { id: "transactionId", header: "Transaction" },
  { id: "amount", header: "Amount", sortable: true, descFirst: true, align: "end" },
];

const TOP_UP_COLUMNS: AdminTableColumn[] = [
  { id: "provider", header: "Provider", sortable: true },
  { id: "status", header: "Status", sortable: true },
  { id: "count", header: "Top-ups", sortable: true, descFirst: true, align: "end" },
  { id: "amount", header: "Amount", sortable: true, descFirst: true, align: "end" },
];

/**
 * Money coming in, from the database: customer payments as recorded on
 * orders, online gateway transactions (`payments`) and seller store top-ups.
 * Read-only; payments are changed from the order or the top-up review.
 */
export default function PaymentsPage() {
  return (
    <AdminPage
      title="Payments"
      description="Customer payments and seller top-ups. To mark an order paid, open the order."
    >
      <Suspense fallback={<PageSkeleton kind="overview" />}>
        <PaymentsContent />
      </Suspense>
    </AdminPage>
  );
}

async function PaymentsContent() {
  await getCurrentAdminUser();
  let data: AdminPaymentsOverview;
  try {
    data = await getPaymentsOverviewForAdmin();
  } catch (error) {
    logServerError("admin", "payments overview failed", {}, error);
    return <LoadError message="The payments could not be loaded." />;
  }
  const { totals, methods } = summarizePayments(data.byMethod);

  return (
    <>
      <div className="flex flex-col gap-2">
        <StatGrid>
          {GROUP_CARDS.map(({ group, title, help, icon }) => (
            <StatCard
              key={group}
              label={title}
              value={money(totals[group].amount)}
              icon={icon}
              hint={`${ordersText(totals[group].orders)}. ${help}`}
            />
          ))}
        </StatGrid>
        <p className="text-xs text-muted-foreground">
          All time, without test orders. Amounts add up EGP orders only; the order counts include every currency.
        </p>
      </div>

      <Panel>
        <PanelHeader
          title="By payment method"
          description="Orders grouped by how the customer chose to pay. Open a method to see its orders."
        />
        <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={METHOD_COLUMNS}
            defaultSort={{ id: "orders", desc: true }}
            emptyMessage="No orders yet."
            rows={methods.map((m) => ({
              id: m.method,
              sortValues: {
                method: formatPaymentMethodLabel(m.method),
                orders: m.orders,
                received: m.groups.received.amount,
                pending: m.groups.pending.amount,
                failed: m.groups.failed.orders + m.groups.refunded.orders,
                amount: m.amount,
              },
              cells: {
                method: (
                  <Link href={`/orders?paymentMethod=${encodeURIComponent(m.method)}`} className="font-medium hover:underline">
                    {formatPaymentMethodLabel(m.method)}
                  </Link>
                ),
                orders: number(m.orders),
                received: <Amount value={m.groups.received.amount} count={m.groups.received.orders} />,
                pending: <Amount value={m.groups.pending.amount} count={m.groups.pending.orders} />,
                failed: `${number(m.groups.failed.orders)} / ${number(m.groups.refunded.orders)}`,
                amount: <span className="font-medium">{money(m.amount)}</span>,
              },
            }))}
          />
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader title="Online transactions" description="The latest 100 gateway payments (card and wallet checkouts)." />
        <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={TRANSACTION_COLUMNS}
            defaultSort={{ id: "createdAt", desc: true }}
            emptyMessage="No online payments recorded yet."
            rows={data.transactions.map((tx) => ({
              id: tx.id,
              sortValues: {
                createdAt: tx.createdAt,
                order: tx.orderNumber,
                method: formatPaymentMethodLabel(tx.method),
                status: statusMeta("payment", tx.status).label,
                amount: tx.amount,
              },
              cells: {
                order: (
                  <Link href={`/orders/${tx.orderId}`} className="font-semibold whitespace-nowrap tabular-nums hover:underline">
                    {tx.orderNumber}
                  </Link>
                ),
                createdAt: <span className="whitespace-nowrap text-muted-foreground">{dateTime(tx.createdAt)}</span>,
                method: formatPaymentMethodLabel(tx.method),
                status: (
                  <>
                    <StatusBadge kind="payment" status={tx.status} />
                    {tx.errorMessage && (
                      <p className="mt-1 max-w-64 text-xs whitespace-normal text-destructive-foreground [overflow-wrap:anywhere]">
                        {tx.errorMessage}
                      </p>
                    )}
                  </>
                ),
                transactionId: (
                  <span className="font-mono text-xs text-muted-foreground [overflow-wrap:anywhere]" dir="ltr">
                    {tx.transactionId ?? "—"}
                  </span>
                ),
                amount: <span className="whitespace-nowrap">{money(tx.amount, tx.currency)}</span>,
              },
            }))}
          />
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader
          title="Store wallet top-ups"
          description="What sellers paid into their store wallets, by provider and status. Tallaby's test account is left out."
          action={
            <Button asChild size="sm" variant="outline">
              <Link href="/store-top-ups">Review top-ups</Link>
            </Button>
          }
        />
        <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={TOP_UP_COLUMNS}
            defaultSort={{ id: "count", desc: true }}
            emptyMessage="No store top-ups yet."
            rows={data.topUps.map((row) => ({
              id: `${row.provider}:${row.status}`,
              sortValues: {
                provider: topUpProviderLabel(row.provider),
                status: statusMeta("topUp", row.status).label,
                count: row.count,
                amount: row.amount,
              },
              cells: {
                provider: topUpProviderLabel(row.provider),
                status: <StatusBadge kind="topUp" status={row.status} />,
                count: number(row.count),
                amount: money(row.amount),
              },
            }))}
          />
        </PanelBody>
      </Panel>
    </>
  );
}

const ordersText = (count: number) => `${number(count)} ${count === 1 ? "order" : "orders"}`;

function Amount({ value, count }: { value: number; count: number }) {
  if (!count) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="whitespace-nowrap">
      {money(value)}
      <span className="block text-xs text-muted-foreground">{ordersText(count)}</span>
    </span>
  );
}
