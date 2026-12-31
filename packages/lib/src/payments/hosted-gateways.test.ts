import { describe, expect, it, vi } from "vitest";
import {
  HOSTED_GATEWAY_PROVIDERS,
  isCompleteHostedSecret,
  majorToPiastres,
  readHostedNotice,
  readHostedPayment,
  type HostedGatewayProvider,
} from "./hosted-gateways.lib";
import { SECRETS, hex, paidAnswer, signedNotice } from "./hosted-gateways.fixtures";
import { createHostedCheckout, fetchHostedPayment, registerXpayWebhook, verifyHostedGateway } from "./hosted-gateways.server";
import {
  STORE_GATEWAY_PROVIDERS,
  gatewayCollector,
  isCompleteSecret,
  parseGatewayReference,
  validateGatewayInput,
} from "./store-gateways.lib";
import { GATEWAY_CURRENCIES, gatewaySupportsCurrency } from "./store-methods";

const ORDER = "11111111-1111-4111-8111-111111111111";
const REF = `${ORDER}_abc123`;
const NOW = 1_790_000_000_000;
const signed = (provider: HostedGatewayProvider) => signedNotice(provider, REF, { nowMs: NOW });
const PAID = paidAnswer(REF);
const UNPAID: Record<HostedGatewayProvider, unknown> = {
  xpay: { ...PAID.xpay, paymentStatus: "unpaid" },
  paytabs: { ...PAID.paytabs, payment_result: { response_status: "D" } },
  fawaterak: { status: "success", data: { invoice_id: 77, paid: 0 } },
  myfatoorah: { IsSuccess: true, Data: { Invoice: { Id: "5", Status: "PENDING" } } },
  opay: { code: "00000", data: { status: "PENDING" } },
};

const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe.each(HOSTED_GATEWAY_PROVIDERS)("%s", (provider) => {
  const secret = SECRETS[provider];

  it("is a seller gateway with its own currencies", () => {
    expect(STORE_GATEWAY_PROVIDERS).toContain(provider);
    expect(gatewayCollector(provider)).toBe("seller");
    expect(gatewaySupportsCurrency(provider, "EGP")).toBe(true);
    // Three-decimal currencies would be miscounted.
    for (const currency of ["KWD", "BHD", "OMR"]) expect(GATEWAY_CURRENCIES[provider]).not.toContain(currency);
  });

  it("accepts its keys, keeps the saved ones for blank fields and refuses missing ones", () => {
    const ok = validateGatewayInput(provider, { ...secret, mode: "test" });
    expect(ok).toMatchObject({ success: true, mode: "test" });
    expect(validateGatewayInput(provider, { mode: "test" }, secret)).toMatchObject({ success: true });
    expect(validateGatewayInput(provider, { mode: "test" })).toMatchObject({ success: false });
    expect(isCompleteSecret(provider, secret)).toBe(true);
    expect(isCompleteSecret(provider, {})).toBe(false);
  });

  it("reads a genuine message and refuses a forged one", () => {
    const { id, ...req } = signed(provider);
    expect(readHostedNotice(provider, secret, req, NOW)).toEqual({ kind: "lookup", id });
    const other = Object.fromEntries(Object.entries(secret).map(([k, v]) => [k, `${v}x`])) as never;
    expect(readHostedNotice(provider, other, req, NOW)).toEqual({ kind: "invalid_signature" });
    // Another payment named under the same signature.
    const forged = JSON.parse(req.rawBody!.replaceAll(id, `${id}9`)) as unknown;
    expect(readHostedNotice(provider, secret, { ...req, body: forged, rawBody: JSON.stringify(forged) }, NOW)).toEqual({ kind: "invalid_signature" });
  });

  it("reads the amount, currency and order from the status answer only when it is paid", () => {
    const payment = readHostedPayment(provider, PAID[provider]);
    expect(payment).toMatchObject({ status: "SUCCESS", amountPiastres: 30000, currency: "EGP", reference: REF });
    expect(parseGatewayReference((payment as { reference: string }).reference)).toBe(ORDER);
    expect(readHostedPayment(provider, UNPAID[provider])).toBe("not_paid");
    for (const bad of [null, {}, [], "x"]) expect(readHostedPayment(provider, bad)).toBeNull();
  });

  it("asks for the payment with the seller's key, and throws when it can't", async () => {
    const fetchMock = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => answer(PAID[provider]));
    expect(await fetchHostedPayment(provider, secret, "live", "id/1", { fetch: fetchMock })).toMatchObject({ amountPiastres: 30000 });
    expect(String(fetchMock.mock.calls[0]![0])).toMatch(/^https:\/\//);
    await expect(fetchHostedPayment(provider, secret, "live", "1", { fetch: async () => answer({}, 503) })).rejects.toThrow("503");
  });

  it("sends the exact amount, our reference and address, and returns the page", async () => {
    const page = "https://pay.example/1";
    const fetchMock = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
      answer({ url: page, redirect_url: page, code: "00000", data: { url: page, cashierUrl: page }, Data: { PaymentURL: page } }),
    );
    const url = await createHostedCheckout(
      provider,
      secret,
      "live",
      {
        amountPiastres: 30050,
        currency: "EGP",
        reference: REF,
        description: "Order 12",
        webhookUrl: "https://api.example/hook",
        returnUrl: "https://shop.example/back",
        locale: "ar",
        buyer: { name: "منى علي", email: null, phone: "01000000000" },
      },
      { fetch: fetchMock },
    );
    expect(url).toBe(page);
    const body = String(fetchMock.mock.calls[0]![1]!.body);
    expect(body).toContain(REF);
    expect(body).toMatch(/30050|300\.50?/);
    // XPay is told our address when it is connected, not with each payment.
    expect(body.includes("https://api.example/hook")).toBe(provider !== "xpay");
    await expect(
      createHostedCheckout(provider, secret, "live", {
        amountPiastres: 100, currency: "EGP", reference: REF, description: "x", webhookUrl: "https://a.b", returnUrl: "https://a.b", locale: "en", buyer: {},
      }, { fetch: async () => answer({ code: "00000", url: "javascript:alert(1)" }) }),
    ).rejects.toThrow();
  });

  it("tells wrong keys from a gateway that is down", async () => {
    const check = (status: number, body: unknown = {}) => verifyHostedGateway(provider, secret, "live", { fetch: async () => answer(body, status) });
    expect(await check(401)).toBe("keys_rejected");
    expect(await check(503)).toBe("gateway_unreachable");
    expect(await check(429)).toBe("gateway_unreachable");
    expect(await check(200, { status: "success", code: "00000", data: { cashierUrl: "https://pay.example" } })).toBe("ok");
    expect(await verifyHostedGateway(provider, secret, "live", { fetch: async () => Promise.reject(new Error("offline")) })).toBe("gateway_unreachable");
  });
});

