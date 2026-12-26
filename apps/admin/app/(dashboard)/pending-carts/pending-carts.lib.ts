import type { PendingCart } from "./pending-carts.types";
import { realEmail, realName } from "@workspace/lib/customers";
import { getStorefrontBaseUrl } from "../products/products.lib";

type CartCustomer = Pick<PendingCart, "user" | "fallbackName">;

/** The account's name, else the one on the checkout or the address; never "Guest User". Null when nobody gave one. */
const cartName = (cart: CartCustomer): string | null => realName(cart.user?.fullName) ?? realName(cart.fallbackName);

export const getCustomerName = (cart: CartCustomer): string =>
  cartName(cart) ?? (cart.user && !cart.user.isGuest ? "No name" : "Guest");

/** Null for guests, whose made-up `guest_<uid>@temp.local` address can't receive mail. */
export const getContactEmail = (cart: PendingCart): string | null => realEmail(cart.user?.email);

export const getCustomerInitials = (cart: PendingCart): string => {
  const name = cartName(cart);
  if (!name) return "?";
  const parts = name.split(" ").filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

export const shortenId = (id: string): string => {
  return id.slice(0, 8);
};

/** "Design: Lemon (Cute Print)" → { name: "Design", value: "Lemon (Cute Print)" }. */
export const parseVariantOption = (
  option: string,
): { name: string | null; value: string } => {
  const separator = option.indexOf(":");
  if (separator <= 0) return { name: null, value: option };
  return {
    name: option.slice(0, separator).trim(),
    value: option.slice(separator + 1).trim() || option,
  };
};

/** The phone we'd message: the account's, else the one on the checkout or the address. */
export const getCartContactPhone = (cart: PendingCart): string | null =>
  cart.user?.phone?.trim() || cart.fallbackPhone?.trim() || null;

const REMINDER_ITEM_LIMIT = 5;

/** Egyptian-Arabic WhatsApp nudge listing the cart contents. */
export const buildCartReminderMessage = (cart: PendingCart): string => {
  const firstName = cartName(cart)?.split(/\s+/)[0];
  const greeting = firstName ? `أهلاً ${firstName}` : "أهلاً بيك";

  const activeItems = cart.items.filter((item) => !item.savedForLater);
  const listed = activeItems.slice(0, REMINDER_ITEM_LIMIT).map((item) => {
    const variant =
      item.variantTitle && item.variantTitle !== item.productTitle
        ? ` (${item.variantTitle})`
        : "";
    return `• ${item.productTitle}${variant} × ${item.quantity}`;
  });
  const remaining = activeItems.length - listed.length;
  if (remaining > 0) listed.push(`• و${remaining} منتجات تانية`);

  return [
    greeting,
    "معاك فريق طلبي",
    "",
    "لاحظنا إن عندك منتجات لسه مستنياك في سلة التسوق ولسه الطلب ما اكتملش",
    ...(listed.length ? ["", ...listed] : []),
    "",
    "لو واجهتك أي مشكلة وانت بتعمل الطلب، أو محتاج أي مساعدة أو استفسار، رد علينا هنا على طول وهنساعدك فوراً",
    "",
    `تقدر تكمل طلبك من هنا: ${getStorefrontBaseUrl()}/cart`,
    "",
    "شكراً ليك",
  ].join("\n");
};
