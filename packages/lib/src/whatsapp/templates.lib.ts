/**
 * Tallaby's WhatsApp message templates (ROADMAP.md F-109, docs/whatsapp.md
 * D2 and §2). Pure, safe on the client (the dashboard renders previews).
 *
 * The templates are Tallaby's, in code: Arabic and English, NAMED body
 * parameters, footer `Tallaby · طلبي`. Sellers choose events, never text. Every
 * message names the store as the seller and Tallaby (طلبي) as the platform. No
 * promotional text, so the templates stay utility. The one marketing template is
 * the cart reminder (F-158): Meta puts abandoned carts in that category.
 *
 * An approved template's text can't be changed freely: when the copy changes,
 * add a new template with a `_v2` name instead of editing one in place.
 */
import { STORE_OFFLINE_WALLET_PATH, SUPPORT_WHATSAPP_BUTTON_URL, TALLABY_DASHBOARD_ORIGIN } from "../support/contact.lib";
import type { WhatsAppEvent, WhatsAppLocale } from "./events.lib";

/** Meta's template limits (Cloud API, message templates). */
export const META_LIMITS = {
  name: 512,
  body: 1024,
  footer: 60,
  quickReply: 25,
  urlButton: 25,
  /** A body parameter value; Meta also rejects newlines, tabs and 5+ spaces in one. */
  param: 1024,
} as const;

export const WHATSAPP_FOOTER = "Tallaby · طلبي";

/** Where a tracking button points; `{{1}}` is the signed order token (docs/whatsapp.md §4). */
export const WHATSAPP_TRACKING_URL = "https://tallaby.com/wa/t/{{1}}";
const TRACKING_URL_BASE = "https://tallaby.com/wa/t/";
/** Where a cart reminder's button points; `{{1}}` is the signed reminder token (cart-reminders/cart-link.server.ts). */
export const WHATSAPP_CART_URL = "https://tallaby.com/wa/c/{{1}}";
const CART_URL_BASE = "https://tallaby.com/wa/c/";

/**
 * The two static URL buttons of the store-offline seller message (F-138). Fixed
 * at approval, so the production origin is written out, not read from env.
 */
export const SELLER_TOP_UP_URL = `${TALLABY_DASHBOARD_ORIGIN}${STORE_OFFLINE_WALLET_PATH}`;
export const SELLER_SUPPORT_URL = SUPPORT_WHATSAPP_BUTTON_URL;

export const TEMPLATE_PARAMS = [
  "customer_name",
  "store_name",
  "order_number",
  "total",
  "carrier",
  "tracking_number",
  // The order details of `tallaby_order_placed` (owner 2026-12-02: the seller's own wa.me message).
  "items",
  "subtotal",
  "shipping",
  "discount",
  "address",
] as const;

export type TemplateParam = (typeof TEMPLATE_PARAMS)[number];
export type TemplateParams = Partial<Record<TemplateParam, string | null | undefined>>;

/** The longest value each parameter is sent with (keeps every rendered body under 1024). */
export const PARAM_MAX_LENGTH: Readonly<Record<TemplateParam, number>> = {
  customer_name: 60,
  store_name: 60,
  order_number: 30,
  total: 30,
  carrier: 40,
  tracking_number: 60,
  items: 300,
  subtotal: 30,
  shipping: 30,
  discount: 30,
  address: 200,
};

/**
 * `track` and `cart`: one URL button with a signed token. `topup_support`: two
 * static URL buttons, top up the wallet and contact support (F-138).
 */
export type TemplateButtons = "none" | "confirm_cancel" | "track" | "cart" | "topup_support";

/** The URL a token button's token is added to; undefined for the other kinds. */
const TOKEN_URL_BASES: Partial<Record<TemplateButtons, string>> = { track: TRACKING_URL_BASE, cart: CART_URL_BASE };

export interface TemplateCopy {
  body: string;
  /** Quick replies in index order: [confirm, cancel]. */
  quickReplies?: readonly [string, string];
  /** The URL button's label. */
  urlButton?: string;
  /** The static URL buttons' labels in index order: [top up, support] (topup_support). */
  urlButtons?: readonly [string, string];
}

