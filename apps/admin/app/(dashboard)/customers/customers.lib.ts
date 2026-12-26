import type { CustomerCounts } from "./customers.types";
import { realEmail, realName } from "@workspace/lib/customers";

/** Whose accounts the list shows; `registered` is the default. */
export const CUSTOMER_ACCOUNTS = ["registered", "guest", "all"] as const;
export type CustomerAccount = (typeof CUSTOMER_ACCOUNTS)[number];

export const CUSTOMERS_VIEWS = ["all", "high-value", "new", "unverified", "suspended"] as const;
export type CustomersView = (typeof CUSTOMERS_VIEWS)[number];

const COUNT_KEYS = ["total", "newToday", "newThisMonth", "newRecent", "unverified", "suspended", "highValue"] as const;

/** The rows of `customerCountsSql` (customers.query.ts), plus their sum under `all`. */
export function customerCountsByAccount(rows: unknown): Record<CustomerAccount, CustomerCounts> {
  const list = (Array.isArray(rows) ? rows : []) as Record<string, unknown>[];
  const pick = (guest: boolean) => {
    const row = list.find((item) => item.is_guest === guest);
    return Object.fromEntries(COUNT_KEYS.map((key) => [key, Number(row?.[key] ?? 0)])) as unknown as CustomerCounts;
  };
  const registered = pick(false);
  const guest = pick(true);
  const all = Object.fromEntries(COUNT_KEYS.map((key) => [key, registered[key] + guest[key]])) as unknown as CustomerCounts;
  return { registered, guest, all };
}

type NamedCustomer = {
  fullName: string | null;
  email: string | null;
  isGuest: boolean;
  addresses?: { fullName: string }[];
};

/** The account's name, else the one on their address (guests have none), else a real email. Never a guest's made-up email. */
export function getCustomerDisplayName(customer: NamedCustomer): string {
  const name = realName(customer.fullName);
  return (
    (name === "Unknown User" ? null : name) ??
    realName(customer.addresses?.[0]?.fullName) ??
    realEmail(customer.email) ??
    (customer.isGuest ? "Guest" : "No name")
  );
}

export function getCustomerInitials(customer: NamedCustomer): string {
  const words = getCustomerDisplayName(customer).split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? words[words.length - 1]![0] : "";
  return `${first}${last}`.toUpperCase();
}

export function getCustomerDisplayPhone(customer: { phone: string | null; addresses?: { phone: string }[] }): string | null {
  // If customer has phone, use it
  if (customer.phone) {
    return customer.phone;
  }

  // Otherwise, use address phone as fallback
  const address = customer.addresses?.[0];
  return address?.phone || null;
}

/** The line under a customer's name: a real email, else the phone, else "Guest". A guest's made-up email never shows. */
export function getCustomerContact(customer: { email: string | null; phone: string | null; isGuest: boolean; addresses?: { phone: string }[] }): string | null {
  return realEmail(customer.email) ?? getCustomerDisplayPhone(customer) ?? (customer.isGuest ? "Guest" : null);
}