describe("details that differ", () => {
  it("XPay: refuses an old message, takes the mode from the key and needs a registered address", async () => {
    const { id: _id, ...req } = signed("xpay");
    expect(readHostedNotice("xpay", SECRETS.xpay, req, NOW + 301_000)).toEqual({ kind: "invalid_signature" });
    expect(validateGatewayInput("xpay", { secretKey: "sk_live_12345678" })).toMatchObject({ success: true, mode: "live" });
    expect(validateGatewayInput("xpay", { secretKey: "pk_live_12345678" })).toEqual({ success: false, error: "invalid_secret_key" });
    expect(isCompleteHostedSecret("xpay", { secretKey: "sk_live_12345678" })).toBe(false);
    const saved = await registerXpayWebhook("sk_live_12345678", "https://api.example/hook", { fetch: async () => answer({ id: "we_1", secret: "whsec_1" }, 201) });
    expect(isCompleteHostedSecret("xpay", saved)).toBe(true);
  });

  it("PayTabs: checks the country, matches the docs' signature example, and never counts a refund as a payment", () => {
    expect(validateGatewayInput("paytabs", { ...SECRETS.paytabs, region: "mars", mode: "live" })).toEqual({ success: false, error: "invalid_region" });
    const example = "cartId=cart_11111&customerEmail=email%40domain.com&respCode=G84718&respMessage=Authorised&respStatus=A&tranRef=TST2215201242166";
    expect(hex("sha256", "SGJNZ96JLG-JDMKHGRWT9-RWRK2KJNRJ", example)).toBe("7a181a32c768621eb6966107752ee70205a01f1c4403a3d13c0ff604f591f988");
    expect(readHostedPayment("paytabs", { ...PAID.paytabs, tran_type: "Refund" })).toBe("not_paid");
  });

  it("Fawaterak: ignores failed and expired messages, and reads its payload as text too", () => {
    const req = { query: {}, headers: {} };
    expect(readHostedNotice("fawaterak", SECRETS.fawaterak, { ...req, body: { invoice_id: 1, errorMessage: "declined" } })).toEqual({ kind: "ignored" });
    expect(readHostedNotice("fawaterak", SECRETS.fawaterak, { ...req, body: { status: "EXPIRED", referenceId: "1" } })).toEqual({ kind: "ignored" });
    const data = { ...(PAID.fawaterak.data as object), pay_load: JSON.stringify({ reference: REF }) };
    expect(readHostedPayment("fawaterak", { status: "success", data })).toMatchObject({ reference: REF });
  });

  it("OPay: a voided payment isn't paid", () => {
    expect(readHostedPayment("opay", { code: "00000", data: { ...(PAID.opay.data as object), isVoided: true } })).toBe("not_paid");
  });

  it("counts amounts exactly", () => {
    expect([majorToPiastres("300"), majorToPiastres(0.1), majorToPiastres("1,250.75"), majorToPiastres("19.99")]).toEqual([30000, 10, 125075, 1999]);
    expect([majorToPiastres("1.999"), majorToPiastres("-5"), majorToPiastres(""), majorToPiastres(null)]).toEqual([null, null, null, null]);
  });
});
