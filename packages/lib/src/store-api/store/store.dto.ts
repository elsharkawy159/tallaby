import { z } from "zod";
import { cairoDaySchema, currencySchema, dateTimeSchema, moneySchema } from "../common.dto";
import { inventoryLineSchema } from "../inventory/inventory.dto";
import { orderStatusSchema } from "../orders/orders.dto";

/** The store itself and its numbers (ROADMAP.md F-17b). Wallet, payouts and secrets are never here. */

export const storeInfoSchema = z.object({
  id: z.string().describe("The store's id."),
  name: z.string().describe("Store name."),
  url: z.string().describe("The store's address: its own domain when it has one."),
  subdomain: z.string().describe("The part before .mytallaby.com."),
  customDomain: z.string().nullable().describe("The store's own domain, when it works."),
  description: z.string().nullable().describe("What the store says about itself."),
  category: z.object({ ar: z.string().nullable().describe("Arabic."), en: z.string().nullable().describe("English.") }).describe("What the store sells."),
  currency: currencySchema.describe("The currency of every price in this store, such as EGP or SAR. Never assume EGP."),
  defaultLanguage: z.enum(["ar", "en"]).describe("The language visitors see first."),
  timeZone: z.literal("Africa/Cairo").describe("The time zone every day in the API is counted in."),
  status: z.enum(["active", "archived", "suspended"]).describe("Only an active store can be changed."),
  website: z.enum(["draft", "published", "unpublished"]).describe("published: the website is live. draft: never published. unpublished: the seller turned it off."),
  contact: z
    .object({
      phone: z.string().nullable().describe("Phone shown on the store."),
      whatsapp: z.string().nullable().describe("WhatsApp number shown on the store."),
      email: z.string().nullable().describe("Email shown on the store."),
    })
    .describe("The store's own contact details."),
  createdAt: dateTimeSchema.describe("When the store was made (ISO 8601, UTC)."),
});

export const OVERVIEW_MAX_DAYS = 366;
export const OVERVIEW_DEFAULT_DAYS = 30;

const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;

export const getOverviewInputSchema = z
  .object({
    from: cairoDaySchema.optional().describe(`First day, as YYYY-MM-DD in Cairo time. Left out: ${OVERVIEW_DEFAULT_DAYS} days up to \`to\`.`),
    to: cairoDaySchema.optional().describe("Last day, included, as YYYY-MM-DD in Cairo time. Left out: today."),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, { path: ["to"], message: "must not be before `from`" })
  .refine((v) => !v.from || !v.to || dayNumber(v.to) - dayNumber(v.from) < OVERVIEW_MAX_DAYS, { path: ["from"], message: `at most ${OVERVIEW_MAX_DAYS} days at a time` });
export type GetOverviewInput = z.input<typeof getOverviewInputSchema>;

const periodSchema = z.object({
  orders: z.number().int().describe("Orders placed, without test orders and unfinished card payments. Cancelled orders count."),
  sales: moneySchema.describe("Sum of this store's items in those orders, without cancelled, returned and refunded ones. Delivery isn't included."),
});

export const overviewSchema = z.object({
  from: z.string().describe("First day, YYYY-MM-DD in Cairo time."),
  to: z.string().describe("Last day, included."),
  currency: currencySchema,
  ...periodSchema.shape,
  previous: periodSchema.describe("The same number of days right before, to compare."),
  ordersByStatus: z
    .array(z.object({ status: orderStatusSchema, orders: z.number().int().describe("Orders placed in these days that are at this step now.") }))
    .describe("Where those orders are now, unfinished card payments included. Steps with no orders are left out."),
  bestProducts: z
    .array(
      z.object({
        productId: z.string().describe("The product."),
        title: z.string().describe("Its title."),
        units: z.number().int().describe("Units sold."),
        orders: z.number().int().describe("Orders with it."),
        sales: moneySchema.describe("What it sold for."),
      }),
    )
    .describe("The products that sold for the most in these days, at most 5."),
  lowStock: z
    .object({
      count: z.number().int().describe("Live items at or below their low-stock level now."),
      items: z.array(inventoryLineSchema).describe("The lowest of them, at most 10."),
    })
    .describe("What is running out now, whatever the days asked for."),
});
export type Overview = z.infer<typeof overviewSchema>;
