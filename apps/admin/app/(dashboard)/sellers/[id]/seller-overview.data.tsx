import { Suspense } from "react";
import Link from "next/link";
import {
  Banknote,
  CalendarClock,
  KeyRound,
  Package,
  Percent,
  ReceiptText,
  RotateCcw,
  ShoppingCart,
  Star,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import {
  AdminTable,
  EmptyState,
  LoadError,
  Note,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  StatCard,
  StatGrid,
  StatusBadge,
  dateTime,
  money,
  number,
} from "@/components/admin-ui";
import { COUNTED_ORDER_NOTE } from "@workspace/lib/admin/server";
import { EntityAvatar } from "../../_components/entity/entity-avatar";
import { customerHref, orderHref, ordersHref, productHref, sellerHref, sellerWalletHref, storeHref } from "../../_components/entity/entity-href.lib";
import { PersonCard } from "../../_components/entity/person-card";
import { platformFeeState } from "../../_components/entity/platform-fee.lib";
import type { AccountRelations } from "../../_components/entity/relations.server";
import type { SellerStanding } from "../../_components/entity/seller-standing.server";
import { StoreAddress } from "../../_components/entity/store-address";
import { StoreLivePill } from "../../_components/entity/store-live";
import { trialFact } from "../../_components/entity/store-live.lib";
import { getSellerDetail } from "../sellers.server";
import type { SellerDetail } from "../sellers.types";
import { getSellerSetupReminders } from "./seller-admin.data";
import { lastOrderText, lastSignInText } from "./seller-facts.lib";
import { getLastOrder, getLastSignIn, getStoreDomains } from "./seller-facts.server";
import { SellerInfoSections } from "./seller-info.chunks";
import { SellerSetupRemindersCard } from "./seller-setup-reminders.chunks";

interface Props {
  account: AccountRelations;
  standing: SellerStanding;
}

/** The facts of a phone call first; the numbers and the record stream in under them. */
export function SellerOverview({ account, standing }: Props) {
  return (
    <div className="flex flex-col gap-5">
      <SellerFacts account={account} standing={standing} />
      <Suspense fallback={<PageSkeleton kind="overview" />}>
        <SellerRecord account={account} standing={standing} />
      </Suspense>
    </div>
  );
}

/* ── The call ──────────────────────────────────────────────────────────── */

async function SellerFacts({ account, standing }: Props) {
  const seller = account.seller!;
  const [lastOrder, lastSignIn, domains] = await Promise.all([
    getLastOrder(seller.id),
    getLastSignIn(seller.id),
    getStoreDomains(seller.id),
  ]);
  const { stores } = account;
  const liveCount = stores.filter((store) => standing.live.get(store.id)?.live).length;
  const trial = trialFact(standing.trial);

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Panel>
        <PanelHeader
          title={stores.length === 0 ? "No stores yet" : `${number(liveCount)} of ${number(stores.length)} ${stores.length === 1 ? "store" : "stores"} live`}
          action={
            <Link href={sellerHref(seller.id, "stores")} className="text-xs text-primary-ink hover:underline">
              Manage stores
            </Link>
          }
        />
        <PanelBody className="pt-2 pb-2">
          {stores.length === 0 ? (
            <EmptyState title="This seller has not made a store." />
          ) : (
            <ul className="divide-y">
              {stores.map((store) => {
                const state = standing.live.get(store.id)!;
                return (
                  <li key={store.id} className="flex items-start gap-3 py-2.5">
                    <EntityAvatar kind="store" name={store.name} src={store.logoUrl} seed={store.id} size="sm" className="mt-0.5" />
                    <div className="min-w-0 flex-1 text-sm">
                      <div className="flex items-center gap-2">
                        <Link href={storeHref(store.id)} dir="auto" title={store.name} className="min-w-0 truncate text-left font-semibold hover:underline">
                          {store.name}
                        </Link>
                        {store.isPrimary && stores.length > 1 && <Pill className="shrink-0">Primary</Pill>}
                      </div>
                      <StoreAddress subdomain={store.subdomain} domain={domains.get(store.id)} className="text-xs" />
                      <p className="text-xs text-muted-foreground">{state.detail}</p>
                    </div>
                    <StoreLivePill state={state} className="mt-0.5" />
                  </li>
                );
              })}
            </ul>
          )}
        </PanelBody>
      </Panel>

      <StatGrid className="xl:grid-cols-2">
        <StatCard label="Days left" value={trial.value} icon={CalendarClock} hint={trial.hint} />
        <StatCard
          label="Store wallet"
          value={seller.walletBalance === null ? "No wallet yet" : money(seller.walletBalance, seller.walletCurrency || "EGP")}
          icon={Wallet}
          hint="Open the full wallet"
          href={sellerWalletHref(seller.id)}
        />
        <StatCard
          label="Last order"
          value={lastOrderText(lastOrder)}
          icon={ReceiptText}
          hint={
            lastOrder.state === "known" ? (
              <>
                <Link href={orderHref(lastOrder.id)}>#{lastOrder.orderNumber}</Link> · {dateTime(lastOrder.at)}
              </>
            ) : undefined
          }
        />
        <StatCard
          label="Last sign-in"
          value={lastSignInText(lastSignIn)}
          icon={KeyRound}
          hint={lastSignIn.state === "known" ? dateTime(lastSignIn.at) : lastSignIn.state === "unknown" ? "It could not be read" : "The owner has not signed in"}
        />
      </StatGrid>
    </div>
  );
}

/* ── The record ────────────────────────────────────────────────────────── */