export interface WhatsAppTemplate {
  name: string;
  category: "UTILITY" | "MARKETING";
  /** The named body parameters, in the order they appear in the body. */
  params: readonly TemplateParam[];
  buttons: TemplateButtons;
  copy: Readonly<Record<WhatsAppLocale, TemplateCopy>>;
}

const ORDER_PARAMS = ["customer_name", "order_number", "store_name", "total"] as const;
/** `tallaby_order_placed` (owner 2026-12-02: the seller's own wa.me order message), in body order. */
const ORDER_PLACED_PARAMS = [
  "store_name",
  "customer_name",
  "order_number",
  "items",
  "subtotal",
  "shipping",
  "discount",
  "total",
  "address",
] as const;
const SHIPPED_PARAMS = ["customer_name", "order_number", "store_name", "carrier", "tracking_number", "total"] as const;

const CONFIRM_CANCEL_AR = ["تأكيد الطلب", "إلغاء الطلب"] as const;
const CONFIRM_CANCEL_EN = ["Confirm order", "Cancel order"] as const;

export const WHATSAPP_TEMPLATES = {
  tallaby_order_placed: {
    name: "tallaby_order_placed",
    category: "UTILITY",
    params: ORDER_PLACED_PARAMS,
    buttons: "confirm_cancel",
    copy: {
      ar: {
        body:
          "🛍️ *{{store_name}}*\n\n" +
          "مرحباً *{{customer_name}}*\n\n" +
          "تفاصيل طلبك رقم #{{order_number}}\n\n" +
          "المنتجات المطلوبة:\n" +
          "{{items}}\n\n" +
          "*ملخص الفاتورة:*\n" +
          "المجموع الفرعي: {{subtotal}}\n" +
          "رسوم التوصيل: {{shipping}}\n" +
          "الخصم: {{discount}}\n" +
          "الإجمالي: *{{total}}*\n\n" +
          "*عنوان التوصيل:*\n" +
          "{{address}}\n\n" +
          "من فضلك أكد الطلب بالضغط على «تأكيد الطلب»، أو «إلغاء الطلب» إذا لم تعد تريده.",
        quickReplies: CONFIRM_CANCEL_AR,
      },
      en: {
        body:
          "🛍️ *{{store_name}}*\n\n" +
          "Hello *{{customer_name}}*\n\n" +
          "Your order #{{order_number}} details\n\n" +
          "Items:\n" +
          "{{items}}\n\n" +
          "*Invoice summary:*\n" +
          "Subtotal: {{subtotal}}\n" +
          "Delivery fee: {{shipping}}\n" +
          "Discount: {{discount}}\n" +
          "Total: *{{total}}*\n\n" +
          "*Delivery address:*\n" +
          "{{address}}\n\n" +
          "Please confirm your order by tapping Confirm order, or Cancel order if you no longer want it.",
        quickReplies: CONFIRM_CANCEL_EN,
      },
    },
  },
  tallaby_order_received: {
    name: "tallaby_order_received",
    category: "UTILITY",
    params: ORDER_PARAMS,
    buttons: "none",
    copy: {
      ar: {
        body:
          "مرحبًا {{customer_name}}،\n" +
          "تم استلام طلبك رقم {{order_number}} من متجر {{store_name}} على طلبي.\n" +
          "الإجمالي: {{total}}\n\n" +
          "سنرسل لك هنا كل تحديث على طلبك.",
      },
      en: {
        body:
          "Hi {{customer_name}},\n" +
          "Your order {{order_number}} from {{store_name}} on Tallaby has been received.\n" +
          "Total: {{total}}\n\n" +
          "We will send every update on your order here.",
      },
    },
  },
  tallaby_order_confirmed: {
    name: "tallaby_order_confirmed",
    category: "UTILITY",
    params: ORDER_PARAMS,
    buttons: "none",
    copy: {
      ar: {
        body:
          "مرحبًا {{customer_name}}،\n" +
          "تم تأكيد طلبك رقم {{order_number}} من متجر {{store_name}} على طلبي، والمتجر يجهزه الآن.\n" +
          "الإجمالي: {{total}}\n\n" +
          "سنرسل لك رسالة عند شحن الطلب.",
      },
      en: {
        body:
          "Hi {{customer_name}},\n" +
          "Your order {{order_number}} from {{store_name}} on Tallaby is confirmed, and the store is preparing it now.\n" +
          "Total: {{total}}\n\n" +
          "We will message you when it ships.",
      },
    },
  },
  tallaby_order_shipped: {
    name: "tallaby_order_shipped",
    category: "UTILITY",
    params: SHIPPED_PARAMS,
    buttons: "track",
    copy: {
      ar: {
        body:
          "مرحبًا {{customer_name}}،\n" +
          "تم شحن طلبك رقم {{order_number}} من متجر {{store_name}} على طلبي.\n" +
          "شركة الشحن: {{carrier}}\n" +
          "رقم الشحنة: {{tracking_number}}\n" +
          "الإجمالي: {{total}}\n\n" +
          "يمكنك متابعة الشحنة من الزر بالأسفل.",
        urlButton: "تتبع الطلب",
      },
      en: {
        body:
          "Hi {{customer_name}},\n" +
          "Your order {{order_number}} from {{store_name}} on Tallaby has shipped.\n" +
          "Carrier: {{carrier}}\n" +
          "Tracking number: {{tracking_number}}\n" +
          "Total: {{total}}\n\n" +
          "You can follow the shipment with the button below.",
        urlButton: "Track order",
      },
    },
  },
  tallaby_order_out_for_delivery: {
    name: "tallaby_order_out_for_delivery",
    category: "UTILITY",
    params: ORDER_PARAMS,
    buttons: "track",
    copy: {
      ar: {
        body:
          "مرحبًا {{customer_name}}،\n" +
          "طلبك رقم {{order_number}} من متجر {{store_name}} على طلبي خرج مع المندوب للتوصيل.\n" +
          "الإجمالي: {{total}}\n\n" +
          "من فضلك أبقِ هاتفك متاحًا لاستلام الطلب.",
        urlButton: "تتبع الطلب",
      },
      en: {
        body:
          "Hi {{customer_name}},\n" +
          "Your order {{order_number}} from {{store_name}} on Tallaby is out for delivery.\n" +
          "Total: {{total}}\n\n" +
          "Please keep your phone nearby to receive it.",
        urlButton: "Track order",
      },
    },
  },
  tallaby_order_delivered: {
    name: "tallaby_order_delivered",
    category: "UTILITY",
    params: ORDER_PARAMS,
    buttons: "none",
    copy: {
      ar: {
        body:
          "مرحبًا {{customer_name}}،\n" +
          "تم توصيل طلبك رقم {{order_number}} من متجر {{store_name}} على طلبي.\n" +
          "الإجمالي: {{total}}\n\n" +
          "إذا كان لديك سؤال عن الطلب، تواصل مع المتجر مباشرة.",
      },
      en: {
        body:
          "Hi {{customer_name}},\n" +
          "Your order {{order_number}} from {{store_name}} on Tallaby has been delivered.\n" +
          "Total: {{total}}\n\n" +
          "If you have a question about the order, please contact the store.",
      },
    },
  },
  tallaby_order_cancelled: {
    name: "tallaby_order_cancelled",
    category: "UTILITY",
    params: ORDER_PARAMS,
    buttons: "none",
    copy: {
      ar: {
        body:
          "مرحبًا {{customer_name}}،\n" +
          "تم إلغاء طلبك رقم {{order_number}} من متجر {{store_name}} على طلبي.\n" +
          "الإجمالي: {{total}}\n\n" +
          "إذا كان لديك سؤال عن الإلغاء، تواصل مع المتجر مباشرة.",
      },
      en: {
        body:
          "Hi {{customer_name}},\n" +
          "Your order {{order_number}} from {{store_name}} on Tallaby has been cancelled.\n" +
          "Total: {{total}}\n\n" +
          "If you have a question about the cancellation, please contact the store.",
      },
    },
  },
  // To the SELLER, not a shopper (F-138): their stores went offline because the trial ended without a top-up.
  tallaby_seller_store_offline: {
    name: "tallaby_seller_store_offline",
    category: "UTILITY",
    params: ["store_name"],
    buttons: "topup_support",
    copy: {
      ar: {
        body:
          "مرحباً 👋\n\n" +
          "متجرك *{{store_name}}* على طلبي متوقف الآن، لأن أيام التجربة المجانية انتهت. لا يستطيع العملاء الطلب منه.\n\n" +
          "اشحن محفظتك مرة واحدة، ويعود متجرك للعمل فوراً ويبقى مفعّلاً دائماً.",
        urlButtons: ["اشحن المحفظة", "تواصل مع الدعم"],
      },
      en: {
        body:
          "Hello 👋\n\n" +
          "Your store *{{store_name}}* on Tallaby is offline because your free trial days ended. Customers can't order from it.\n\n" +
          "Top up your wallet once and your store is back online right away, for good.",
        urlButtons: ["Top up wallet", "Contact support"],
      },
    },
  },
  // Paid cart reminder (F-158), from the reminder number: STOP there stops reminders only.
  tallaby_cart_reminder: {
    name: "tallaby_cart_reminder",
    category: "MARKETING",
    params: ["customer_name", "store_name", "items"],
    buttons: "cart",
    copy: {
      ar: {
        body:
          "مرحبًا {{customer_name}} 👋\n\n" +
          "لم يكتمل طلبك من متجر *{{store_name}}* على طلبي. هذه المنتجات التي اخترتها:\n" +
          "{{items}}\n\n" +
          "يمكنك إكمال طلبك من الزر بالأسفل.\n" +
          "لإيقاف رسائل التذكير، أرسل: إيقاف",
        urlButton: "إكمال الطلب",
      },
      en: {
        body:
          "Hi {{customer_name}} 👋\n\n" +
          "Your order from *{{store_name}}* on Tallaby isn't finished yet. You chose:\n" +
          "{{items}}\n\n" +
          "You can finish it with the button below.\n" +
          "To stop these reminders, send: STOP",
        urlButton: "Finish order",
      },
    },
  },
} as const satisfies Record<string, WhatsAppTemplate>;

