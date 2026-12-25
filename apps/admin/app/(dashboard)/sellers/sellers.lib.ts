// Relative: packages/lib tests import this file, where "@/" is not the admin app.
import { statusMeta, type PillTone } from "../../../components/admin-ui/status";
import type { Seller, SellerStatus } from "./sellers.types";
import { formatCurrency as formatCurrencyValue, type CurrencyLabel } from "@workspace/lib";

/** A seller's store-wallet figure, in EGP (wallets are EGP since 0217). */
export const formatWalletBalance = (amount: string | number): string => formatCurrency(amount);

/** An amount in its order's own currency; missing means EGP. */
export const formatCurrency = (amount: string | number, currency?: string | null): string => {
  const numAmount = typeof amount === "string" ? parseFloat(amount) : amount;
  return formatCurrencyValue(numAmount, undefined, undefined, (currency || "EGP") as CurrencyLabel);
};

export const formatDate = (dateString: string): string => {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

export const formatDateTime = (dateString: string): string => {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const STATUS_COLORS: Record<PillTone, string> = {
  neutral: "bg-muted text-muted-foreground",
  primary: "bg-primary-soft text-primary-ink",
  warning: "bg-accent-soft text-accent-ink",
  success: "bg-success-soft text-success",
  danger: "bg-destructive-soft text-destructive-foreground",
};

/** Badge classes for the seller page; lists use `StatusBadge`. */
export const getStatusColor = (status: SellerStatus): string => STATUS_COLORS[statusMeta("seller", status).tone];

export const getStatusLabel = (status: SellerStatus): string => statusMeta("seller", status).label;

export const getStatusOptions = (): { value: SellerStatus; label: string }[] =>
  (["pending", "approved", "suspended", "restricted"] as const).map((value) => ({ value, label: getStatusLabel(value) }));

export const canApproveSeller = (seller: Seller): boolean => {
  return seller.status === "pending";
};

export const canSuspendSeller = (seller: Seller): boolean => {
  return seller.status === "approved";
};

export const canReactivateSeller = (seller: Seller): boolean => {
  return seller.status === "suspended";
};

export const getInitials = (name: string): string => {
  return name
    .split(" ")
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase()
    .substring(0, 2);
};

/** Short Arabic WhatsApp greeting that thanks a new seller and offers help. */
export const buildSellerWelcomeMessage = (
  seller: Pick<Seller, "businessName">,
  ownerName?: string | null
): string =>
  [
    `مرحباً ${ownerName?.trim() || seller.businessName}،`,
    `شكراً لفتح متجرك «${seller.businessName}» على طلبي (Tallaby.com).`,
    "نحن هنا لمساعدتك في أي استفسار أو مشكلة تواجهك، ونرحب باقتراحاتك لتطوير المنصة.",
    "",
    "فريق طلبي",
  ].join("\n");
