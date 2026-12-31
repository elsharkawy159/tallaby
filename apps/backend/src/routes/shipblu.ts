import { Hono } from "hono";
import { handleShipbluWebhook } from "@workspace/lib/shipping/shipblu-ship";

const app = new Hono();

/**
 * ShipBlu order status webhook, one URL per store integration (ROADMAP.md
 * F-210). ShipBlu doesn't sign its messages: it sends back the per-store token
 * we gave it, and the status is re-read from ShipBlu with the store's key.
 */
app.post("/:integrationId", async (c) => {
  let body: unknown = null;
  try {
    body = await c.req.json();
  } catch {
    body = null;
  }

  try {
    const result = await handleShipbluWebhook(c.req.param("integrationId"), c.req.header("x-shipblu-token"), body);
    return c.json(result.body, result.status);
  } catch (error) {
    // Never echo the body: it carries customer data. The sync cron catches up.
    console.error("ShipBlu webhook: processing failed", (error as Error)?.name);
    return c.json({ ok: true, deferred: true }, 200);
  }
});

export default app;
