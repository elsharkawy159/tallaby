import { serve } from "@hono/node-server";
import { fetch as handle } from "./vercel-entry";
import { runHousekeeping } from "./lib/housekeeping";
import { runSouqListingRefresh } from "./lib/souq-listing";
import { startDirectOutboxRunner } from "./worker/run-outbox";
import { dispatchWebhookEvents, purgeOldWebhookEvents } from "@workspace/lib/webhooks/worker";
import { anyWhatsAppProviderConfigured, dispatchWhatsAppMessages } from "@workspace/lib/whatsapp/server";

/**
 * Production Node entry for the self-hosted image (apps/backend/Dockerfile,
 * docs/plans/hetzner-migration.md §6 step 2.1). It serves the same `fetch` as
 * the Vercel function, so routing, the `/` → `/api` redirect and the MCP paths
 * are identical. Vercel keeps building `src/vercel-entry.ts` (scripts/build.mjs).
 */

const port = Number(process.env.PORT) || 3000;
const hostname = "0.0.0.0";

/**
 * Behind the TLS-terminating proxy (Traefik) the socket is plain HTTP, so the
 * request URL would start with `http://`. Vercel hands the app `https://`
 * URLs, and the MCP resource match and the `/` redirect use the URL's origin,
 * so honour the proxy's `X-Forwarded-Proto: https` the way Vercel would.
 */
function withForwardedProto(request: Request): Request {
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (proto !== "https" || !request.url.startsWith("http://")) return request;
  return new Request(`https://${request.url.slice("http://".length)}`, request);
}

let stopping = false;

const server = serve({ fetch: (request) => handle(withForwardedProto(request)), port, hostname }, (info) => {
  console.log(`Backend listening on http://${hostname}:${info.port} (API at /api, public API at /v1, MCP at /mcp)`);
});

/**
 * WhatsApp dispatch loop (ROADMAP.md F-109, docs/whatsapp.md §4): every 15 s
 * when WHATSAPP_WORKER=1 and a provider's env (Meta or Twilio) is complete; otherwise it never
 * starts. One pass at a time; a pass with Admin's switch off reads one row
 * and sends nothing.
 */
const WHATSAPP_TICK_MS = 15_000;
let whatsAppTimer: NodeJS.Timeout | null = null;
if (process.env.WHATSAPP_WORKER === "1" && anyWhatsAppProviderConfigured()) {
  let inFlight = false;
  whatsAppTimer = setInterval(() => {
    if (inFlight) return;
    inFlight = true;
    dispatchWhatsAppMessages()
      .catch(() => undefined)
      .finally(() => {
        inFlight = false;
      });
  }, WHATSAPP_TICK_MS);
  whatsAppTimer.unref();
  console.log("WhatsApp worker started");
}

/**
 * Store webhooks (ROADMAP.md F-17c): every 5 s when WEBHOOKS_WORKER=1, one pass
 * at a time, and at once again while anyone has more waiting; and an hourly
 * purge of deliveries older than 30 days. A pass before migration 0198 does nothing. Two servers can run it: rows are claimed with
 * SKIP LOCKED.
 */
const WEBHOOKS_TICK_MS = 5_000;
const WEBHOOKS_PURGE_MS = 60 * 60 * 1000;
let webhooksTimer: NodeJS.Timeout | null = null;
if (process.env.WEBHOOKS_WORKER === "1") {
  let inFlight = false;
  let purgedAt = 0;
  webhooksTimer = setInterval(() => {
    if (inFlight) return;
    inFlight = true;
    void (async () => {
      let more = true;
      while (more && !stopping) {
        ({ more } = await dispatchWebhookEvents());
        if (Date.now() - purgedAt >= WEBHOOKS_PURGE_MS) {
          purgedAt = Date.now();
          await purgeOldWebhookEvents();
        }
      }
    })()
      .catch(() => undefined)
      .finally(() => {
        inFlight = false;
      });
  }, WEBHOOKS_TICK_MS);
  webhooksTimer.unref();
  console.log("Webhooks worker started");
}

/**
 * Hourly housekeeping, with or without the workers: old activity rows, spent
 * rate windows, codes and tokens. The first run is a minute after the start, so
 * a server that restarts often still cleans. Two servers can run it.
 */
const HOUSEKEEPING_MS = 60 * 60 * 1000;
const firstHousekeeping = setTimeout(() => void runHousekeeping(), 60_000);
const housekeepingTimer = setInterval(() => void runHousekeeping(), HOUSEKEEPING_MS);
firstHousekeeping.unref();
housekeepingTimer.unref();

/**
 * What Tallaby Souq lists (0218), rewritten every 5 minutes, first 10 seconds
 * after the start. Always on: while it is stopped, Souq falls back to a query
 * that takes about a second per page. Two servers can run it.
 */
const SOUQ_LISTING_MS = 5 * 60_000;
const firstSouqListing = setTimeout(() => void runSouqListingRefresh(), 10_000);
const souqListingTimer = setInterval(() => void runSouqListingRefresh(), SOUQ_LISTING_MS);
firstSouqListing.unref();
souqListingTimer.unref();

/**
 * Follow-up work saved with orders and payments (0219, docs/plans/redis-bullmq.md
 * §8.1): emails, WhatsApp messages, download links. On unless OUTBOX_RUNNER=off,
 * which is for when the worker container does it. Nothing to do before 0219 or
 * while the `job_outbox` switch is off. Two servers can run it.
 */
const outboxRunner = process.env.OUTBOX_RUNNER === "off" ? null : startDirectOutboxRunner();

function shutdown(signal: NodeJS.Signals): void {
  stopping = true;
  clearTimeout(firstHousekeeping);
  clearInterval(housekeepingTimer);
  clearTimeout(firstSouqListing);
  clearInterval(souqListingTimer);
  console.log(`Backend received ${signal}, closing`);
  if (whatsAppTimer) clearInterval(whatsAppTimer);
  if (webhooksTimer) clearInterval(webhooksTimer);
  const outboxStopped = outboxRunner?.stop().catch(() => undefined);
  server.close(async (error) => {
    await outboxStopped;
    if (error) {
      console.error("Backend close failed", error);
      process.exit(1);
    }
    process.exit(0);
  });
  // Do not hang on keep-alive sockets: Docker sends SIGKILL after its grace period anyway.
  setTimeout(() => process.exit(0), 10_000).unref();
}

process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
