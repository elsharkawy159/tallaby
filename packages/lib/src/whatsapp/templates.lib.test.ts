import { describe, expect, it } from "vitest";
import { WHATSAPP_EVENTS, WHATSAPP_LOCALES } from "./events.lib";
import {
  WHATSAPP_CART_URL,
  META_LIMITS,
  TWILIO_LIMITS,
  PARAM_MAX_LENGTH,
  SELLER_SUPPORT_URL,
  SELLER_TOP_UP_URL,
  TEMPLATE_EXAMPLES,
  TEMPLATE_PARAMS,
  WHATSAPP_FOOTER,
  WHATSAPP_TEMPLATES,
  WHATSAPP_TEMPLATE_LIST,
  buildTemplateSendComponents,
  buildTwilioContentVariables,
  getWhatsAppTemplate,
  renderTemplatePreview,
  sanitizeTemplateParam,
  templateButtonLabels,
  templateForEvent,
  toMetaTemplateDefinition,
  toTwilioBody,
  toTwilioContentDefinition,
  twilioVariableKeys,
  type TemplateParams,
} from "./templates.lib";

const PARAMS: TemplateParams = {
  customer_name: "Mona",
  store_name: "Rose Shop",
  order_number: "TB-1",
  total: "EGP 450",
  carrier: "Bosta",
  tracking_number: "123",
};

const LONGEST = Object.fromEntries(TEMPLATE_PARAMS.map((p) => [p, "x".repeat(500)])) as TemplateParams;

describe("WhatsApp templates", () => {
  it("has the nine code templates, all utility but the cart reminder", () => {
    expect(Object.keys(WHATSAPP_TEMPLATES).sort()).toEqual([
      "tallaby_cart_reminder",
      "tallaby_order_cancelled",
      "tallaby_order_confirmed",
      "tallaby_order_delivered",
      "tallaby_order_out_for_delivery",
      "tallaby_order_placed",
      "tallaby_order_received",
      "tallaby_order_shipped",
      "tallaby_seller_store_offline",
    ]);
    for (const t of WHATSAPP_TEMPLATE_LIST) expect(t.category).toBe(t.name === "tallaby_cart_reminder" ? "MARKETING" : "UTILITY");
  });

  it.each(WHATSAPP_TEMPLATE_LIST.flatMap((t) => WHATSAPP_LOCALES.map((l) => [t.name, l] as const)))(
    "%s (%s) respects Meta's rules",
    (name, locale) => {
      const t = getWhatsAppTemplate(name)!;
      const copy = t.copy[locale];
      expect(t.name).toMatch(/^[a-z0-9_]+$/);
      expect(t.name.length).toBeLessThanOrEqual(META_LIMITS.name);
      expect(copy.body.length).toBeLessThanOrEqual(META_LIMITS.body);
      // Exactly the declared parameters, in order, each once.
      const used = [...copy.body.matchAll(/\{\{([a-z_]+)\}\}/g)].map((m) => m[1]);
      expect(used).toEqual([...t.params]);
      // Meta rejects a body that starts or ends with a parameter.
      expect(copy.body.trimStart().startsWith("{{")).toBe(false);
      expect(copy.body.trimEnd().endsWith("}}")).toBe(false);
      // Names the store as the seller and Tallaby as the platform; the order
      // confirmation is the seller's own message (owner 2026-12-02): store name on top.
      if (t.name === "tallaby_order_placed") expect(copy.body.startsWith("🛍️ *{{store_name}}*")).toBe(true);
      else expect(copy.body).toContain(locale === "ar" ? "على طلبي" : "on Tallaby");
      // The longest values still fit.
      const rendered = renderTemplatePreview(t, locale, LONGEST).split(`\n\n${WHATSAPP_FOOTER}`)[0]!;
      expect(rendered.length).toBeLessThanOrEqual(META_LIMITS.body);
      for (const label of templateButtonLabels(t, locale)) {
        expect(label.length).toBeLessThanOrEqual(t.buttons === "track" || t.buttons === "cart" ? META_LIMITS.urlButton : META_LIMITS.quickReply);
      }
    }
  );

  it("keeps the footer within Meta's limit", () => {
    expect(WHATSAPP_FOOTER.length).toBeLessThanOrEqual(META_LIMITS.footer);
  });

  it("has no promotional wording", () => {
    for (const t of WHATSAPP_TEMPLATE_LIST) {
      for (const locale of WHATSAPP_LOCALES) {
        // The invoice line of the order confirmation is the order's own discount, not an offer.
        const body = t.copy[locale].body.replace(/^(الخصم|Discount): \{\{discount\}\}$/m, "");
        expect(body).not.toMatch(/coupon|discount|offer|sale|shop again|خصم|كوبون|عرض|تخفيض/i);
      }
    }
  });

  it("picks the template for each event", () => {
    expect(templateForEvent("order_placed", "pending").name).toBe("tallaby_order_placed");
    expect(templateForEvent("order_placed", "confirmed").name).toBe("tallaby_order_received");
    expect(templateForEvent("order_placed", null).name).toBe("tallaby_order_received");
    for (const event of WHATSAPP_EVENTS.filter((e) => e !== "order_placed")) {
      expect(templateForEvent(event, "pending").name).toBe(`tallaby_${event}`);
    }
    expect(getWhatsAppTemplate("toString")).toBeNull();
    expect(getWhatsAppTemplate("nope")).toBeNull();
  });
});