export type WhatsAppTemplateName = keyof typeof WHATSAPP_TEMPLATES;

export const WHATSAPP_TEMPLATE_LIST: readonly WhatsAppTemplate[] = Object.values(WHATSAPP_TEMPLATES);

export function getWhatsAppTemplate(name: string): WhatsAppTemplate | null {
  return Object.prototype.hasOwnProperty.call(WHATSAPP_TEMPLATES, name)
    ? WHATSAPP_TEMPLATES[name as WhatsAppTemplateName]
    : null;
}

/**
 * The template for an order event. `order_placed` asks the shopper to confirm
 * only while the order is `pending`; otherwise (already confirmed, paid
 * online) it is a plain receipt.
 */
export function templateForEvent(event: WhatsAppEvent, orderStatus: string | null | undefined): WhatsAppTemplate {
  switch (event) {
    case "order_placed":
      return orderStatus === "pending" ? WHATSAPP_TEMPLATES.tallaby_order_placed : WHATSAPP_TEMPLATES.tallaby_order_received;
    case "order_confirmed":
      return WHATSAPP_TEMPLATES.tallaby_order_confirmed;
    case "order_shipped":
      return WHATSAPP_TEMPLATES.tallaby_order_shipped;
    case "order_out_for_delivery":
      return WHATSAPP_TEMPLATES.tallaby_order_out_for_delivery;
    case "order_delivered":
      return WHATSAPP_TEMPLATES.tallaby_order_delivered;
    case "order_cancelled":
      return WHATSAPP_TEMPLATES.tallaby_order_cancelled;
  }
}

