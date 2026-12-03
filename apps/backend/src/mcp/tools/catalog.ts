import { z } from "zod";
import {
  createCouponInputSchema,
  deleteCouponInputSchema,
  deleteCouponOutputSchema,
  listCouponsInputSchema,
  listInventoryInputSchema,
  previewPriceChangeInputSchema,
  StoreApiError,
  updateCouponInputSchema,
  updateInventoryInputSchema,
  type ApiCoupon,
} from "@workspace/lib/store-api";
import {
  applyPriceChange,
  createCoupon,
  deleteCoupon,
  listCoupons,
  listInventory,
  previewPriceChange,
  updateCoupon,
  updateInventory,
} from "@workspace/lib/store-api/server";
import { loadApiStore } from "@workspace/lib/store-api/context/server";
import type { AgentActor } from "@workspace/lib/agents";
import { storeContext } from "../context";
import { mapFew } from "../map-few.lib";
import { compact, inputs, outputs, pageCurrency } from "../output.lib";
import { ADD, defineTool, orPreview, READ, REPLACE } from "../tool";

/** Stock, bulk prices and coupons (ROADMAP.md F-29g) over the store services. */

// ── Stock ───────────────────────────────────────────────────────────────────

const stockShape = listInventoryInputSchema.shape;
const PREVIEW_LINES = 20;

export const stockRowSchema = z.object({
  productId: z.string(),
  variantId: z.string().optional(),
  title: z.string(),
  variantTitle: z.string().optional(),
  sku: z.string().optional(),
  status: z.string(),
  tracking: z.string().describe("Only tracked stock can be changed."),
  stock: z.number().optional().describe("Units left; left out when it isn't counted."),
  lowStockLevel: z.number(),
  isLow: z.boolean(),
});

// ── Coupons ─────────────────────────────────────────────────────────────────

const couponShape = createCouponInputSchema.shape;
const couponChanges = updateCouponInputSchema.shape;
const COUPON_PRODUCTS = 20;

/** What a coupon costs the seller, and who can use it: a change waits for their yes. Its name and where it shows don't. */
const COUPON_VALUE_FIELDS = [
  "code",
  "discountType",
  "discountValue",
  "minimumPurchase",
  "maximumDiscount",
  "usageLimit",
  "perUserLimit",
  "productIds",
  "startsAt",
  "expiresAt",
] as const;

const discountText = (type: string, value: string, currency: string) => (type === "percentage" ? `${value}%` : `${value} ${currency}`);

async function findCoupon(actor: AgentActor, storeId: string, couponId: string): Promise<ApiCoupon> {
  const ctx = storeContext(actor, storeId);
  let cursor: string | undefined;
  do {
    const page = await listCoupons(ctx, { limit: 100, cursor });
    const coupon = page.data.find(({ id }) => id === couponId.toLowerCase());
    if (coupon) return coupon;
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  throw new StoreApiError("not_found", "Coupon not found in this store.");
}

const couponRowSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  state: z.string().describe("active, scheduled, expired, used_up or off."),
  isActive: z.boolean(),
  discountType: z.string(),
  discountValue: z.string().describe("The percent, or the amount."),
  minimumPurchase: outputs.money.optional(),
  maximumDiscount: outputs.money.optional(),
  currency: outputs.currency,
  usageLimit: z.number().optional().describe("Left out: no limit."),
  usageCount: z.number(),
  perUserLimit: z.number().optional(),
  productIds: z.array(z.string()).optional().describe(`Left out: every product. At most ${COUPON_PRODUCTS} are listed.`),
  productCount: z.number().optional(),
  showInCart: z.boolean(),
  popup: z.object({ trigger: z.string(), durationMinutes: z.number() }).optional(),
  allStores: z.literal(true).optional().describe("Works in every store of the seller."),
  discountGiven: outputs.money.optional().describe("What it took off this store's orders in all."),
  startsAt: z.string(),
  expiresAt: z.string(),
});

const toCoupon = ({ createdAt: _createdAt, productIds, allStores, ...coupon }: Omit<ApiCoupon, "currency"> & { currency?: string }): z.input<typeof couponRowSchema> =>
  compact({
    ...coupon,
    productIds: productIds?.slice(0, COUPON_PRODUCTS),
    productCount: productIds?.length,
    allStores: allStores ? (true as const) : undefined,
  });

const couponInputs = {
  code: couponShape.code,
  name: couponShape.name,
  discountType: couponShape.discountType,
  discountValue: couponShape.discountValue,
  minimumPurchase: couponShape.minimumPurchase,
  maximumDiscount: couponShape.maximumDiscount,
  usageLimit: couponShape.usageLimit,
  perUserLimit: couponShape.perUserLimit,
  productIds: couponShape.productIds,
  showInCart: couponShape.showInCart,
  popup: couponShape.popup,
  startsAt: inputs.time.optional().describe("ISO 8601 with a time zone. Left out: now."),
  expiresAt: inputs.time.describe("When it stops, ISO 8601 with a time zone."),
};

// ── Prices ──────────────────────────────────────────────────────────────────

const priceShape = previewPriceChangeInputSchema.shape;
const PRICE_SAMPLE = 10;