describe("sanitizeTemplateParam", () => {
  it("makes one line, never empty, capped", () => {
    expect(sanitizeTemplateParam("customer_name", "  Mona\n\tAli     Hassan ")).toBe("Mona Ali Hassan");
    expect(sanitizeTemplateParam("customer_name", "")).toBe("-");
    expect(sanitizeTemplateParam("tracking_number", null)).toBe("-");
    const long = sanitizeTemplateParam("store_name", "y".repeat(200));
    expect(long.length).toBe(PARAM_MAX_LENGTH.store_name);
    expect(long.endsWith("…")).toBe(true);
  });
});

describe("renderTemplatePreview", () => {
  it("fills the parameters and adds the footer and buttons", () => {
    const text = renderTemplatePreview(WHATSAPP_TEMPLATES.tallaby_order_placed, "ar", PARAMS);
    expect(text.startsWith("🛍️ *Rose Shop*\n\nمرحباً *Mona*\n\nتفاصيل طلبك رقم #TB-1\n")).toBe(true);
    expect(text).toContain("الإجمالي: *EGP 450*");
    // A missing value is sent as "-", never empty.
    expect(text).toContain("المجموع الفرعي: -");
    expect(text).toContain(WHATSAPP_FOOTER);
    expect(text).toContain("[ تأكيد الطلب ]");
    expect(text).toContain("[ إلغاء الطلب ]");
    expect(text).not.toContain("{{");
  });

  it("does not interpret replacement patterns in values", () => {
    const text = renderTemplatePreview(WHATSAPP_TEMPLATES.tallaby_order_received, "en", { ...PARAMS, customer_name: "$& {{total}}" });
    expect(text).toContain("Hi $& {{total}},");
  });
});

describe("buildTemplateSendComponents", () => {
  it("sends every named body parameter", () => {
    const components = buildTemplateSendComponents({ template: WHATSAPP_TEMPLATES.tallaby_order_delivered, params: PARAMS });
    expect(components).toEqual([
      {
        type: "body",
        parameters: [
          { type: "text", parameter_name: "customer_name", text: "Mona" },
          { type: "text", parameter_name: "order_number", text: "TB-1" },
          { type: "text", parameter_name: "store_name", text: "Rose Shop" },
          { type: "text", parameter_name: "total", text: "EGP 450" },
        ],
      },
    ]);
  });

  it("adds quick-reply payloads for the placed template", () => {
    const components = buildTemplateSendComponents({
      template: WHATSAPP_TEMPLATES.tallaby_order_placed,
      params: PARAMS,
      quickReplyPayloads: { confirm: "TB1.c.a", cancel: "TB1.x.a" },
    });
    expect(components.slice(1)).toEqual([
      { type: "button", sub_type: "quick_reply", index: "0", parameters: [{ type: "payload", payload: "TB1.c.a" }] },
      { type: "button", sub_type: "quick_reply", index: "1", parameters: [{ type: "payload", payload: "TB1.x.a" }] },
    ]);
    expect(() => buildTemplateSendComponents({ template: WHATSAPP_TEMPLATES.tallaby_order_placed, params: PARAMS })).toThrow();
  });

  it("adds the tracking token for shipped and out for delivery", () => {
    const shipped = buildTemplateSendComponents({ template: WHATSAPP_TEMPLATES.tallaby_order_shipped, params: PARAMS, linkToken: "abc.DEF-1" });
    expect(shipped[0]).toMatchObject({ type: "body" });
    expect((shipped[0] as { parameters: unknown[] }).parameters).toHaveLength(6);
    expect(shipped[1]).toEqual({ type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: "abc.DEF-1" }] });
    expect(() => buildTemplateSendComponents({ template: WHATSAPP_TEMPLATES.tallaby_order_out_for_delivery, params: PARAMS })).toThrow();
    expect(() =>
      buildTemplateSendComponents({ template: WHATSAPP_TEMPLATES.tallaby_order_shipped, params: PARAMS, linkToken: "a/b?c" })
    ).toThrow();
  });
});

