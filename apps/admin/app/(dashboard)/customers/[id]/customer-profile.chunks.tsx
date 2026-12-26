import Link from "next/link";
import { CallButton, EmailButton, WhatsAppButton } from "@workspace/ui/components/contact-buttons";
import { MapsLinkButton } from "@workspace/ui/components/maps-link-button";
import { realEmail } from "@workspace/lib/customers";
import type { getCustomerById } from "@/actions/customers";
import {
  AdminTable,
  CopyButton,
  EmptyState,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  StatusBadge,
  date,
  dateTime,
  money,
  number,
  statusMeta,
  time,
} from "@/components/admin-ui";
import { EntityChip } from "../../_components/entity/entity-chip";
import { customerHref, orderHref, storeHref } from "../../_components/entity/entity-href.lib";
import { Fact, FactList } from "../../_components/entity/facts";
import type { LastSignIn } from "../../sellers/[id]/seller-facts.lib";
import { AddressLines } from "./_components/address-lines";

type Customer = NonNullable<Awaited<ReturnType<typeof getCustomerById>>["data"]>;

export function OrdersPanel({ orders }: { orders: Customer["orders"] }) {
  return (
    <Panel>
      <PanelHeader title="Order history" description={`${number(orders.length)} ${orders.length === 1 ? "order" : "orders"}`} />
      <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={[
            { id: "order", header: "Order", sortable: true },
            { id: "store", header: "Store", sortable: true },
            { id: "total", header: "Total", sortable: true, descFirst: true, align: "end" },
            { id: "status", header: "Status", sortable: true },
            { id: "payment", header: "Payment", sortable: true },
            { id: "date", header: "Date", sortable: true, descFirst: true },
          ]}
          defaultSort={{ id: "date", desc: true }}
          emptyMessage="No orders from this customer."
          rows={orders.map((order) => ({
            id: order.id,
            sortValues: {
              order: order.orderNumber,
              store: order.store?.name ?? null,
              total: Number(order.totalAmount),
              status: statusMeta("order", order.status).label,
              payment: statusMeta("payment", order.paymentStatus).label,
              date: order.createdAt ? Date.parse(order.createdAt) : null,
            },
            cells: {
              order: (
                <>
                  <Link href={orderHref(order.id)} className="font-semibold whitespace-nowrap hover:underline">
                    {order.orderNumber}
                  </Link>
                  {order.isTest && <Pill className="ms-1.5 sm:ms-0 sm:block sm:w-fit">Test</Pill>}
                </>
              ),
              store: order.store ? (
                <EntityChip
                  href={storeHref(order.store.id)}
                  name={order.store.name}
                  kind="store"
                  src={order.store.logoUrl}
                  seed={order.store.id}
                  className="h-7 max-w-[150px] text-xs"
                />
              ) : (
                <span className="text-muted-foreground">Marketplace</span>
              ),
              total: <span className="font-medium whitespace-nowrap">{money(order.totalAmount, order.currency ?? undefined)}</span>,
              status: <StatusBadge kind="order" status={order.status} />,
              payment: <StatusBadge kind="payment" status={order.paymentStatus} />,
              date: (
                <span className="whitespace-nowrap">
                  {date(order.createdAt)}
                  <span className="text-xs text-muted-foreground sm:block"> {time(order.createdAt)}</span>
                </span>
              ),
            },
          }))}
        />
      </PanelBody>
    </Panel>
  );
}

const ADDRESS_TYPES = { shipping: "Shipping", billing: "Billing", both: "Shipping and billing" } as const;

export function AddressesPanel({ addresses, email }: { addresses: Customer["addresses"]; email: string | null }) {
  return (
    <Panel>
      <PanelHeader title={addresses.length > 1 ? `Addresses (${addresses.length})` : "Address"} />
      {addresses.length === 0 ? (
        <EmptyState title="No address yet." />
      ) : (
        <PanelBody className="pt-1 pb-2">
          <ul className="divide-y">
            {addresses.map((address) => (
              <li key={address.id} className="flex flex-col gap-3 py-3">
                <div className="flex flex-wrap gap-1.5">
                  {address.isDefault && <Pill tone="primary">Default</Pill>}
                  <Pill>{ADDRESS_TYPES[address.addressType ?? "both"]}</Pill>
                  {address.isBusinessAddress && <Pill>Business</Pill>}
                </div>
                <AddressLines address={address} />
                <div className="flex flex-wrap gap-2">
                  <WhatsAppButton phone={address.phone} aria-label={`WhatsApp ${address.fullName}`} />
                  <CallButton phone={address.phone} aria-label={`Call ${address.fullName}`} />
                  <EmailButton email={realEmail(email)} aria-label={`Email ${address.fullName}`} />
                  <MapsLinkButton type="location" latitude={address.latitude} longitude={address.longitude} />
                </div>
              </li>
            ))}
          </ul>
        </PanelBody>
      )}
    </Panel>
  );
}

const yesNo = (value: boolean | null) => (value === null ? null : value ? "Yes" : "No");

export function AccountPanel({ customer, lastSignIn }: { customer: Customer; lastSignIn: LastSignIn }) {
  return (
    <Panel>
      <PanelHeader title="Account" />
      <PanelBody className="pt-1 pb-3">
        <FactList>
          <Fact label="Full name">{customer.fullName}</Fact>
          <Fact label="Last sign-in">{lastSignIn.state === "known" ? dateTime(lastSignIn.at) : lastSignIn.state === "never" ? "Never" : null}</Fact>
          <Fact label="Language">{customer.preferredLanguage}</Fact>
          <Fact label="Currency">{customer.defaultCurrency}</Fact>
          <Fact label="Time zone">{customer.timezone}</Fact>
          <Fact label="Marketing emails">{yesNo(customer.receiveMarketingEmails)}</Fact>
          <Fact label="Two-step sign-in">
            {customer.hasTwoFactorAuth && customer.twoFactorMethod ? `Yes (${customer.twoFactorMethod})` : yesNo(customer.hasTwoFactorAuth)}
          </Fact>
          <Fact label="Available">{yesNo(customer.isAvailable)}</Fact>
          <Fact label="Referral code">{customer.referralCode && <span className="font-mono text-xs">{customer.referralCode}</span>}</Fact>
          <Fact label="Referred by">
            {customer.referredBy && (
              <Link href={customerHref(customer.referredBy)} className="font-mono text-xs text-primary-ink hover:underline">
                {customer.referredBy}
              </Link>
            )}
          </Fact>
          <Fact label="Joined">{dateTime(customer.createdAt)}</Fact>
          <Fact label="Updated">{dateTime(customer.updatedAt)}</Fact>
          <Fact label="User ID">
            <span className="flex items-center font-mono text-xs">
              <span className="min-w-0">{customer.id}</span>
              <CopyButton value={customer.id} className="size-6" />
            </span>
          </Fact>
        </FactList>
      </PanelBody>
    </Panel>
  );
}
