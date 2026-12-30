import type { LucideIcon } from "lucide-react";
import {
  AppWindow,
  BadgeCheck,
  CircleCheck,
  CircleDollarSign,
  CircleX,
  Gem,
  Gift,
  Globe,
  HandCoins,
  LayoutTemplate,
  MessageCircleQuestion,
  PackageX,
  ShoppingBag,
  Sparkles,
  Star,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import type { SellerNotificationType } from "@workspace/lib/notifications";
import type { Tone } from "@/components/seller-ui/layout";

/** Each notification's icon and colour in the bell. Exhaustive: a new type fails the build until it gets one. */
export const NOTIFICATION_LOOK: Record<SellerNotificationType, { icon: LucideIcon; tone: Tone }> = {
  order_created: { icon: ShoppingBag, tone: "primary" },
  top_up_approved: { icon: Wallet, tone: "success" },
  top_up_rejected: { icon: Wallet, tone: "danger" },
  question_received: { icon: MessageCircleQuestion, tone: "info" },
  review_received: { icon: Star, tone: "accent" },
  carrier_shipment_failed: { icon: PackageX, tone: "danger" },
  carrier_needs_attention: { icon: TriangleAlert, tone: "accent" },
  deposit_reported: { icon: HandCoins, tone: "accent" },
  deposit_paid: { icon: HandCoins, tone: "success" },
  whatsapp_order_confirmed: { icon: CircleCheck, tone: "success" },
  whatsapp_order_cancelled: { icon: CircleX, tone: "danger" },
  referral_commission_earned: { icon: HandCoins, tone: "success" },
  referral_payout_paid: { icon: HandCoins, tone: "success" },
  referral_payout_rejected: { icon: HandCoins, tone: "danger" },
  welcome_gift_granted: { icon: Gift, tone: "success" },
  welcome_gift_expiring: { icon: Gift, tone: "accent" },
  welcome_gift_expired: { icon: Gift, tone: "neutral" },
  low_stock: { icon: PackageX, tone: "accent" },
  admin_message: { icon: Sparkles, tone: "solid" },
  plan_renewed: { icon: Gem, tone: "success" },
  plan_renewal_failed: { icon: Gem, tone: "danger" },
  plan_ended: { icon: Gem, tone: "accent" },
  app_renewed: { icon: AppWindow, tone: "success" },
  app_renewal_failed: { icon: AppWindow, tone: "danger" },
  app_ended: { icon: AppWindow, tone: "accent" },
  theme_request_updated: { icon: LayoutTemplate, tone: "info" },
  first_order_top_up: { icon: Wallet, tone: "accent" },
  top_up_reminder: { icon: Wallet, tone: "accent" },
  tallaby_pay_sale_credited: { icon: CircleDollarSign, tone: "primary" },
  tallaby_pay_earnings_available: { icon: CircleDollarSign, tone: "success" },
  tallaby_pay_refunded: { icon: CircleDollarSign, tone: "accent" },
  tallaby_pay_refund_declined: { icon: CircleDollarSign, tone: "info" },
  tallaby_pay_payout_paid: { icon: HandCoins, tone: "success" },
  tallaby_pay_payout_rejected: { icon: HandCoins, tone: "danger" },
  tallaby_pay_kyc_verified: { icon: BadgeCheck, tone: "success" },
  tallaby_pay_kyc_rejected: { icon: BadgeCheck, tone: "danger" },
  domain_live: { icon: Globe, tone: "success" },
  domain_failed_refunded: { icon: Globe, tone: "danger" },
  domain_verify_email: { icon: Globe, tone: "accent" },
  domain_renewal_due: { icon: Globe, tone: "info" },
  domain_renewed: { icon: Globe, tone: "success" },
  domain_renewal_failed: { icon: Globe, tone: "danger" },
  domain_expired: { icon: Globe, tone: "danger" },
  supplier_price_low: { icon: TriangleAlert, tone: "accent" },
  supplier_disconnected: { icon: AppWindow, tone: "danger" },
};

export type NotificationDay = "today" | "yesterday" | "older";

/** Which heading a notification falls under, by the viewer's own calendar day. */
export function notificationDay(createdAt: string, now: Date = new Date()): NotificationDay {
  const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(new Date(createdAt))) / 86_400_000);
  if (days <= 0) return "today";
  return days === 1 ? "yesterday" : "older";
}