describe("toMetaTemplateDefinition", () => {
  it("builds a named utility template with examples and quick replies", () => {
    const def = toMetaTemplateDefinition(WHATSAPP_TEMPLATES.tallaby_order_placed, "en");
    expect(def).toMatchObject({ name: "tallaby_order_placed", language: "en", category: "UTILITY", parameter_format: "NAMED" });
    expect(def.components[0]).toMatchObject({
      type: "BODY",
      example: {
        body_text_named_params: [
          { param_name: "store_name", example: "Rose Shop" },
          { param_name: "customer_name", example: "Mona" },
          { param_name: "order_number", example: "TB-10234" },
          { param_name: "items", example: "Stainless travel mug - Pink ×1, Canvas tote bag ×2" },
          { param_name: "subtotal", example: "EGP 390" },
          { param_name: "shipping", example: "EGP 60" },
          { param_name: "discount", example: "EGP 0" },
          { param_name: "total", example: "EGP 450" },
          { param_name: "address", example: "Ihsan Abdel Quddous St, Heliopolis, Cairo" },
        ],
      },
    });
    expect(def.components[1]).toEqual({ type: "FOOTER", text: WHATSAPP_FOOTER });
    expect(def.components[2]).toEqual({
      type: "BUTTONS",
      buttons: [
        { type: "QUICK_REPLY", text: "Confirm order" },
        { type: "QUICK_REPLY", text: "Cancel order" },
      ],
    });
  });

  it("builds the URL button with a dynamic suffix", () => {
    const def = toMetaTemplateDefinition(WHATSAPP_TEMPLATES.tallaby_order_shipped, "ar");
    expect(def.components[2]).toEqual({
      type: "BUTTONS",
      buttons: [{ type: "URL", text: "تتبع الطلب", url: "https://tallaby.com/wa/t/{{1}}", example: ["https://tallaby.com/wa/t/sample-token"] }],
    });
  });

  it("has no buttons component for a plain template", () => {
    expect(toMetaTemplateDefinition(WHATSAPP_TEMPLATES.tallaby_order_cancelled, "ar").components).toHaveLength(2);
  });
});

