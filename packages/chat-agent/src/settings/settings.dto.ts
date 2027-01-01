import { z } from "zod";

/**
 * What a seller decides about the chat (`store_chat_settings.config`). The same
 * schema checks the form and reads the row: a field that is missing or no longer
 * valid gets its default, so an old row never breaks a store page.
 */

/** The app's key in the App Center (`store_app_installs.app_key`). */
export const STORE_CHAT_APP = "tallaby_chat";

export const VISITOR_DAILY = { min: 10, max: 100, default: 30 } as const;
export const NAME_MAX = 40;
export const WELCOME_MAX = 200;
/** On the chat button, beside its icon. */
export const BUTTON_TEXT_MAX = 24;
export const CHAT_IMAGE_MAX_BYTES = 200 * 1024;
const HIDDEN_MAX = 500;

const text = (max: number) => z.string().trim().max(max);
const on = z.boolean();
const ids = z.array(z.uuid()).max(HIDDEN_MAX);

/** Every field strict: for what the seller sends. */
export const chatSettingsSchema = z.object({
  /** Empty: the app's own words, in the shopper's language. */
  name: text(NAME_MAX),
  welcome: z.object({ ar: text(WELCOME_MAX), en: text(WELCOME_MAX) }),
  tone: z.enum(["friendly", "formal"]),
  /** Null: the store's own colour. */
  color: z.string().regex(/^#[0-9a-f]{6}$/i).nullable(),
  icon: z.enum(["chat", "help", "spark", "bag"]),
  /** The seller's own image in place of the icon: a file `saveChatImage` made. */
  image: z.string().regex(/^chat\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(?:png|jpg|webp)$/).nullable(),
  /** Empty: only the icon. */
  buttonText: z.object({ ar: text(BUTTON_TEXT_MAX), en: text(BUTTON_TEXT_MAX) }),
  shape: z.enum(["round", "square"]),
  /** Null: the store page's own colours. */
  theme: z.enum(["light", "dark"]).nullable(),
  side: z.enum(["left", "right"]),
  pages: z.enum(["all", "products", "home"]),
  /** Addresses of another website where the button stays hidden, beside the cart and checkout: "/blog" hides everything under it. */
  hiddenPaths: z.array(z.string().trim().regex(/^\/[^\s?#]*$/).max(200)).max(20),
  /** Another website's button, pixels above its usual place: it may have a bar or a WhatsApp button there. */
  lift: z.number().int().min(0).max(200),
  /** For another website only: a store on Tallaby has its number in its own settings. Empty: none. */
  whatsapp: z.string().trim().regex(/^(?:\+?\d{8,15})?$/),
  /** AI replies this store may use in one day. Null: a tenth of the month. */
  dailyCap: z.number().int().min(1).max(100_000).nullable(),
  perVisitorDaily: z.number().int().min(VISITOR_DAILY.min).max(VISITOR_DAILY.max),
  /** What the AI may answer from. */
  use: z.object({ returns: on, delivery: on, payment: on, about: on }),
  hiddenProductIds: ids,
  hiddenCategoryIds: ids,
  can: z.object({ suggestProducts: on, shareContact: on }),
  showCredit: on,
});
export type ChatSettings = z.infer<typeof chatSettingsSchema>;

export const DEFAULT_CHAT_SETTINGS: ChatSettings = {
  name: "",
  welcome: { ar: "", en: "" },
  tone: "friendly",
  color: null,
  icon: "chat",
  image: null,
  buttonText: { ar: "", en: "" },
  shape: "round",
  theme: null,
  side: "left",
  pages: "all",
  hiddenPaths: [],
  lift: 0,
  whatsapp: "",
  dailyCap: null,
  perVisitorDaily: VISITOR_DAILY.default,
  use: { returns: true, delivery: true, payment: true, about: true },
  hiddenProductIds: [],
  hiddenCategoryIds: [],
  can: { suggestProducts: true, shareContact: true },
  showCredit: true,
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** A stored row as settings. Never throws. */
export function parseChatSettings(config: unknown): ChatSettings {
  const row = isRecord(config) ? config : {};
  const fields = Object.entries(chatSettingsSchema.shape).map(([key, schema]) => {
    const fallback = DEFAULT_CHAT_SETTINGS[key as keyof ChatSettings];
    // A group saved before one of its switches existed keeps the others.
    const value = isRecord(fallback) && isRecord(row[key]) ? { ...fallback, ...row[key] } : row[key];
    const parsed = schema.safeParse(value);
    return [key, parsed.success ? parsed.data : fallback];
  });
  return Object.fromEntries(fields) as ChatSettings;
}
