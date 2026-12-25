// Relative: packages/lib tests import this file, where "@/" is not the admin app.
import { statusMeta } from "../../../components/admin-ui/status";
import type { Seller, SellerStatus } from "./sellers.types";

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
