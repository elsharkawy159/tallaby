import { z } from "zod";
import { COUPON_POPUP_MAX_MINUTES, COUPON_POPUP_TRIGGERS } from "../../orders/coupon-popup.lib";
import { SELLER_COUPON_DISCOUNT_TYPES } from "../../orders/coupon-scope.lib";
import { currencySchema, cursorSchema, dateTimeSchema, limitSchema, listOf, moneyInputSchema, moneySchema } from "../common.dto";

/** Coupons of one store (ROADMAP.md F-17b). */

export const COUPON_STATES = ["active", "scheduled", "expired", "used_up", "off"] as const;

const couponIdSchema = z.guid().describe("The coupon's `id` (not its code). Get it from the coupons list.");

const popupSchema = z.object({
  trigger: z.enum(COUPON_POPUP_TRIGGERS).describe("When the store shows it: enter (on arrival), exit (on leaving) or random."),
  durationMinutes: z.number().int().min(1).max(COUPON_POPUP_MAX_MINUTES).describe("Minutes the visitor has to use the code."),
});

export const listCouponsInputSchema = z.object({
  isActive: z.boolean().optional().describe("true: only coupons that are turned on. false: only coupons that are turned off."),
  search: z.string().trim().min(1).max(80).optional().describe("Part of the code or the name."),
  limit: limitSchema,
  cursor: cursorSchema,
});
export type ListCouponsInput = z.input<typeof listCouponsInputSchema>;

const fields = {
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,24}$/, "must be 3 to 24 letters, digits, - or _")
    .describe("What customers type, 3 to 24 letters, digits, - or _. Saved in capitals. A code works once across Tallaby, so it can be taken."),
  name: z.string().trim().min(1).max(80).describe("A name only the seller sees."),
  discountType: z.enum(SELLER_COUPON_DISCOUNT_TYPES).describe("percentage: a percent off. fixed_amount: an amount off. free_shipping: no delivery fee on this store."),
  discountValue: moneyInputSchema.describe('For percentage: the percent, up to "90". For fixed_amount: the amount in the store\'s currency. For free_shipping: send "0" (it is saved as 0).'),
  minimumPurchase: moneyInputSchema.nullable().describe("Smallest order it works on, or null for any."),
  maximumDiscount: moneyInputSchema.nullable().describe("Most a percentage coupon takes off, or null for no cap."),
  usageLimit: z.number().int().positive().max(1_000_000).nullable().describe("How many times it can be used in all, or null for no limit."),
  perUserLimit: z.number().int().positive().max(1_000_000).nullable().describe("How many times one customer can use it, or null for no limit."),
  productIds: z.array(z.guid()).max(500).nullable().describe("Only these products of this store, or null for every product."),
  showInCart: z.boolean().describe("List the coupon in the store's cart."),
  popup: popupSchema.nullable().describe("Show the coupon in a pop-up on the store, or null."),
  startsAt: z.iso.datetime({ offset: true }).describe("When it starts working (ISO 8601 with a time zone)."),
  expiresAt: z.iso.datetime({ offset: true }).describe("When it stops working (ISO 8601 with a time zone)."),
};

export const createCouponInputSchema = z.object({
  ...fields,
  minimumPurchase: fields.minimumPurchase.default(null),
  maximumDiscount: fields.maximumDiscount.default(null),
  usageLimit: fields.usageLimit.default(null),
  perUserLimit: fields.perUserLimit.default(null),
  productIds: fields.productIds.default(null),
  showInCart: fields.showInCart.default(false),
  popup: fields.popup.default(null),
  startsAt: fields.startsAt.optional().describe("When it starts working (ISO 8601 with a time zone). Left out: now."),
});
export type CreateCouponInput = z.input<typeof createCouponInputSchema>;

export const updateCouponInputSchema = z
  .object({ couponId: couponIdSchema, ...fields, isActive: z.boolean().describe("Turn the coupon on or off.") })
  .partial()
  .required({ couponId: true })
  .refine((v) => Object.entries(v).some(([key, value]) => key !== "couponId" && value !== undefined), { message: "Send at least one field to change." });
export type UpdateCouponInput = z.input<typeof updateCouponInputSchema>;

export const setCouponActiveInputSchema = z.object({ couponId: couponIdSchema, isActive: z.boolean().describe("true turns it on, false turns it off.") });
export const deleteCouponInputSchema = z.object({ couponId: couponIdSchema });

export const couponSchema = z.object({
  id: z.string().describe("The coupon's id, used to change or delete it."),
  code: z.string().describe("What customers type."),
  name: z.string().describe("The seller's own name for it."),
  discountType: fields.discountType,
  discountValue: moneySchema.describe("The percent for percentage, the amount in `currency` for fixed_amount, or 0 for free_shipping."),
  minimumPurchase: moneySchema.nullable().describe("Smallest order it works on, or null."),
  maximumDiscount: moneySchema.nullable().describe("Most it takes off, or null."),
  currency: currencySchema,
  usageLimit: z.number().int().nullable().describe("Uses allowed in all, or null."),
  usageCount: z.number().int().describe("Times it was used."),
  perUserLimit: z.number().int().nullable().describe("Uses allowed per customer, or null."),
  productIds: z.array(z.string()).nullable().describe("The products it works on, or null for every product."),
  showInCart: z.boolean().describe("Listed in the store's cart."),
  popup: popupSchema.nullable().describe("The store's coupon pop-up, or null."),
  allStores: z.boolean().describe("True: it works in every store of the seller. With more than one store it can only be changed in the Tallaby dashboard."),
  isActive: z.boolean().describe("Turned on. It can still be too early, expired or used up: see `state`."),
  state: z.enum(COUPON_STATES).describe("Whether it works now: active, scheduled (not started), expired, used_up or off."),
  discountGiven: moneySchema.nullable().describe("What it took off this store's orders in all; null right after a change (read the list for it)."),
  startsAt: dateTimeSchema.describe("When it starts (ISO 8601, UTC)."),
  expiresAt: dateTimeSchema.describe("When it stops (ISO 8601, UTC)."),
  createdAt: dateTimeSchema.nullable().describe("When it was made (ISO 8601, UTC)."),
});

export const listCouponsOutputSchema = listOf(couponSchema);

export const setCouponActiveOutputSchema = z.object({ couponId: z.string().describe("The coupon."), isActive: z.boolean().describe("Its setting now.") });

export const deleteCouponOutputSchema = z.object({
  couponId: z.string().describe("The coupon."),
  result: z.enum(["deleted", "turned_off"]).describe("turned_off: orders already used it, so it is kept for their history and no longer works."),
});

export type ApiCoupon = z.infer<typeof couponSchema>;