/**
 * A parameter value as Meta accepts it: one line, single spaces, capped, never
 * empty (an empty parameter is rejected, so a missing value is sent as `-`).
 */
export function sanitizeTemplateParam(param: TemplateParam, value: string | null | undefined): string {
  const clean = (value ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return "-";
  const max = PARAM_MAX_LENGTH[param];
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

function fillBody(body: string, params: TemplateParams, only: readonly TemplateParam[]): string {
  return body.replace(/\{\{([a-z_]+)\}\}/g, (match, key: string) =>
    (only as readonly string[]).includes(key) ? sanitizeTemplateParam(key as TemplateParam, params[key as TemplateParam]) : match
  );
}

/** The button labels of a template in a language, in index order. */
export function templateButtonLabels(template: WhatsAppTemplate, locale: WhatsAppLocale): string[] {
  const copy = template.copy[locale];
  if (template.buttons === "confirm_cancel") return [...(copy.quickReplies ?? [])];
  if (TOKEN_URL_BASES[template.buttons]) return copy.urlButton ? [copy.urlButton] : [];
  if (template.buttons === "topup_support") return [...(copy.urlButtons ?? [])];
  return [];
}

/** The message as plain text for the dashboard preview: body, then the footer, then the buttons. */
export function renderTemplatePreview(template: WhatsAppTemplate, locale: WhatsAppLocale, params: TemplateParams): string {
  const body = fillBody(template.copy[locale].body, params, template.params);
  const buttons = templateButtonLabels(template, locale).map((label) => `[ ${label} ]`);
  return [body, "", WHATSAPP_FOOTER, ...(buttons.length ? ["", ...buttons] : [])].join("\n");
}

// ── Graph send ───────────────────────────────────────────────────────────

export interface SendComponentsInput {
  template: WhatsAppTemplate;
  params: TemplateParams;
  /** Signed quick-reply payloads (payload.lib.ts), required for confirm_cancel. */
  quickReplyPayloads?: { confirm: string; cancel: string };
  /** The signed token for the URL button's `{{1}}`: the order (track) or the reminder (cart). Required for both. */
  linkToken?: string;
}

export type GraphTemplateComponent =
  | { type: "body"; parameters: { type: "text"; parameter_name: TemplateParam; text: string }[] }
  | { type: "button"; sub_type: "quick_reply"; index: string; parameters: [{ type: "payload"; payload: string }] }
  | { type: "button"; sub_type: "url"; index: string; parameters: [{ type: "text"; text: string }] };

const TOKEN_RE = /^[A-Za-z0-9._~-]{1,512}$/;

/**
 * The `template.components` array of a Graph `POST /{phone-number-id}/messages`
 * call: every named body parameter, then the button parameters. Throws when a
 * button needs a value that wasn't given, so a broken message is never sent.
 */
export function buildTemplateSendComponents(input: SendComponentsInput): GraphTemplateComponent[] {
  const { template, params } = input;
  const components: GraphTemplateComponent[] = [
    {
      type: "body",
      parameters: template.params.map((name) => ({
        type: "text" as const,
        parameter_name: name,
        text: sanitizeTemplateParam(name, params[name]),
      })),
    },
  ];
  if (template.buttons === "confirm_cancel") {
    const payloads = input.quickReplyPayloads;
    if (!payloads?.confirm || !payloads.cancel) throw new Error(`whatsapp: ${template.name} needs quick-reply payloads`);
    components.push(
      { type: "button", sub_type: "quick_reply", index: "0", parameters: [{ type: "payload", payload: payloads.confirm }] },
      { type: "button", sub_type: "quick_reply", index: "1", parameters: [{ type: "payload", payload: payloads.cancel }] }
    );
  } else if (TOKEN_URL_BASES[template.buttons]) {
    const token = input.linkToken;
    if (!token || !TOKEN_RE.test(token)) throw new Error(`whatsapp: ${template.name} needs a URL-safe link token`);
    components.push({ type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: token }] });
  }
  // topup_support: static URLs, nothing to send for the buttons.
  return components;
}

