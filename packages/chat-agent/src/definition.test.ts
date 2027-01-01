import { describe, expect, it, vi } from "vitest";
import { runTurn, type AiQuota, type TurnDeps } from "@workspace/agent/core";
import type { StoreConnector } from "./connectors/store-connector.types";
import { createChatFeature } from "./definition";
import { chatInputSchema } from "./dto/chat.dto";

const info = { name: "نور", about: null, currency: "EGP", returnPolicy: null, shippingPolicy: null, payment: { methods: [], cashMaxOrder: null, depositRequired: false }, hasWhatsapp: false };
const emptyStore = (): StoreConnector => ({
  findProducts: vi.fn(async () => []),
  productsByIds: vi.fn(async () => []),
  info: async () => info,
  delivery: async () => ({ currency: "EGP", place: null, area: null, areas: [], estimate: false }),
  knowledge: async () => [],
});
const quota = (): AiQuota => ({ claim: vi.fn(async (id: string) => ({ ok: true as const, claimId: id })), refund: vi.fn(async () => {}), balance: async () => null });
const model = (object: unknown) => vi.fn(async () => ({ object, usage: {}, modelId: "m" })) as unknown as TurnDeps["generate"];
const input = (over: object) => chatInputSchema.parse({ text: "x", locale: "ar", ...over });
const context = (paid: AiQuota) => ({ turnId: "t", sellerId: "s", refId: "st", quota: paid });

describe("the chat feature", () => {
  it("answers a greeting or emojis free, reading nothing", async () => {
    const store = emptyStore(), paid = quota(), generate = model({});
    for (const text of ["السلام عليكم", "😍😍"]) expect(await runTurn(createChatFeature(store), input({ text }), context(paid), { generate })).toMatchObject({ status: "ready" });
    expect(store.findProducts).not.toHaveBeenCalled();
    expect(paid.claim).not.toHaveBeenCalled();
  });

  it("refuses 5,000 characters and foreign ids at the door", () => {
    expect(chatInputSchema.safeParse({ text: "ا".repeat(5000), locale: "ar" }).success).toBe(false);
    expect(chatInputSchema.safeParse({ text: "x", locale: "ar", recentProductIds: ["1; drop"] }).success).toBe(false);
  });

  it("shows no made-up product in an empty store", async () => {
    const generate = model({ text: "المنتج ده مش عندنا", products: ["p1"], topic: "products", needsHuman: false });
    expect(await runTurn(createChatFeature(emptyStore()), input({ text: "عندكم شنطة؟" }), context(quota()), { generate })).toMatchObject({ status: "answered", answer: { products: [] } });
  });

  it("stays on the AI it was tested with, whatever Admin chose", async () => {
    const generate = model({ text: "لا", products: [], topic: "products", needsHuman: false });
    await runTurn(createChatFeature(emptyStore()), input({ text: "شنطة" }), context(quota()), { generate });
    expect(generate).toHaveBeenCalledWith(expect.objectContaining({ choice: "gemini", tier: "fast" }));
  });

  it("gives the reply back for a made-up price", async () => {
    const paid = quota();
    const generate = model({ text: "بـ 50 جنيه", products: [], topic: "products", needsHuman: false });
    expect(await runTurn(createChatFeature(emptyStore()), input({ text: "بكام الشنطة؟" }), context(paid), { generate })).toMatchObject({ status: "failed", error: "rejected", reason: "wrong_money" });
    expect(paid.refund).toHaveBeenCalledTimes(1);
  });

  it("doesn't answer \"best sellers\" with the last products, unless the seller wrote an answer", async () => {
    const question = input({ text: "ايه الأكثر مبيعًا عندكم؟", history: [{ role: "user", text: "لانش بوكس" }], recentProductIds: ["11111111-1111-4111-8111-111111111111"] });
    const generate = model({ text: "الأكثر مبيعًا هو المج", products: [], topic: "products", needsHuman: false });
    const store = emptyStore();
    expect(await runTurn(createChatFeature(store), question, context(quota()), { generate })).toMatchObject({ answer: { text: expect.stringContaining("معنديش معلومة") } });
    expect(store.productsByIds).not.toHaveBeenCalled();
    expect(store.findProducts).toHaveBeenCalled();
    const known = { ...emptyStore(), knowledge: async () => [{ id: "k", question: "ايه الأكثر مبيعا؟", answer: "المج الأسود" }] };
    expect(await runTurn(createChatFeature(known), question, context(quota()), { generate })).toMatchObject({ answer: { text: "الأكثر مبيعًا هو المج" } });
  });

  it("never asks another store for products it was told about: ids go through the connector", async () => {
    const store = emptyStore();
    const id = "11111111-1111-4111-8111-111111111111";
    await runTurn(createChatFeature(store), input({ text: "طب فيها اسود؟", history: [{ role: "user", text: "شنطة" }], recentProductIds: [id] }), context(quota()), { generate: model({ text: "لا", products: [], topic: "products", needsHuman: false }) });
    expect(store.productsByIds).toHaveBeenCalledWith([id]);
  });
});
