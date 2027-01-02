import Link from "next/link";
import { notFound } from "next/navigation";
import { isUuid } from "@workspace/lib/admin";
import { getAffiliateDetail, getAffiliateLedger, getAffiliateOrderHistory, type AffiliateDetail } from "@/actions/affiliates";
import {
  AdminPage,
  AdminTable,
  CopyButton,
  LoadError,
  Panel,
  PanelBody,
  PanelHeader,
  StatCard,
  StatGrid,
  StatusBadge,
  dateTime,
  money,
  number,
  percent,
  type AdminTableColumn,
} from "@/components/admin-ui";
import { AdminPager, buildHref } from "../../_components/admin-pager";
import { Fact, FactList } from "../../_components/entity/facts";
import { IdentityHeader } from "../../_components/entity/identity-header";
import { AffiliateStatusAction } from "./affiliate-status.client";

const PAGE_SIZE = 20;

/** Name, status, numbers, code and wallet of one affiliate. */
export async function AffiliateProfile({ affiliateId }: { affiliateId: string }) {
  if (!isUuid(affiliateId)) notFound();
  const result = await getAffiliateDetail(affiliateId);
  if (!result.success) {
    if (result.error === "Affiliate not found") notFound();
    return <LoadError message="This affiliate could not be loaded." />;
  }
  const detail = result.data;
  const name = detail.fullName || detail.email || "Affiliate";
  return (
    <AdminPage
      header={
        <IdentityHeader
          back={{ href: "/affiliate", label: "Affiliates" }}
          avatar={{ kind: "person", name, src: detail.avatarUrl, seed: detail.userId }}
          title={name}
          subtitle={
            <span className="[overflow-wrap:anywhere]">
              {detail.email} · joined {dateTime(detail.createdAt)}
            </span>
          }
          badges={<StatusBadge kind="coupon" status={detail.status} />}
          actions={<AffiliateStatusAction affiliateId={detail.affiliateId} name={name} active={detail.status === "active"} />}
        />
      }
    >
      <StatGrid>
        <StatCard
          label="Referred orders"
          value={detail.totalOrders}
          hint={`${number(detail.deliveredOrders)} delivered · ${number(detail.pendingOrders)} pending`}
        />
        <StatCard label="Delivered share" value={percent(detail.conversionRate)} hint="Of the orders with their code" />
        <StatCard label="Profit" value={money(detail.totalProfit)} hint={`${money(detail.pendingProfit)} pending`} />
        <StatCard label="Customers saved" value={money(detail.customerSavings)} />
      </StatGrid>
      <div className="grid gap-4 lg:grid-cols-2">
        <CodePanel detail={detail} />
        <Panel>
          <PanelHeader title="Wallet" />
          <PanelBody className="pt-2">
            <FactList>
              <Fact label="Balance now">{money(detail.wallet?.balance ?? 0)}</Fact>
              <Fact label="Total earned">{money(detail.totalProfit)}</Fact>
              <Fact label="Withdrawn">{money(detail.wallet?.totalWithdrawn ?? 0)}</Fact>
              <Fact label="Pending">{money(detail.pendingProfit)}</Fact>
              <Fact label="Reversed">{money(detail.reversedProfit)}</Fact>
            </FactList>
          </PanelBody>
        </Panel>
      </div>
    </AdminPage>
  );
}

function CodePanel({ detail }: { detail: AffiliateDetail }) {
  return (
    <Panel>
      <PanelHeader title="Promo code" />
      <PanelBody className="pt-2">
        <FactList>
          <Fact label="Code">
            <span className="inline-flex items-center gap-1">
              <code className="font-mono">{detail.code}</code>
              <CopyButton value={detail.code} />
            </span>
          </Fact>
          <Fact label="Discount">{percent(detail.discountPercent)}</Fact>
          <Fact label="Commission">{percent(detail.commissionRate * 100)}</Fact>
          <Fact label="Use">{detail.isOneTimeUse ? "One time only" : "Can be used again"}</Fact>
          <Fact label="Created">{dateTime(detail.couponCreatedAt)}</Fact>
          <Fact label="Status">
            <StatusBadge kind="coupon" status={detail.couponActive ? "active" : "inactive"} />
          </Fact>
        </FactList>
      </PanelBody>
    </Panel>
  );
}