// ── Template submission (POST /{WABA_ID}/message_templates) ──────────────

/** Sample values Meta reviews the template with. */
export const TEMPLATE_EXAMPLES: Readonly<Record<WhatsAppLocale, Record<TemplateParam, string>>> = {
  ar: {
    customer_name: "منى",
    store_name: "متجر الورد",
    order_number: "TB-10234",
    total: "450 جنيه",
    carrier: "Bosta",
    tracking_number: "7834521190",
    // Adds up to the shared `total` sample (390 + 60 − 0 = 450).
    items: "مج حراري استانلس - وردي ×1، شنطة قماش ×2",
    subtotal: "390 جنيه",
    shipping: "60 جنيه",
    discount: "0 جنيه",
    address: "شارع إحسان عبد القدوس، مصر الجديدة، القاهرة",
  },
  en: {
    customer_name: "Mona",
    store_name: "Rose Shop",
    order_number: "TB-10234",
    total: "EGP 450",
    carrier: "Bosta",
    tracking_number: "7834521190",
    items: "Stainless travel mug - Pink ×1, Canvas tote bag ×2",
    subtotal: "EGP 390",
    shipping: "EGP 60",
    discount: "EGP 0",
    address: "Ihsan Abdel Quddous St, Heliopolis, Cairo",
  },
};