describe("Twilio content", () => {
  it("numbers variables in body order", () => {
    const t = WHATSAPP_TEMPLATES.tallaby_order_placed;
    expect(twilioVariableKeys(t)).toEqual({
      params: { store_name: "1", customer_name: "2", order_number: "3", items: "4", subtotal: "5", shipping: "6", discount: "7", total: "8", address: "9" },
      confirm: "10",
      cancel: "11",
    });
    expect(toTwilioBody(t, "en")).toContain("🛍️ *{{1}}*\n\nHello *{{2}}*\n\nYour order #{{3}} details\n\nItems:\n{{4}}\n");
    expect(toTwilioBody(WHATSAPP_TEMPLATES.tallaby_order_received, "en")).toContain("Hi {{1}},\nYour order {{2}} from {{3}} on Tallaby");
    expect(twilioVariableKeys(WHATSAPP_TEMPLATES.tallaby_order_shipped).token).toBe("7");
  });

  it("builds ContentVariables, collapsing newlines (Review Focus 5)", () => {
    const vars = buildTwilioContentVariables({
      template: WHATSAPP_TEMPLATES.tallaby_order_placed,
      params: {
        customer_name: "Mona\nAli",
        order_number: "TB-1",
        store_name: "Rose",
        total: "EGP 450",
        items: "Mug ×1,\tBag     ×2",
        subtotal: "EGP 390",
        shipping: "EGP 60",
        discount: "EGP 0",
        address: "",
      },
      quickReplyPayloads: { confirm: "TB1.c.x", cancel: "TB1.x.x" },
    });
    expect(vars).toEqual({
      "1": "Rose",
      "2": "Mona Ali",
      "3": "TB-1",
      "4": "Mug ×1, Bag ×2",
      "5": "EGP 390",
      "6": "EGP 60",
      "7": "EGP 0",
      "8": "EGP 450",
      "9": "-",
      "10": "TB1.c.x",
      "11": "TB1.x.x",
    });
    expect(() => buildTwilioContentVariables({ template: WHATSAPP_TEMPLATES.tallaby_order_placed, params: {} })).toThrow();
  });

  it("every template x language passes WhatsApp's variable rules (Review Focus 5)", () => {
    for (const template of WHATSAPP_TEMPLATE_LIST) {
      for (const lang of WHATSAPP_LOCALES) {
        const def = toTwilioContentDefinition(template, lang);
        const [type, content] = Object.entries(def.types)[0] as [string, { body: string; actions?: { title: string; id?: string; url?: string }[] }];
        const body = content.body;
        expect(body.length).toBeLessThanOrEqual(TWILIO_LIMITS.body);
        expect(body.trim()).not.toMatch(/^\{\{\d+\}\}/);
        expect(body.trim()).not.toMatch(/\{\{\d+\}\}[\s\p{P}]*$/u);
        expect(body).not.toMatch(/\}\}\s*\{\{/);
        const nums = [...body.matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1]));
        const unique = [...new Set(nums)].sort((a, b) => a - b);
        expect(unique).toEqual(unique.map((_, i) => i + 1));
        const words = body.replace(/\{\{\d+\}\}/g, " ").split(/\s+/).filter(Boolean).length;
        expect(words).toBeGreaterThanOrEqual(2 * new Set(nums).size + 1);
        for (const key of Object.keys(def.variables)) expect(def.variables[key]).toBeTruthy();
        for (const a of content.actions ?? []) {
          expect(a.title.length).toBeLessThanOrEqual(type === "twilio/quick-reply" ? TWILIO_LIMITS.quickReplyTitle : TWILIO_LIMITS.urlTitle);
        }
        expect(def).toMatchObject({ friendly_name: template.name, language: lang });
        expect(type).toBe(
          {
            confirm_cancel: "twilio/quick-reply",
            track: "twilio/call-to-action",
            cart: "twilio/call-to-action",
            topup_support: "twilio/call-to-action",
            none: "twilio/text",
          }[template.buttons],
        );
      }
    }
  });
});

describe("tallaby_cart_reminder (F-158)", () => {
  const t = WHATSAPP_TEMPLATES.tallaby_cart_reminder;
  const params = { customer_name: "Mona", store_name: "Rose", items: "Mug ×1" };

  it.each(WHATSAPP_LOCALES)("opens the cart through tallaby.com/wa/c and says how to stop (%s)", (lang) => {
    expect(WHATSAPP_CART_URL).toBe("https://tallaby.com/wa/c/{{1}}");
    const def = toTwilioContentDefinition(t, lang);
    const content = def.types["twilio/call-to-action"] as { body: string; actions: { type: string; title: string; url: string }[] };
    expect(content.actions).toEqual([{ type: "URL", title: t.copy[lang].urlButton, url: "https://tallaby.com/wa/c/{{4}}" }]);
    expect(content.body.trimEnd().endsWith(lang === "ar" ? "إيقاف" : "STOP")).toBe(true);
    expect(toMetaTemplateDefinition(t, lang).category).toBe("MARKETING");
  });

  it("needs its link token", () => {
    expect(buildTwilioContentVariables({ template: t, params, linkToken: "abc.DEF-1" })).toEqual({ "1": "Mona", "2": "Rose", "3": "Mug ×1", "4": "abc.DEF-1" });
    expect(() => buildTwilioContentVariables({ template: t, params })).toThrow();
    expect(() => buildTwilioContentVariables({ template: t, params, linkToken: "a/b?c" })).toThrow();
  });
});

