import { createHash } from "node:crypto";
import { z } from "zod";
import { designSkill, matchPlaceNames, settingsSkill, shippingSkill, type AnyAgentTool } from "@workspace/agent/skills";
import { invalidateStorefront, mergeInvalidations } from "@workspace/cache/invalidate";
import { and, db, eq, isNull, stores } from "@workspace/db";
import { parseStoreCurrency } from "@workspace/lib";
import type { AgentActor } from "@workspace/lib/agents";
import { placeLabel } from "@workspace/lib/places";
import { getOverviewInputSchema, StoreApiError } from "@workspace/lib/store-api";
import { loadApiStore } from "@workspace/lib/store-api/context/server";
import { getOverview } from "@workspace/lib/store-api/server";
import { getStoreShipping, saveStoreShippingZone } from "@workspace/lib/stores/server";
import { skillContext, storeContext } from "../context";
import { compact, inputs, outputs } from "../output.lib";
import { defineTool, orPreview, READ, REPLACE } from "../tool";
import { stockRowSchema } from "./catalog";

/**
 * The store itself (ROADMAP.md F-29e, F-29g): its numbers, delivery, contact
 * details, search texts, return policy, and its draft colours and fonts. Most
 * wrap the assistant's own skills (packages/agent), which check the store.
 */

const skills = [settingsSkill(), shippingSkill(), designSkill()];

function skillTool(name: string): AnyAgentTool {
  const tool = skills.flatMap((skill) => skill.tools).find((item) => item.name === name);
  if (!tool) throw new Error(`Unknown skill tool "${name}"`);
  return tool;
}

/** A skill's own full check of the input. */
function skillInput(name: string, args: unknown): unknown {
  const input = skillTool(name).input.safeParse(args);
  if (input.success) return input.data;
  const [first] = input.error.issues;
  throw new StoreApiError("validation_failed", first?.message === "nothing_to_change" ? "Send at least one field to change." : `${first?.path.join(".") || "input"}: ${first?.message ?? "not valid"}`);
}

async function runSkill(actor: AgentActor, storeId: string, name: string, args: unknown) {
  return skillTool(name).run(skillContext(actor, storeId), skillInput(name, args));
}

type Settings = { contact: Record<string, string | null>; social: { platform: string; url: string; enabled: boolean }[]; returnPolicy: string | null };

/** The settings as they are, for a preview. The input is checked and the store must be one that can be changed. */
async function settingsBefore(actor: AgentActor, storeId: string, name: string, args: unknown): Promise<Settings> {
  skillInput(name, args);
  await loadApiStore(storeContext(actor, storeId), { forWrite: true });
  return (await runSkill(actor, storeId, "get_store_settings", {})).data as Settings;
}

/** A settings change the seller must see first: a wrong phone, link or policy reaches every visitor. */
const always = { items: () => 0, always: () => true } as const;

/** A skill's input fields, for the tool's own schema: the fonts and social platforms live in the skill. */
const skillShape = (name: string) => (skillTool(name).input as unknown as z.ZodObject).shape as Record<string, z.ZodType>;
const choicesOf = (name: string, field: string) => skillShape(name)[field] as z.ZodEnum<Record<string, string>>;

const saved = z.object({ saved: z.literal(true) });
const savedOrPreview = orPreview(saved.shape);

// ── Delivery ────────────────────────────────────────────────────────────────

const zoneSchema = z.object({
  id: z.string(),
  nameAr: z.string(),
  nameEn: z.string().optional(),
  places: z.array(z.string()),
  price: z.number(),
  freeOver: z.number().optional().describe("Free above this order total."),
  deliveryDaysMin: z.number(),
  deliveryDaysMax: z.number(),
  codEnabled: z.boolean().describe("Cash on delivery."),
  enabled: z.boolean(),
});

async function shippingOf(actor: AgentActor, storeId: string) {
  const shipping = await getStoreShipping(actor.sellerId, storeId);
  if (!shipping) throw new StoreApiError("not_found", "Store not found.");
  return shipping;
}

