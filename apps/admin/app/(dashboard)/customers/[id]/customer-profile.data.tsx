import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, Receipt, ShoppingCart, Wallet } from "lucide-react";
import { logServerError } from "@workspace/db/log";
import { getCustomerById } from "@/actions/customers";
import { AdminPage, Pill, StatCard, StatGrid, ago, dateTime, money } from "@/components/admin-ui";
import { AccountContactRow } from "../../_components/entity/account-contact";
import { orderHref } from "../../_components/entity/entity-href.lib";
import { IdentityHeader } from "../../_components/entity/identity-header";
import { accountChips } from "../../_components/entity/relation-chips.lib";
import { getAccountRelations } from "../../_components/entity/relations.server";
import { RoleBadges } from "../../_components/entity/role-badges";
import { getLastSignIn } from "../../sellers/[id]/seller-facts.server";
import { getCustomerDisplayName, getCustomerDisplayPhone } from "../customers.lib";
import { AccountPanel, AddressesPanel, OrdersPanel } from "./customer-profile.chunks";
import { CustomerSellerAccount } from "./customer-seller-account";

const SALES_HINT = "EGP sales only: no cancelled, refunded, returned, test or unpaid online orders";

/** One customer: how to reach them, what they bought, where it goes, and their seller account when they sell. */
export async function CustomerProfileData({ customerId }: { customerId: string }) {
  const result = await getCustomerById(customerId);
  if (!result.success || !result.data) notFound();
  const customer = result.data;
  // getCustomerById has checked admin access; the relations only add links.
  const [account, lastSignIn] = await Promise.all([
    getAccountRelations(customerId).catch((error) => {
      logServerError("admin", "customer relations load failed", { customerId }, error);
      return null;
    }),
    customer.isGuest ? ({ state: "unknown" } as const) : getLastSignIn(customerId),
  ]);
  const { stats, orders } = customer;
  const name = getCustomerDisplayName(customer);
  const lastOrder = orders[0];

  return (
    <AdminPage
      header={
        <IdentityHeader
          back={{ href: "/customers", label: "Customers" }}
          title={name}
          avatar={{ kind: "person", name, src: customer.avatarUrl, seed: customer.id }}
          badges={
            <span className="inline-flex flex-wrap items-center gap-1.5">
              <RoleBadges role={customer.role} isGuest={customer.isGuest} seller={account?.seller} />
              {customer.isSuspended ? (
                <Pill tone="danger">Suspended</Pill>
              ) : customer.isVerified ? (
                <Pill tone="success">Verified</Pill>
              ) : (
                <Pill tone="warning">Not verified</Pill>
              )}
              {customer.isAvailable === false && <Pill>Unavailable</Pill>}
            </span>
          }
          subtitle={`Joined ${dateTime(customer.createdAt)}`}
          contact={<AccountContactRow contact={{ ownerPhone: getCustomerDisplayPhone(customer), ownerEmail: customer.email }} />}
          relations={account ? accountChips(account, { omit: ["person"] }) : []}
        />
      }
    >
      <StatGrid>
        <StatCard label="Orders" value={stats.totalOrders} icon={ShoppingCart} hint="Every order, cancelled ones too" />
        <StatCard label="Total spent" value={money(stats.totalSpent)} icon={Wallet} hint={SALES_HINT} />
        <StatCard label="Average order" value={money(stats.averageOrderValue)} icon={Receipt} hint={SALES_HINT} />
        <StatCard
          label="Last order"
          value={lastOrder ? ago(lastOrder.createdAt) : "None yet"}
          icon={CalendarClock}
          hint={lastOrder && <Link href={orderHref(lastOrder.id)}>{lastOrder.orderNumber}</Link>}
        />
      </StatGrid>
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          {account?.seller && <CustomerSellerAccount account={account} />}
          <OrdersPanel orders={orders} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <AddressesPanel addresses={customer.addresses} email={customer.email} />
          <AccountPanel customer={customer} lastSignIn={lastSignIn} />
        </div>
      </div>
    </AdminPage>
  );
}
