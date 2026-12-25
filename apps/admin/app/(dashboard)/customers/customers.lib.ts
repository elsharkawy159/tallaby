import type { Customer, CustomerCounts } from "./customers.types";
import { formatCurrency as formatCurrencyValue, type CurrencyLabel } from "@workspace/lib";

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

/** An amount in its order's own currency; missing means EGP. */
export function formatCurrency(amount: number, currency?: string | null): string {
  return formatCurrencyValue(amount, undefined, undefined, (currency || "EGP") as CurrencyLabel);
}

export function formatDate(date: string | null | undefined): string {
  if (!date) return "N/A";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(date));
}

export function formatDateShort(date: string | null | undefined): string {
  if (!date) return "N/A";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
  }).format(new Date(date));
}

export function getCustomerInitials(customer: Customer): string {
  if (customer.fullName) {
    const parts = customer.fullName.split(" ");
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return customer.fullName[0]?.toUpperCase() || "C";
  }
  return customer.email?.[0]?.toUpperCase() || "C";
}

export function getCustomerFullName(customer: Customer): string {
  if (customer.fullName) return customer.fullName;
  return customer.email || "Unknown";
}

export function getCustomerDisplayName(customer: Customer): string {
  const fullName = getCustomerFullName(customer);

  // Check if name is "Unknown User" or "Guest User"
  if (fullName === "Unknown User" || fullName === "Guest User") {
    // Use address name as fallback
    const address = customer.addresses?.[0];
    if (address?.fullName) {
      return address.fullName;
    }
  }

  return fullName;
}

export function getCustomerDisplayPhone(customer: Customer): string | null {
  // If customer has phone, use it
  if (customer.phone) {
    return customer.phone;
  }

  // Otherwise, use address phone as fallback
  const address = customer.addresses?.[0];
  return address?.phone || null;
}

export function getRoleBadgeVariant(
  role: string
): "default" | "secondary" | "outline" | "destructive" {
  switch (role) {
    case "admin":
      return "default";
    case "seller":
      return "secondary";
    case "support":
      return "outline";
    default:
      return "outline";
  }
}