const toZone = ({ places, ...zone }: Awaited<ReturnType<typeof shippingOf>>["zones"][number]): z.input<typeof zoneSchema> =>
  compact({ ...zone, places: places.map((key) => placeLabel(key, "ar")) });

const zonesHash = (zones: readonly unknown[]) => createHash("sha256").update(JSON.stringify(zones)).digest("hex");

const ZONE_ERRORS: Record<string, StoreApiError> = {
  not_found: new StoreApiError("not_found", "Delivery zone not found in this store."),
  store_read_only: new StoreApiError("store_read_only", "This store is archived or suspended, so it can only be read."),
  overlap: new StoreApiError("conflict", "One of these places is already in another delivery zone of the store."),
  too_many_zones: new StoreApiError("not_allowed", "The store has the most delivery zones it can have."),
  invalid_input: new StoreApiError("validation_failed", "The zone is not valid: check the days (the longest can't be before the shortest) and the price."),
};

const withoutId = ({ id: _id, ...zone }: z.input<typeof zoneSchema>) => zone;

type ZoneArgs = {
  storeId: string;
  zoneId?: string;
  nameAr?: string;
  nameEn?: string;
  placeNames?: string[];
  price?: number;
  freeOver?: number | null;
  deliveryDaysMin?: number;
  deliveryDaysMax?: number;
  codEnabled?: boolean;
  enabled?: boolean;
};

/** The zone as it is and as it would be saved, or the reason it can't be. Writes nothing. */
async function zoneChange(actor: AgentActor, { storeId, zoneId, placeNames, ...fields }: ZoneArgs) {
  const current = zoneId ? (await shippingOf(actor, storeId)).zones.find((zone) => zone.id === zoneId.toLowerCase()) : undefined;
  if (zoneId && !current) throw ZONE_ERRORS.not_found!;
  const match = placeNames ? matchPlaceNames(placeNames, { anywhere: true }) : null;
  // A place left out silently would mean no delivery there.
  if (match?.unmatched.length) {
    throw new StoreApiError("validation_failed", "Some places weren't found. Write each as a governorate, a city or a country.", { notFound: match.unmatched });
  }
  const places = match?.keys ?? current?.places;
  const nameAr = fields.nameAr ?? current?.nameAr;
  const price = fields.price ?? current?.price;
  if (!places?.length || !nameAr || price === undefined) throw new StoreApiError("validation_failed", "A new zone needs nameAr, placeNames and price.");
  const deliveryDaysMin = fields.deliveryDaysMin ?? current?.deliveryDaysMin ?? 1;
  const nameEn = fields.nameEn ?? current?.nameEn;
  const zone = {
    nameAr,
    ...(nameEn && { nameEn }),
    places,
    price,
    freeOver: fields.freeOver === undefined ? (current?.freeOver ?? null) : fields.freeOver,
    deliveryDaysMin,
    deliveryDaysMax: fields.deliveryDaysMax ?? Math.max(current?.deliveryDaysMax ?? 3, deliveryDaysMin),
    codEnabled: fields.codEnabled ?? current?.codEnabled ?? true,
    enabled: fields.enabled ?? current?.enabled ?? true,
  };
  return { current, zone };
}

const zonePrice = z.number().min(0).max(10_000);
const zoneDays = z.number().int().min(0).max(60);

// ── Return policy ───────────────────────────────────────────────────────────

/** The policy shows on every store of the seller, so the connection must reach them all. Their addresses, to refresh them. */
async function everyStoreAllowed(actor: AgentActor): Promise<string[]> {
  const rows = await db
    .select({ id: stores.id, subdomain: stores.subdomain })
    .from(stores)
    .where(and(eq(stores.sellerId, actor.sellerId), isNull(stores.deletedAt)));
  if (rows.some((row) => !actor.storeIds.includes(row.id))) {
    throw new StoreApiError("not_allowed", "The return policy shows on every store of the seller, and this assistant can't use all of them. The seller changes it in the dashboard.", { reason: "all_stores" });
  }
  return rows.map((row) => row.subdomain);
}

