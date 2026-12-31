import { Hono, type Context } from "hono";
import { hasEasykashCallbackFields } from "@workspace/lib/easykash";
import { handleEasykashCallback, handleStoreGatewayWebhook } from "@workspace/lib/payments/store-gateways/server";
import { afterGatewayPayment } from "../lib/after-gateway-payment";

const app = new Hono();

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The seller's own EasyKash account (ROADMAP.md F-98, docs/easykash.md §4.3).
 * One Callback URL per seller, pasted once in EasyKash › Integration
 * Settings. EasyKash checks the URL answers GET, so a GET with no callback
 * fields is a plain 200; a callback may come as a POST (JSON or form) or a GET
 * with the fields in the query. Registered before `/:integrationId`. Bodies
 * are never logged: they carry the buyer's details.
 */
async function easykashCallback(c: Context, fields: Record<string, unknown>) {
  try {
    const result = await handleEasykashCallback(c.req.param("sellerId")!, fields);
    await afterGatewayPayment(result);
    return c.json(result.body, result.status);
  } catch (error) {
    console.error("EasyKash callback failed", (error as Error)?.name);
    return c.json({ error: "Webhook processing failed" }, 500);
  }
}

app.get("/easykash/:sellerId", async (c) => {
  if (!UUID.test(c.req.param("sellerId"))) return c.json({ error: "Not found" }, 404);
  const query = c.req.query();
  if (!hasEasykashCallbackFields(query)) return c.json({ ok: true }, 200);
  return easykashCallback(c, query);
});

app.post("/easykash/:sellerId", async (c) => {
  if (!UUID.test(c.req.param("sellerId"))) return c.json({ error: "Not found" }, 404);
  const type = c.req.header("content-type") ?? "";
  const body: unknown =
    type.includes("application/x-www-form-urlencoded") || type.includes("multipart/form-data")
      ? await c.req.parseBody().catch(() => null)
      : await c.req.json().catch(() => null);
  const fields = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
  return easykashCallback(c, fields);
});

/**
 * The seller's own gateway (Paymob and Kashier, ROADMAP.md F-39; XPay, PayTabs,
 * Fawaterak, MyFatoorah and OPay, F-209), one URL per
 * store integration; we pass it to the gateway with every checkout. The
 * signature is checked with that store's keys inside the handler, and only
 * that store's orders can change. Paymob sends `?hmac=`, Kashier
 * `x-kashier-signature`, PayTabs and XPay sign the raw body; 200/409 are acks, 401 for a forged call.
 */
const SIGNATURE_HEADERS = ["x-kashier-signature", "xpay-signature", "signature", "myfatoorah-signature"] as const;

app.post("/:integrationId", async (c) => {
  const rawBody = await c.req.text().catch(() => "");
  let body: unknown = null;
  try {
    body = JSON.parse(rawBody);
  } catch {
    // Not JSON: the handler answers 400 or 401.
  }
  try {
    const result = await handleStoreGatewayWebhook(c.req.param("integrationId"), {
      body,
      rawBody,
      query: { hmac: c.req.query("hmac") },
      headers: Object.fromEntries(SIGNATURE_HEADERS.map((name) => [name, c.req.header(name)])),
    });
    await afterGatewayPayment(result);
    return c.json(result.body, result.status);
  } catch (error) {
    // Never echo the body: it carries customer and card data. 500 → the gateway retries.
    console.error("Store gateway webhook failed", (error as Error)?.name);
    return c.json({ error: "Webhook processing failed" }, 500);
  }
});

export default app;
