import {
  couponSchema,
  createCouponInputSchema,
  type CreateCouponInput,
  deleteCouponOutputSchema,
  listCouponsInputSchema,
  listCouponsOutputSchema,
  updateCouponInputSchema,
  type UpdateCouponInput,
} from "@workspace/lib/store-api";
import { createCoupon, deleteCoupon, listCoupons, updateCoupon } from "@workspace/lib/store-api/server";
import { dataOf, defineRoute, strictInput } from "../route";

/** Coupons (ROADMAP.md F-17a). */

const TAG = "Coupons";
const ID = "e4f1b6a8-3c7d-4a92-b05e-6d8c1f2e9a33";

const exampleCoupon = {
  id: ID,
  code: "WELCOME10",
  name: "Welcome offer",
  discountType: "percentage",
  discountValue: "10.00",
  minimumPurchase: "300.00",
  maximumDiscount: null,
  currency: "EGP",
  usageLimit: 100,
  usageCount: 0,
  perUserLimit: 1,
  productIds: null,
  showInCart: false,
  popup: null,
  allStores: false,
  isActive: true,
  state: "active",
  discountGiven: null,
  startsAt: "2026-12-03T09:30:00.000Z",
  expiresAt: "2027-01-01T00:00:00.000Z",
  createdAt: "2026-12-03T09:30:00.000Z",
};

export const couponRoutes = [
  defineRoute({
    method: "GET",
    path: "/coupons",
    operationId: "listCoupons",
    tag: TAG,
    summary: "List coupons",
    description: "The coupons that work in this store, newest first.",
    scope: "store.read",
    query: strictInput(listCouponsInputSchema),
    response: listCouponsOutputSchema,
    examples: { response: { data: [{ ...exampleCoupon, usageCount: 12, discountGiven: "420.00" }], nextCursor: null } },
    run: async (ctx, { raw }) => ({ body: await listCoupons(ctx, raw.query) }),
  }),
  defineRoute({
    method: "POST",
    path: "/coupons",
    operationId: "createCoupon",
    tag: TAG,
    summary: "Add a coupon",
    description: "It works as soon as `startsAt` has passed.",
    scope: "products.write",
    body: strictInput(createCouponInputSchema),
    response: dataOf(couponSchema),
    status: 201,
    examples: {
      request: {
        code: "WELCOME10",
        name: "Welcome offer",
        discountType: "percentage",
        discountValue: "10",
        minimumPurchase: "300",
        usageLimit: 100,
        perUserLimit: 1,
        expiresAt: "2027-01-01T00:00:00Z",
      },
      response: { data: exampleCoupon },
    },
    run: async (ctx, { raw }) => {
      const { data, invalidation } = await createCoupon(ctx, raw.body as CreateCouponInput);
      return { body: { data }, invalidation };
    },
  }),
  defineRoute({
    method: "PATCH",
    path: "/coupons/{id}",
    operationId: "updateCoupon",
    tag: TAG,
    summary: "Change a coupon",
    description: "Send only the fields to change; `isActive` turns it on or off.",
    scope: "products.write",
    body: strictInput(updateCouponInputSchema, "couponId"),
    response: dataOf(couponSchema),
    examples: { request: { isActive: false }, response: { data: { ...exampleCoupon, isActive: false, state: "off" } } },
    run: async (ctx, { id, raw }) => {
      const { data, invalidation } = await updateCoupon(ctx, { ...raw.body, couponId: id } as UpdateCouponInput);
      return { body: { data }, invalidation };
    },
  }),
  defineRoute({
    method: "DELETE",
    path: "/coupons/{id}",
    operationId: "deleteCoupon",
    tag: TAG,
    summary: "Delete a coupon",
    description: "A coupon that orders already used is turned off instead, and kept for their history.",
    scope: "products.write",
    response: dataOf(deleteCouponOutputSchema),
    examples: { response: { data: { couponId: ID, result: "deleted" } } },
    run: async (ctx, { id }) => {
      const { data, invalidation } = await deleteCoupon(ctx, { couponId: id });
      return { body: { data }, invalidation };
    },
  }),
];