const overviewShape = getOverviewInputSchema.shape;

export const storeTools = [
  defineTool({
    name: "get_overview",
    title: "Get the store's numbers",
    description:
      "Orders and sales for some days against the same number of days before, where those orders are now, the best products and what is running out. Without days: the last 30. For today, send the same day as from and to (the answer's `to` is today when you leave it out).",
    input: z.strictObject({ storeId: inputs.store, from: overviewShape.from, to: overviewShape.to }),
    output: z.object({
      from: z.string(),
      to: z.string(),
      currency: z.string(),
      orders: z.number(),
      sales: z.string().describe("Items sold, without delivery and without cancelled, returned and refunded orders."),
      previous: z.object({ orders: z.number(), sales: outputs.money }),
      ordersByStatus: z.array(z.object({ status: z.string(), orders: z.number() })),
      bestProducts: z.array(z.object({ productId: z.string(), title: z.string(), units: z.number(), orders: z.number(), sales: outputs.money })),
      lowStock: z.object({ count: z.number(), items: z.array(stockRowSchema) }).describe("Now, whatever the days."),
    }),
    scope: "store.read",
    write: false,
    annotations: READ,
    run: async ({ storeId, ...args }, actor) => {
      const overview = await getOverview(storeContext(actor, storeId), args);
      return { data: { ...overview, lowStock: { count: overview.lowStock.count, items: overview.lowStock.items.map(compact) } } };
    },
  }),

  defineTool({
    name: "list_shipping_zones",
    title: "List delivery zones",
    description: "Where the store delivers, for how much and in how many days.",
    input: z.strictObject({ storeId: inputs.store }),
    output: z.object({ currency: z.string(), freeShippingOver: z.number().optional().describe("Free delivery above this total, in every zone."), zones: z.array(zoneSchema) }),
    scope: "store.read",
    write: false,
    annotations: READ,
    run: async ({ storeId }, actor) => {
      const [store, shipping] = await Promise.all([loadApiStore(storeContext(actor, storeId)), shippingOf(actor, storeId)]);
      const { freeShippingOver } = shipping.settings;
      return { data: { currency: store.currency, ...(freeShippingOver != null && { freeShippingOver }), zones: shipping.zones.map(toZone) } };
    },
  }),

  defineTool({
    name: "save_shipping_zone",
    title: "Add or edit a delivery zone",
    description:
      "Without zoneId it adds a zone (nameAr, placeNames and price are needed). With a zoneId from list_shipping_zones it changes only the fields you send; placeNames replaces the whole list. Prices are in the store's currency. Prices, places and days come from the seller. A new zone, or another price or free-delivery total, answers with a preview and changes nothing until confirm_action.",
    input: z.strictObject({
      storeId: inputs.store,
      zoneId: z.guid().optional(),
      nameAr: z.string().trim().min(1).max(60).optional().describe("Arabic name."),
      nameEn: z.string().trim().min(1).max(60).optional().describe("English name."),
      placeNames: z.array(z.string().trim().min(1).max(80)).min(1).max(100).optional().describe('Governorates, cities or countries as people write them, such as "القاهرة" or "Giza".'),
      price: zonePrice.optional().describe("0 is free."),
      freeOver: z.number().min(0).max(1_000_000).nullable().optional().describe("Free above this order total; null for never."),
      deliveryDaysMin: zoneDays.optional(),
      deliveryDaysMax: zoneDays.optional(),
      codEnabled: z.boolean().optional().describe("Cash on delivery."),
      enabled: z.boolean().optional(),
    }),
    output: orPreview(zoneSchema.shape),
    scope: "settings.write",
    write: true,
    annotations: { ...REPLACE, idempotentHint: false },
    bulk: {
      items: () => 0,
      always: ({ zoneId, price, freeOver }) => !zoneId || price !== undefined || freeOver !== undefined,
      preview: async (args, actor) => {
        const { current, zone } = await zoneChange(actor, args);
        // Sent, but as it already is.
        if (current && zone.price === current.price && zone.freeOver === (current.freeOver ?? null)) return null;
        const { currency } = await loadApiStore(storeContext(actor, args.storeId), { forWrite: true });
        const freeOver = zone.freeOver === null ? "" : `, free above ${zone.freeOver} ${currency}`;
        return {
          summary: `${current ? "Change" : "Add"} the delivery zone ${zone.nameAr}: ${zone.price} ${currency}${freeOver}.`,
          details: { currency, before: current ? withoutId(toZone(current)) : null, after: withoutId(toZone({ ...zone, id: "", nameEn: zone.nameEn ?? null })) },
          guard: { zone: zonesHash([current ?? null]) },
        };
      },
    },
    run: async (args, actor, guard) => {
      const { storeId } = args;
      const { current, zone } = await zoneChange(actor, args);
      if (guard && guard.zone !== zonesHash([current ?? null])) {
        throw new StoreApiError("conflict", "The delivery zone changed since the preview, so nothing was saved. Preview it again.", { reason: "preview_changed" });
      }
      const result = await saveStoreShippingZone(actor.sellerId, actor.userId, storeId, current?.id ?? null, zone);
      if (!result.success) throw ZONE_ERRORS[result.error] ?? new StoreApiError("conflict", `The zone was refused: ${result.error}.`);
      return { data: toZone(result.data), resultRef: { zoneId: result.data.id, added: !current } };
    },
  }),

  defineTool({
    name: "apply_shipping_template",
    title: "Start from a delivery template",
    description:
      "Makes delivery zones in Egypt for a store that sells in EGP: tallaby_rates (Tallaby's price for each governorate), egypt_flat (one price everywhere; needs price) or cairo_giza. With replace: true it deletes the zones the store has, so it answers with a preview and changes nothing until confirm_action.",
    input: z.strictObject({
      storeId: inputs.store,
      template: choicesOf("apply_shipping_template", "template"),
      price: zonePrice.optional().describe("egypt_flat only."),
      replace: z.boolean().default(false).describe("Needed when the store already has zones."),
    }),
    output: orPreview({ zones: z.number().describe("Zones made.") }),
    scope: "settings.write",
    write: true,
    annotations: { ...REPLACE, idempotentHint: false },
    bulk: {
      items: () => 0,
      always: ({ replace }) => replace,
      preview: async ({ storeId, ...args }, actor) => {
        const { zones } = await shippingOf(actor, storeId);
        if (zones.length === 0) return null;
        return {
          summary: `Delete the store's ${zones.length} delivery zones and start from the ${args.template} template${args.price === undefined ? "" : ` at ${args.price} EGP`}.`,
          details: { deleted: zones.slice(0, 20).map(toZone).map(withoutId) },
          guard: { zones: zonesHash(zones) },
        };
      },
    },
    run: async ({ storeId, ...args }, actor, guard) => {
      const [store, { zones }] = await Promise.all([loadApiStore(storeContext(actor, storeId), { forWrite: true }), shippingOf(actor, storeId)]);
      if (store.currency !== parseStoreCurrency(null).currency) {
        throw new StoreApiError("not_allowed", "The templates are prices in Egyptian pounds. Add this store's zones one by one with save_shipping_zone.");
      }
      if (zones.length > 0 && !args.replace) throw new StoreApiError("conflict", "The store already has delivery zones. Ask the seller, then send replace: true to start over.");
      if (zones.length > 0 && guard?.zones !== zonesHash(zones)) {
        throw new StoreApiError("conflict", "The delivery zones changed since the preview, so nothing was replaced. Preview it again.", { reason: "preview_changed" });
      }
      const out = await runSkill(actor, storeId, "apply_shipping_template", args);
      return { ...out, data: out.data as { zones: number } };
    },
  }),

  defineTool({
    name: "get_store_settings",
    title: "Get the store's settings",
    description: "Contact details, social links, the texts search engines show, and the start of the return policy.",
    input: z.strictObject({ storeId: inputs.store }),
    output: z.object({
      contact: z.object({ phone: z.string().optional(), whatsapp: z.string().optional(), email: z.string().optional() }),
      social: z.array(z.object({ platform: z.string(), url: z.string(), enabled: z.boolean() })),
      seo: z.object({ titleTemplate: z.string().optional(), description: z.string().optional() }),
      returnPolicy: z.string().optional(),
    }),
    scope: "store.read",
    write: false,
    annotations: READ,
    run: async ({ storeId }, actor) => ({ data: compact((await runSkill(actor, storeId, "get_store_settings", {})).data) }),
  }),

  defineTool({
    name: "update_store_contact",
    title: "Change contact details",
    description: "Changes the phone, WhatsApp number or email shown on the store. Only the fields you send change; an empty text removes one. Use only details the seller gave you. It always answers with a preview and changes nothing until confirm_action.",
    input: z.strictObject({
      storeId: inputs.store,
      phone: z.string().trim().max(40).optional(),
      whatsapp: z.string().trim().max(40).optional(),
      email: z.string().trim().max(254).optional(),
    }),
    output: savedOrPreview,
    scope: "settings.write",
    write: true,
    annotations: REPLACE,
    bulk: {
      ...always,
      preview: async ({ storeId, ...args }, actor) => {
        const { contact } = await settingsBefore(actor, storeId, "update_store_contact", args);
        const after = compact(args);
        return {
          summary: `Change the store's contact details: ${Object.entries(after).map(([field, value]) => `${field} ${value || "removed"}`).join(", ")}.`,
          details: { before: Object.fromEntries(Object.keys(after).map((field) => [field, contact[field] ?? null])), after },
        };
      },
    },
    run: async ({ storeId, ...args }, actor) => ({ ...(await runSkill(actor, storeId, "update_store_contact", args)), data: { saved: true as const } }),
  }),

  defineTool({
    name: "set_social_link",
    title: "Set a social link",
    description: "Adds or changes one social link of the store. enabled: false hides it. It always answers with a preview and changes nothing until confirm_action.",
    input: z.strictObject({
      storeId: inputs.store,
      platform: choicesOf("set_social_link", "platform"),
      value: z.string().trim().min(1).max(300).describe("The account's link, name or number on that platform."),
      enabled: z.boolean().default(true),
    }),
    output: savedOrPreview,
    scope: "settings.write",
    write: true,
    annotations: REPLACE,
    bulk: {
      ...always,
      preview: async ({ storeId, ...args }, actor) => {
        const { social } = await settingsBefore(actor, storeId, "set_social_link", args);
        const before = social.find((link) => link.platform === args.platform);
        return {
          summary: `${args.enabled ? "Show" : "Hide"} this ${args.platform} link on the store: ${args.value}.`,
          details: { before: before ? { value: before.url, enabled: before.enabled } : null, after: { value: args.value, enabled: args.enabled } },
        };
      },
    },
    run: async ({ storeId, ...args }, actor) => ({ ...(await runSkill(actor, storeId, "set_social_link", args)), data: { saved: true as const } }),
  }),

  defineTool({
    name: "update_store_seo",
    title: "Change the search texts",
    description: "Changes the title and description search engines show for the store. Only the fields you send change.",
    input: z.strictObject({
      storeId: inputs.store,
      titleTemplate: z.string().trim().max(70).optional().describe('Page titles; %s is the page\'s name, such as "%s | My store".'),
      description: z.string().trim().max(160).optional(),
    }),
    output: saved,
    scope: "settings.write",
    write: true,
    annotations: REPLACE,
    run: async ({ storeId, ...args }, actor) => ({ ...(await runSkill(actor, storeId, "update_store_seo", args)), data: { saved: true as const } }),
  }),

  defineTool({
    name: "set_return_policy",
    title: "Write the return policy",
    description:
      "Replaces the return and exchange policy on ALL the seller's stores at once. Plain text, in the store's language. It always answers with a preview and changes nothing until confirm_action.",
    input: z.strictObject({ storeId: inputs.store, returnPolicy: z.string().trim().min(1).max(5000) }),
    output: savedOrPreview,
    scope: "settings.write",
    write: true,
    annotations: REPLACE,
    bulk: {
      ...always,
      preview: async ({ storeId, ...args }, actor) => {
        const subdomains = await everyStoreAllowed(actor);
        const { returnPolicy } = await settingsBefore(actor, storeId, "set_return_policy", args);
        return {
          summary: `Replace the return policy on ${subdomains.length === 1 ? "the seller's store" : `all ${subdomains.length} of the seller's stores`}. The old text is not kept.`,
          details: { before: returnPolicy, after: args.returnPolicy },
        };
      },
    },
    run: async ({ storeId, ...args }, actor) => {
      const subdomains = await everyStoreAllowed(actor);
      const out = await runSkill(actor, storeId, "set_return_policy", args);
      const own = invalidateStorefront(subdomains);
      return { ...out, data: { saved: true as const }, invalidation: out.invalidation ? mergeInvalidations(out.invalidation, own) : own };
    },
  }),

  defineTool({
    name: "get_design_system",
    title: "Get colours and fonts",
    description: "The colours, fonts and corner radius in the store's website draft. Visitors may still see older ones until the seller publishes.",
    input: z.strictObject({ storeId: inputs.store }),
    output: z.object({ colors: z.record(z.string(), z.unknown()), typography: z.record(z.string(), z.unknown()), borderRadius: z.unknown().optional() }),
    scope: "store.read",
    write: false,
    annotations: READ,
    run: async ({ storeId }, actor) => {
      // The skill also returns spacing, product stage and motion (F-142j); the MCP contract stays colours, fonts and radius.
      const { colors, typography, borderRadius } = (await runSkill(actor, storeId, "get_design_system", {})).data as {
        colors: Record<string, unknown>;
        typography: Record<string, unknown>;
        borderRadius?: unknown;
      };
      return { data: compact({ colors, typography, borderRadius }) };
    },
  }),

  defineTool({
    name: "set_brand_colors",
    title: "Change the store's colours",
    description:
      "Sets the main colour of the website draft; the other colours are worked out from it and stay readable. Visitors see nothing until the seller publishes in the dashboard.",
    input: z.strictObject({ storeId: inputs.store, primary: z.string().trim().regex(/^#?[0-9a-fA-F]{6}$/, "must be a colour such as #1f6feb").describe("Such as #1f6feb.") }),
    output: z.object({ colors: z.record(z.string(), z.unknown()) }),
    scope: "website.write",
    write: true,
    annotations: REPLACE,
    run: async ({ storeId, ...args }, actor) => {
      const out = await runSkill(actor, storeId, "set_brand_colors", args);
      return { ...out, data: { colors: (out.data as { colors: Record<string, unknown> }).colors } };
    },
  }),

  defineTool({
    name: "set_store_fonts",
    title: "Change the store's fonts",
    description: "Sets the heading and text fonts of the website draft. Visitors see nothing until the seller publishes in the dashboard.",
    input: z.strictObject({ storeId: inputs.store, headingFont: choicesOf("set_store_fonts", "headingFont"), bodyFont: choicesOf("set_store_fonts", "bodyFont") }),
    output: saved,
    scope: "website.write",
    write: true,
    annotations: REPLACE,
    run: async ({ storeId, ...args }, actor) => ({ ...(await runSkill(actor, storeId, "set_store_fonts", args)), data: { saved: true as const } }),
  }),
];