async function SellerRecord({ account, standing }: Props) {
  const seller = account.seller!;
  const [detail, setupReminders] = await Promise.all([getSellerDetail(seller.id), getSellerSetupReminders(seller.id)]);
  if (!detail.success || !detail.data) return <LoadError message="The seller's numbers and details could not be loaded." />;

  return (
    <>
      <div>
        <SellerNumbers detail={detail.data} />
        <Note className="mt-2">{COUNTED_ORDER_NOTE}</Note>
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <RecentOrders orders={detail.data.recentOrders} sellerId={seller.id} />
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <TopCustomers customers={detail.data.topCustomers} />
            <TopProducts products={detail.data.topProducts} />
          </div>
          <SellerInfoSections seller={detail.data.seller} ownerPhone={detail.data.owner?.phone ?? null} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <PersonCard title="Owner account" account={account} live={standing.live} />
          <SellerSetupRemindersCard rows={setupReminders} />
        </div>
      </div>
    </>
  );
}

function SellerNumbers({ detail }: { detail: SellerDetail }) {
  const { seller, products, sales } = detail;
  return (
    <StatGrid>
      <StatCard
        label="Products"
        value={products.total}
        icon={Package}
        hint={`${number(products.active)} active, ${number(products.pending)} pending, ${number(products.draft)} draft, ${number(products.rejected)} rejected`}
        href={`/products?seller=${encodeURIComponent(seller.slug)}`}
      />
      <StatCard
        label="Orders"
        value={sales.orders}
        icon={ShoppingCart}
        hint={`Every order. ${number(sales.salesOrders)} count as sales, ${number(sales.itemsSold)} items sold`}
        href={ordersHref({ seller: seller.id })}
      />
      <StatCard label="Customers" value={sales.customers} icon={Users} hint="Unique buyers, sales only" />
      <StatCard
        label="Gross sales"
        value={money(sales.grossSales)}
        icon={TrendingUp}
        hint={`EGP sales. Average order ${money(sales.averageOrderValue)}`}
      />
      <StatCard label="Seller earnings" value={money(sales.earnings)} icon={Banknote} hint="EGP sales, after platform fees" />
      <StatCard label="Platform fees" value={money(sales.commission)} icon={Percent} hint={platformFeeState(seller).label} />
      <StatCard label="Rating" value={(seller.storeRating ?? 0).toFixed(1)} icon={Star} hint={`${number(seller.totalRatings)} reviews`} />
      <StatCard label="Refunded or returned" value={sales.refundedItems} icon={RotateCcw} hint="Items" />
    </StatGrid>
  );
}

function RecentOrders({ orders, sellerId }: { orders: SellerDetail["recentOrders"]; sellerId: string }) {
  return (
    <Panel>
      <PanelHeader
        title="Recent orders"
        action={
          <Link href={ordersHref({ seller: sellerId })} className="text-xs text-primary-ink hover:underline">
            All orders
          </Link>
        }
      />
      <PanelBody className="px-0 pt-2 pb-2 sm:px-2">
        <AdminTable
          columns={[
            { id: "order", header: "Order" },
            { id: "customer", header: "Customer" },
            { id: "status", header: "Status" },
            { id: "date", header: "Date" },
            { id: "total", header: "Total", align: "end" },
          ]}
          emptyMessage="No orders yet."
          rows={orders.map((order) => ({
            id: order.id,
            cells: {
              order: (
                <Link href={orderHref(order.id)} className="font-medium hover:underline">
                  #{order.orderNumber}
                </Link>
              ),
              customer: (
                <span className="block max-w-[200px] truncate" title={order.customerName ?? undefined}>
                  {order.customerName ?? "Guest"}
                </span>
              ),
              status: <StatusBadge kind="order" status={order.status} />,
              date: <span className="whitespace-nowrap text-muted-foreground">{dateTime(order.createdAt)}</span>,
              total: money(order.total, order.currency || "EGP"),
            },
          }))}
        />
      </PanelBody>
    </Panel>
  );
}

function TopCustomers({ customers }: { customers: SellerDetail["topCustomers"] }) {
  return (
    <Ranking
      title="Top customers"
      empty="No customer orders yet."
      rows={customers.map((customer) => ({
        id: customer.id,
        href: customerHref(customer.id),
        name: customer.fullName ?? customer.email ?? customer.id,
        detail: `${number(customer.orders)} ${customer.orders === 1 ? "order" : "orders"}, last ${dateTime(customer.lastOrderAt)}`,
        amount: money(customer.totalSpent),
      }))}
    />
  );
}

function TopProducts({ products }: { products: SellerDetail["topProducts"] }) {
  return (
    <Ranking
      title="Best-selling products"
      empty="No sales yet."
      rows={products.map((product) => ({
        id: product.productId,
        href: productHref(product.productId),
        name: product.name,
        detail: `${number(product.unitsSold)} sold`,
        amount: money(product.revenue),
      }))}
    />
  );
}

function Ranking({
  title,
  empty,
  rows,
}: {
  title: string;
  empty: string;
  rows: { id: string; href: string; name: string; detail: string; amount: string }[];
}) {
  return (
    <Panel>
      <PanelHeader title={title} description="EGP sales" />
      <PanelBody className="pt-2 pb-2">
        {rows.length === 0 ? (
          <EmptyState title={empty} />
        ) : (
          <ul className="divide-y">
            {rows.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <div className="min-w-0">
                  <Link href={row.href} dir="auto" title={row.name} className="block truncate text-left font-medium hover:underline">
                    {row.name}
                  </Link>
                  <span className="text-xs text-muted-foreground">{row.detail}</span>
                </div>
                <span className="shrink-0 font-medium tabular-nums">{row.amount}</span>
              </li>
            ))}
          </ul>
        )}
      </PanelBody>
    </Panel>
  );
}