export const catalogTools = [
  defineTool({
    name: "list_inventory",
    title: "List stock",
    description: "Stock of each product, one row per variant. lowStock: true gives only what is running out or sold out.",
    input: z.strictObject({
      storeId: inputs.store,
      lowStock: stockShape.lowStock,
      productId: stockShape.productId,
      search: stockShape.search,
      limit: inputs.limit,
      cursor: inputs.cursor,
    }),
    output: z.object({ items: z.array(stockRowSchema), nextCursor: outputs.nextCursor }),
    scope: "store.read",
    write: false,
    annotations: READ,
    run: async ({ storeId, ...args }, actor) => {
      const page = await listInventory(storeContext(actor, storeId), args);
      return { data: { items: page.data.map(compact), nextCursor: page.nextCursor } };
    },
  }),

  defineTool({
    name: "update_inventory",
    title: "Change stock",
    description:
      "Sets or adjusts the stock of up to 100 items; all of them change, or none. Use adjust for goods that arrived and set after a count. Numbers come from the seller. More than 10 items answer with a preview and change nothing until confirm_action.",
    input: z.strictObject({ storeId: inputs.store, lines: updateInventoryInputSchema.shape.lines, reason: updateInventoryInputSchema.shape.reason }),
    output: orPreview({
      changed: z.number(),
      lines: z.array(z.object({ productId: z.string(), variantId: z.string().optional(), before: z.number(), after: z.number() })),
    }),
    scope: "products.write",
    write: true,
    annotations: { ...REPLACE, idempotentHint: false },
    bulk: {
      items: ({ lines }) => lines.length,
      preview: async ({ storeId, lines }, actor) => {
        const ctx = storeContext(actor, storeId);
        const shown = await mapFew(lines.slice(0, PREVIEW_LINES), async (line) => {
          const { data } = await listInventory(ctx, { productId: line.productId, limit: 100 });
          const row = data.find((item) => (item.variantId ?? null) === (line.variantId?.toLowerCase() ?? null));
          const before = row?.stock ?? null;
          return compact({
            title: row ? [row.title, row.variantTitle].filter(Boolean).join(" / ") : `${line.productId} (not found)`,
            before,
            after: line.set ?? (before === null ? null : before + (line.adjust ?? 0)),
          });
        });
        return { summary: `Change the stock of ${lines.length} items.`, details: { lines: shown, count: lines.length } };
      },
    },
    run: async ({ storeId, ...args }, actor) => {
      const { data, invalidation } = await updateInventory(storeContext(actor, storeId), args);
      return { data: { changed: data.changed, lines: data.lines.map(compact) }, resultRef: { changed: data.changed }, invalidation };
    },
  }),

  defineTool({
    name: "change_prices",
    title: "Change many prices",
    description:
      "Raises or lowers the prices of some products, one store category or the whole store, by a percent or an amount. Crossed-out prices and variants move with them. It always answers with a preview (how many, examples before and after) and changes nothing until confirm_action. If a price changed in between, confirming is refused: preview again.",
    input: z.strictObject({
      storeId: inputs.store,
      productIds: priceShape.productIds,
      storeCategoryId: priceShape.storeCategoryId,
      all: priceShape.all,
      direction: priceShape.direction,
      mode: priceShape.mode,
      value: priceShape.value,
      roundWhole: priceShape.roundWhole,
    }),
    output: orPreview({ changed: z.number(), unchanged: z.number(), skipped: z.number(), variantsChanged: z.number() }),
    scope: "products.write",
    write: true,
    annotations: { ...REPLACE, idempotentHint: false },
    bulk: {
      items: () => 1,
      always: () => true,
      preview: async ({ storeId, ...args }, actor) => {
        const plan = await previewPriceChange(storeContext(actor, storeId), { ...args, sampleSize: PRICE_SAMPLE });
        if (plan.changed === 0) {
          throw new StoreApiError("not_allowed", "No price would change.", { matched: plan.matched, unchanged: plan.unchanged, skipped: plan.skipped.slice(0, PRICE_SAMPLE) });
        }
        const step = args.mode === "percent" ? `${args.value}%` : `${args.value} ${plan.currency}`;
        return {
          summary: `${args.direction === "increase" ? "Raise" : "Lower"} the prices of ${plan.changed} products by ${step}.`,
          details: {
            currency: plan.currency,
            changed: plan.changed,
            unchanged: plan.unchanged,
            skipped: plan.skippedCount,
            examples: plan.sample.map(({ title, before, after }) => compact({ title, before: before.price, after: after.price, crossedOutAfter: after.compareAtPrice })),
          },
          guard: { previewHash: plan.previewHash },
        };
      },
    },
    run: async ({ storeId, ...args }, actor, guard) => {
      // Never without the preview's hash: that is what ties the write to what the seller saw.
      if (typeof guard?.previewHash !== "string") throw new StoreApiError("conflict", "Preview the change first.");
      const { data, invalidation } = await applyPriceChange(storeContext(actor, storeId), { ...args, previewHash: guard.previewHash });
      const counts = { changed: data.changed, unchanged: data.unchanged, skipped: data.skippedCount, variantsChanged: data.variantsChanged };
      return { data: counts, resultRef: counts, invalidation };
    },
  }),

  defineTool({
    name: "list_coupons",
    title: "List coupons",
    description: "The store's coupons, newest first, with how often each was used.",
    input: z.strictObject({
      storeId: inputs.store,
      isActive: listCouponsInputSchema.shape.isActive,
      search: listCouponsInputSchema.shape.search,
      limit: inputs.limit,
      cursor: inputs.cursor,
    }),
    output: z.object({ currency: outputs.currency, coupons: z.array(couponRowSchema), nextCursor: outputs.nextCursor }),
    scope: "store.read",
    write: false,
    annotations: READ,
    run: async ({ storeId, ...args }, actor) => {
      const page = await listCoupons(storeContext(actor, storeId), args);
      const { currency, rows } = pageCurrency(page.data);
      return { data: { ...(currency && { currency }), coupons: rows.map(toCoupon), nextCursor: page.nextCursor } };
    },
  }),

  defineTool({
    name: "create_coupon",
    title: "Make a coupon",
    description:
      "Makes a coupon for this store and turns it on at once. The code, the discount, the limits and the end date come from the seller. It always answers with a preview and changes nothing until confirm_action.",
    input: z.strictObject({ storeId: inputs.store, ...couponInputs }),
    output: orPreview(couponRowSchema.shape),
    scope: "products.write",
    write: true,
    annotations: ADD,
    bulk: {
      items: () => 0,
      always: () => true,
      preview: async ({ storeId, ...args }, actor) => {
        const { currency } = await loadApiStore(storeContext(actor, storeId), { forWrite: true });
        return { summary: `Make the coupon ${args.code}: ${discountText(args.discountType, args.discountValue, currency)} off, and turn it on.`, details: compact({ currency, ...args }) };
      },
    },
    run: async ({ storeId, ...args }, actor) => {
      const { data, invalidation } = await createCoupon(storeContext(actor, storeId), args);
      return { data: toCoupon(data), resultRef: { couponId: data.id, code: data.code }, invalidation };
    },
  }),

  defineTool({
    name: "update_coupon",
    title: "Edit a coupon",
    description:
      "Changes a coupon, or turns it on or off with isActive. Send only the fields to change; productIds replaces the whole list. Turning it on, or changing its code, discount, limits, products or dates answers with a preview and changes nothing until confirm_action.",
    input: z.strictObject({
      storeId: inputs.store,
      couponId: deleteCouponInputSchema.shape.couponId,
      isActive: couponChanges.isActive,
      code: couponChanges.code,
      name: couponChanges.name,
      discountType: couponChanges.discountType,
      discountValue: couponChanges.discountValue,
      minimumPurchase: couponChanges.minimumPurchase,
      maximumDiscount: couponChanges.maximumDiscount,
      usageLimit: couponChanges.usageLimit,
      perUserLimit: couponChanges.perUserLimit,
      productIds: couponChanges.productIds,
      showInCart: couponChanges.showInCart,
      popup: couponChanges.popup,
      startsAt: inputs.time.optional().describe("ISO 8601 with a time zone."),
      expiresAt: inputs.time.optional().describe("ISO 8601 with a time zone."),
    }),
    output: orPreview(couponRowSchema.shape),
    scope: "products.write",
    write: true,
    annotations: REPLACE,
    bulk: {
      items: () => 0,
      always: (args) => args.isActive === true || COUPON_VALUE_FIELDS.some((field) => args[field] !== undefined),
      preview: async ({ storeId, couponId, ...args }, actor) => {
        const { currency } = await loadApiStore(storeContext(actor, storeId), { forWrite: true });
        const coupon = await findCoupon(actor, storeId, couponId);
        const before = toCoupon(coupon) as Record<string, unknown>;
        const after = compact(args);
        return {
          summary: `Change the coupon ${coupon.code} (${discountText(coupon.discountType, coupon.discountValue, currency)} off${coupon.isActive ? "" : ", turned off now"}).`,
          details: { currency, before: Object.fromEntries(Object.keys(after).map((field) => [field, before[field] ?? null])), after },
        };
      },
    },
    run: async ({ storeId, ...args }, actor) => {
      const { data, invalidation } = await updateCoupon(storeContext(actor, storeId), args);
      return { data: toCoupon(data), resultRef: { couponId: data.id, fields: Object.keys(args).filter((key) => key !== "couponId") }, invalidation };
    },
  }),

  defineTool({
    name: "delete_coupon",
    title: "Delete a coupon",
    description: "Deletes a coupon no order used; one that was used is turned off instead and kept for its orders. Ask the seller first.",
    input: z.strictObject({ storeId: inputs.store, couponId: deleteCouponInputSchema.shape.couponId }),
    output: deleteCouponOutputSchema,
    scope: "products.write",
    write: true,
    annotations: REPLACE,
    run: async ({ storeId, couponId }, actor) => {
      const { data, invalidation } = await deleteCoupon(storeContext(actor, storeId), { couponId });
      return { data, resultRef: data, invalidation };
    },
  }),
];