export interface MetaTemplateDefinition {
  name: string;
  language: WhatsAppLocale;
  category: WhatsAppTemplate["category"];
  parameter_format: "NAMED";
  components: Array<
    | { type: "BODY"; text: string; example: { body_text_named_params: { param_name: TemplateParam; example: string }[] } }
    | { type: "FOOTER"; text: string }
    | {
        type: "BUTTONS";
        /** `example` only for a URL with a `{{1}}` suffix; a static URL has none. */
        buttons: Array<{ type: "QUICK_REPLY"; text: string } | { type: "URL"; text: string; url: string; example?: [string] }>;
      }
  >;
}

/** The body of a Graph `POST /{WABA_ID}/message_templates` call, with Meta's review examples. */
export function toMetaTemplateDefinition(template: WhatsAppTemplate, language: WhatsAppLocale): MetaTemplateDefinition {
  const copy = template.copy[language];
  const examples = TEMPLATE_EXAMPLES[language];
  const tokenUrlBase = TOKEN_URL_BASES[template.buttons];
  const components: MetaTemplateDefinition["components"] = [
    {
      type: "BODY",
      text: copy.body,
      example: { body_text_named_params: template.params.map((name) => ({ param_name: name, example: examples[name] })) },
    },
    { type: "FOOTER", text: WHATSAPP_FOOTER },
  ];
  if (template.buttons === "confirm_cancel" && copy.quickReplies) {
    components.push({ type: "BUTTONS", buttons: copy.quickReplies.map((text) => ({ type: "QUICK_REPLY" as const, text })) });
  } else if (tokenUrlBase && copy.urlButton) {
    components.push({
      type: "BUTTONS",
      buttons: [{ type: "URL", text: copy.urlButton, url: `${tokenUrlBase}{{1}}`, example: [`${tokenUrlBase}sample-token`] }],
    });
  } else if (template.buttons === "topup_support" && copy.urlButtons) {
    components.push({
      type: "BUTTONS",
      buttons: [
        { type: "URL", text: copy.urlButtons[0], url: SELLER_TOP_UP_URL },
        { type: "URL", text: copy.urlButtons[1], url: SELLER_SUPPORT_URL },
      ],
    });
  }
  return { name: template.name, language, category: template.category, parameter_format: "NAMED", components };
}

// ── Twilio (Content API, docs/superpowers/specs/2026-12-01-whatsapp-twilio-design.md §5.3) ──

/** Twilio's limits for WhatsApp Content templates. */
export const TWILIO_LIMITS = { body: 1024, quickReplyTitle: 20, actionId: 200, urlTitle: 25 } as const;

/**
 * Twilio variables are numbered: body params `"1"…"k"` in `template.params`
 * order, then the button variable (`confirm`/`cancel`, or the link `token`).
 */
export type TwilioVariableKeys = {
  params: Partial<Record<TemplateParam, string>>;
  confirm?: string;
  cancel?: string;
  token?: string;
};

export function twilioVariableKeys(template: WhatsAppTemplate): TwilioVariableKeys {
  const params: Partial<Record<TemplateParam, string>> = {};
  template.params.forEach((name, i) => {
    params[name] = String(i + 1);
  });
  const k = template.params.length;
  if (template.buttons === "confirm_cancel") return { params, confirm: String(k + 1), cancel: String(k + 2) };
  if (TOKEN_URL_BASES[template.buttons]) return { params, token: String(k + 1) };
  return { params };
}

