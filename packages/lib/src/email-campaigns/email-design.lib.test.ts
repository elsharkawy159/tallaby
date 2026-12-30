import { describe, expect, it } from "vitest";
import {
  campaignSendError,
  designFromText,
  designProductIds,
  designSendError,
  designText,
  EMAIL_BLOCKS_MAX,
  EMAIL_TEMPLATE_IDS,
  emailTemplate,
  parseCampaignInput,
  parseEmailDesign,
  readEmailDesign,
  type EmailDesign,
} from "./email-campaigns.lib";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const design = (blocks: unknown[], extra: object = {}) => ({ version: 1, blocks, ...extra });
const parsed = (raw: unknown): EmailDesign => {
  const result = parseEmailDesign(raw);
  if (!result.ok) throw new Error(result.error);
  return result.value;
};

describe("parseEmailDesign", () => {
  it("drops unknown blocks, fields and values", () => {
    const value = parsed(
      design([{ id: "a", type: "script", html: "<script>" }, { id: "b", type: "text", text: "Hi", align: "right", html: "<b>" }, null], {
        style: { headerColor: "red;background:url(x)", buttonColor: "#AABBCC", font: "Comic" },
      }),
    );
    expect(value.blocks).toEqual([{ id: "b", type: "text", text: "Hi", align: "start" }]);
    expect(value.style).toEqual({ headerColor: null, buttonColor: "#aabbcc", backgroundColor: null, font: "store" });
  });

  it("keeps block ids unique and caps the number of blocks", () => {
    const value = parsed(design(Array.from({ length: 40 }, () => ({ id: "same", type: "divider" }))));
    expect(value.blocks).toHaveLength(EMAIL_BLOCKS_MAX);
    expect(new Set(value.blocks.map((b) => b.id)).size).toBe(EMAIL_BLOCKS_MAX);
  });

  it("allows 10 products over all blocks", () => {
    const ids = Array.from({ length: 8 }, (_, i) => uuid(i));
    const more = Array.from({ length: 8 }, (_, i) => uuid(i + 20));
    const value = parsed(design([{ type: "products", productIds: ids }, { type: "products", productIds: more }]));
    expect(designProductIds(value)).toEqual([...ids, ...more.slice(0, 2)]);
  });

  it("refuses a link in any text", () => {
    for (const block of [
      { type: "heading", text: "see evil.com" },
      { type: "text", text: "http://a.b" },
      { type: "image", alt: "www.x.com" },
      { type: "coupon", text: "evil.shop" },
    ])
      expect(parseEmailDesign(design([block]))).toEqual({ ok: false, error: "bodyLink" });
    expect(parseEmailDesign(design([{ type: "button", label: "evil.com" }]))).toEqual({ ok: false, error: "ctaLink" });
    expect(parseEmailDesign(design([], { footer: { note: "evil.com" } }))).toEqual({ ok: false, error: "bodyLink" });
  });

  it("takes a picture only by its place in the media library", () => {
    const image = (path: unknown) => parsed(design([{ id: "i", type: "image", path }])).blocks[0];
    expect(image("https://evil.example/x.png")).toMatchObject({ path: null });
    expect(image(`${uuid(1)}/../x.png`)).toMatchObject({ path: null });
    expect(image(`${uuid(1)}/${uuid(2)}/${uuid(3)}.png`)).toMatchObject({ path: `${uuid(1)}/${uuid(2)}/${uuid(3)}.png` });
  });
});

describe("designSendError", () => {
  const error = (...blocks: unknown[]) => designSendError(parsed(design(blocks)));
  const text = { type: "text", text: "Hi" };

  it("names the part that isn't finished", () => {
    expect(error({ type: "header" }, { type: "social" })).toBe("bodyRequired");
    expect(error(text)).toBeNull();
    expect(error(text, { type: "image" })).toBe("imageRequired");
    expect(error(text, { type: "button", label: "" })).toBe("buttonRequired");
    expect(error(text, { type: "products", productIds: [] })).toBe("productsRequired");
    expect(error(text, { type: "coupon" })).toBe("couponRequired");
  });

  it("a button opens only the store's own pages", () => {
    const to = (path: string) => error(text, { type: "button", label: "Go", link: { to: "path", path } });
    expect(to("/pages/about?x=1")).toBeNull();
    for (const path of ["", "about", "//evil.example", "/\\evil.example", "https://evil.example", "javascript:alert(1)", '/"><script>']) expect(to(path)).toBe("linkRequired");
    expect(error(text, { type: "button", label: "Go", link: { to: "product" } })).toBe("linkRequired");
  });
});

describe("campaign content", () => {
  it("fills the text and products from the design", () => {
    const res = parseCampaignInput({
      subject: "Hi",
      body: "ignored",
      ctaLabel: "ignored",
      design: design([{ type: "heading", text: "New" }, { type: "text", text: "Look" }, { type: "products", productIds: [uuid(1)] }]),
    });
    if (!res.ok) throw new Error(res.error);
    expect(res.value).toMatchObject({ body: "New\n\nLook", ctaLabel: null, productIds: [uuid(1)] });
    expect(campaignSendError(res.value)).toBeNull();
    expect(campaignSendError({ ...res.value, subject: "" })).toBe("subjectRequired");
  });

  it("an older campaign has no design and is still sent from its text", () => {
    const res = parseCampaignInput({ subject: "Hi", body: "Text", productIds: [uuid(1)] });
    if (!res.ok) throw new Error(res.error);
    expect(res.value.design).toBeNull();
    expect(readEmailDesign(null)).toBeNull();
    const old = designFromText({ heading: "Hi", body: "Text", buttonLabel: "Shop", productIds: [uuid(1)] });
    expect(old.blocks.map((b) => b.type)).toEqual(["header", "heading", "text", "products", "button", "social"]);
    expect(designSendError(old)).toBeNull();
    expect(readEmailDesign(old)).toEqual(old);
  });
});

describe("templates", () => {
  it("are already clean, and only miss what the seller must pick", () => {
    for (const id of EMAIL_TEMPLATE_IDS)
      for (const locale of ["ar", "en"] as const) {
        const { subject, design: template } = emailTemplate(id, locale, [uuid(1)]);
        expect(parsed(template)).toEqual(template);
        expect(designText(template).length > 0 && subject.length > 0).toBe(id !== "blank");
        expect(designSendError(template)).toBe(id === "blank" ? "bodyRequired" : id === "coupon" ? "couponRequired" : null);
      }
  });
});