/* ── Orders and commissions ────────────────────────────────────────────── */

export const AFFILIATE_TABS = ["orders", "ledger"] as const;
export type AffiliateTab = (typeof AFFILIATE_TABS)[number];

const ORDER_COLUMNS: AdminTableColumn[] = [
  { id: "order", header: "Order" },
  { id: "date", header: "Date" },
  { id: "total", header: "Order amount", align: "end" },
  { id: "shipping", header: "Shipping", align: "end" },
  { id: "eligible", header: "Counted amount", align: "end" },
  { id: "discount", header: "Discount", align: "end" },
  { id: "commission", header: "Commission", align: "end" },
  { id: "orderStatus", header: "Order status" },
  { id: "commissionStatus", header: "Commission status" },
];

const LEDGER_COLUMNS: AdminTableColumn[] = [
  { id: "what", header: "Entry" },
  { id: "order", header: "Order" },
  { id: "when", header: "When" },
  { id: "status", header: "Status" },
  { id: "amount", header: "Amount", align: "end" },
];

const orderLink = (row: { orderId: string; orderNumber: string }) => (
  <Link href={`/orders/${row.orderId}`} className="font-medium whitespace-nowrap hover:underline">
    #{row.orderNumber}
  </Link>
);

async function loadRows(affiliateId: string, tab: AffiliateTab, page: number) {
  const paging = { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE };
  if (tab === "orders") {
    const result = await getAffiliateOrderHistory(affiliateId, paging);
    if (!result.success) return null;
    return {
      total: result.data.total,
      rows: result.data.rows.map((row) => ({
        id: row.commissionId,
        cells: {
          order: orderLink(row),
          date: <span className="whitespace-nowrap">{dateTime(row.orderDate)}</span>,
          total: money(row.orderTotalAmount),
          shipping: money(row.shippingAmount),
          eligible: money(row.eligibleAmount),
          discount: money(row.discountAmount),
          commission: <span className="font-medium">{money(row.commissionAmount)}</span>,
          orderStatus: <StatusBadge kind="order" status={row.orderStatus} />,
          commissionStatus: <StatusBadge kind="commission" status={row.commissionStatus} />,
        },
      })),
    };
  }
  const result = await getAffiliateLedger(affiliateId, paging);
  if (!result.success) return null;
  return {
    total: result.data.total,
    rows: result.data.rows.map((row) => {
      const reversal = row.type === "reversal";
      return {
        id: row.id,
        cells: {
          what: <span className="font-medium">{reversal ? "Reversal" : "Commission"}</span>,
          order: orderLink(row),
          when: <span className="whitespace-nowrap">{dateTime(row.createdAt)}</span>,
          status: <StatusBadge kind="commission" status={row.status} />,
          amount: (
            <span className={reversal ? "font-medium text-destructive-foreground" : "font-medium text-success"}>
              {reversal ? "-" : "+"}
              {money(row.commissionAmount)}
            </span>
          ),
        },
      };
    }),
  };
}

/** One page of the orders that used the code, or of the commission ledger. */
export async function AffiliateRows({ affiliateId, tab, page }: { affiliateId: string; tab: AffiliateTab; page: number }) {
  const data = await loadRows(affiliateId, tab, page);
  if (!data) return <LoadError message={tab === "orders" ? "The orders could not be loaded." : "The commissions could not be loaded."} />;
  const pages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  return (
    <Panel>
      <PanelHeader
        title={tab === "orders" ? `${number(data.total)} ${data.total === 1 ? "order" : "orders"}` : `${number(data.total)} ${data.total === 1 ? "entry" : "entries"}`}
      />
      <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={tab === "orders" ? ORDER_COLUMNS : LEDGER_COLUMNS}
          emptyMessage={tab === "orders" ? "No orders have used this code yet." : "No commission activity yet."}
          rows={data.rows}
        />
        <AdminPager
          page={page}
          pages={pages}
          href={(to) => buildHref(`/affiliate/${affiliateId}`, { tab: tab === "orders" ? null : tab, page: to > 1 ? to : null })}
        />
      </PanelBody>
    </Panel>
  );
}