/** The body with `{{name}}` replaced by its numbered `{{n}}`. */
export function toTwilioBody(template: WhatsAppTemplate, locale: WhatsAppLocale): string {
  const keys = twilioVariableKeys(template).params;
  return template.copy[locale].body.replace(/\{\{([a-z_]+)\}\}/g, (match, key: string) => {
    const n = keys[key as TemplateParam];
    return n ? `{{${n}}}` : match;
  });
}

/** The `ContentVariables` of a send: body values (one line, capped), then the button values. */
export function buildTwilioContentVariables(input: SendComponentsInput): Record<string, string> {
  const { template, params } = input;
  const keys = twilioVariableKeys(template);
  const vars: Record<string, string> = {};
  for (const name of template.params) vars[keys.params[name] as string] = sanitizeTemplateParam(name, params[name]);
  if (template.buttons === "confirm_cancel") {
    const payloads = input.quickReplyPayloads;
    if (!payloads?.confirm || !payloads.cancel) throw new Error(`whatsapp: ${template.name} needs quick-reply payloads`);
    vars[keys.confirm as string] = payloads.confirm;
    vars[keys.cancel as string] = payloads.cancel;
  } else if (TOKEN_URL_BASES[template.buttons]) {
    const token = input.linkToken;
    if (!token || !TOKEN_RE.test(token)) throw new Error(`whatsapp: ${template.name} needs a URL-safe link token`);
    vars[keys.token as string] = token;
  }
  return vars;
}

export type TwilioContentType = "twilio/quick-reply" | "twilio/call-to-action" | "twilio/text";

export interface TwilioContentDefinition {
  friendly_name: string;
  language: WhatsAppLocale;
  /** Sample values Twilio and WhatsApp review the template with. */
  variables: Record<string, string>;
  types: Partial<Record<TwilioContentType, unknown>>;
}

const SAMPLE_CONFIRM = "TB1.c.00000000-0000-0000-0000-000000000000.0000000000000000";
const SAMPLE_CANCEL = "TB1.x.00000000-0000-0000-0000-000000000000.0000000000000000";

/** The body of a Content API `POST /v1/Content` call (no footer: Twilio has none). */
export function toTwilioContentDefinition(template: WhatsAppTemplate, language: WhatsAppLocale): TwilioContentDefinition {
  const copy = template.copy[language];
  const examples = TEMPLATE_EXAMPLES[language];
  const keys = twilioVariableKeys(template);
  const tokenUrlBase = TOKEN_URL_BASES[template.buttons];
  const body = toTwilioBody(template, language);
  const variables: Record<string, string> = {};
  for (const name of template.params) variables[keys.params[name] as string] = examples[name];
  const types: TwilioContentDefinition["types"] = {};
  if (template.buttons === "confirm_cancel" && copy.quickReplies && keys.confirm && keys.cancel) {
    variables[keys.confirm] = SAMPLE_CONFIRM;
    variables[keys.cancel] = SAMPLE_CANCEL;
    types["twilio/quick-reply"] = {
      body,
      actions: [
        { title: copy.quickReplies[0], id: `{{${keys.confirm}}}` },
        { title: copy.quickReplies[1], id: `{{${keys.cancel}}}` },
      ],
    };
  } else if (tokenUrlBase && copy.urlButton && keys.token) {
    variables[keys.token] = "sample-token";
    types["twilio/call-to-action"] = {
      body,
      actions: [{ type: "URL", title: copy.urlButton, url: `${tokenUrlBase}{{${keys.token}}}` }],
    };
  } else if (template.buttons === "topup_support" && copy.urlButtons) {
    types["twilio/call-to-action"] = {
      body,
      actions: [
        { type: "URL", title: copy.urlButtons[0], url: SELLER_TOP_UP_URL },
        { type: "URL", title: copy.urlButtons[1], url: SELLER_SUPPORT_URL },
      ],
    };
  } else {
    types["twilio/text"] = { body };
  }
  return { friendly_name: template.name, language, variables, types };
}