describe("tallaby_seller_store_offline (F-138)", () => {
  const t = WHATSAPP_TEMPLATES.tallaby_seller_store_offline;

  it("has one parameter and two static URL buttons", () => {
    expect(t.params).toEqual(["store_name"]);
    expect(t.buttons).toBe("topup_support");
    expect(SELLER_TOP_UP_URL).toBe("https://dashboard.tallaby.com/wallet?topup=1&notice=store-offline");
    expect(SELLER_SUPPORT_URL).toBe("https://tallaby.com/wa/support");
    expect(templateButtonLabels(t, "ar")).toEqual(["اشحن المحفظة", "تواصل مع الدعم"]);
    expect(templateButtonLabels(t, "en")).toEqual(["Top up wallet", "Contact support"]);
  });

  it.each(WHATSAPP_LOCALES)("builds the Twilio call-to-action (%s)", (lang) => {
    const def = toTwilioContentDefinition(t, lang);
    expect(Object.keys(def.types)).toEqual(["twilio/call-to-action"]);
    const content = def.types["twilio/call-to-action"] as { body: string; actions: { type: string; title: string; url: string }[] };
    // Twilio's call-to-action body is capped at 640 characters; titles at 20.
    expect(content.body.length).toBeLessThanOrEqual(640);
    expect(content.body).toContain("{{1}}");
    expect(content.actions).toEqual([
      { type: "URL", title: t.copy[lang].urlButtons![0], url: SELLER_TOP_UP_URL },
      { type: "URL", title: t.copy[lang].urlButtons![1], url: SELLER_SUPPORT_URL },
    ]);
    for (const a of content.actions) expect(a.title.length).toBeLessThanOrEqual(20);
    expect(def.variables).toEqual({ "1": TEMPLATE_EXAMPLES[lang].store_name });
  });

  it.each(WHATSAPP_LOCALES)("builds the Meta definition with static URLs (%s)", (lang) => {
    const def = toMetaTemplateDefinition(t, lang);
    expect(def.category).toBe("UTILITY");
    expect(def.components[0]).toMatchObject({
      type: "BODY",
      example: { body_text_named_params: [{ param_name: "store_name", example: TEMPLATE_EXAMPLES[lang].store_name }] },
    });
    expect(def.components[2]).toEqual({
      type: "BUTTONS",
      buttons: [
        { type: "URL", text: t.copy[lang].urlButtons![0], url: SELLER_TOP_UP_URL },
        { type: "URL", text: t.copy[lang].urlButtons![1], url: SELLER_SUPPORT_URL },
      ],
    });
  });

  it("sends only the store name: no button values", () => {
    expect(buildTwilioContentVariables({ template: t, params: { store_name: "  Rose\nShop " } })).toEqual({ "1": "Rose Shop" });
    expect(buildTemplateSendComponents({ template: t, params: { store_name: "Rose Shop" } })).toEqual([
      { type: "body", parameters: [{ type: "text", parameter_name: "store_name", text: "Rose Shop" }] },
    ]);
    expect(twilioVariableKeys(t)).toEqual({ params: { store_name: "1" } });
  });

  it("leaves the order templates unchanged", () => {
    expect(templateForEvent("order_placed", "pending").buttons).toBe("confirm_cancel");
    expect(toTwilioContentDefinition(WHATSAPP_TEMPLATES.tallaby_order_shipped, "en").types["twilio/call-to-action"]).toMatchObject({
      actions: [{ type: "URL", title: "Track order", url: "https://tallaby.com/wa/t/{{7}}" }],
    });
    expect(toMetaTemplateDefinition(WHATSAPP_TEMPLATES.tallaby_order_delivered, "ar").components).toHaveLength(2);
  });
});
