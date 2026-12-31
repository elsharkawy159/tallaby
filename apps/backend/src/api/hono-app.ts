import { Hono } from "hono";
import { cors } from "hono/cors";
import emails from "../routes/emails";
import paymobRoutes from "../routes/paymob";
import kashierRoutes from "../routes/kashier";
import webhookRoutes from "../routes/webhooks";
import bostaWebhookRoutes from "../routes/bosta";
import shipbluWebhookRoutes from "../routes/shipblu";
import storePaymentsWebhookRoutes from "../routes/store-payments";
import tallabyPayWebhookRoutes from "../routes/tallaby-pay";
import { internal as whatsAppRoutes, webhook as whatsAppWebhookRoutes } from "../routes/whatsapp";
import { twilioWhatsAppWebhook } from "../routes/twilio-whatsapp";
import { internalApiAuth } from "../lib/middleware";
import statusRoutes from "../routes/status";
import cartReminderRoutes from "../routes/cart-reminders";

export const app = new Hono().basePath("/api");
app.use("/*", cors());

// Homepage (works on Vercel)
app.get("/", (c) => {
  return c.json({
    message: "Welcome to the Multi-Vendor E-commerce API Backend!",
  });
});

/**
 * Provider webhooks authenticate with their own signatures (Paymob HMAC,
 * Resend/Svix), so they must bypass the shared-secret middleware. `c.req.path`
 * includes the `/api` base path, hence matching on the full route. `/api/status`
 * only says whether the after-order work is moving, for the uptime check.
 */
const PUBLIC_PATHS = ["/api", "/api/", "/api/status"];
const PUBLIC_PATH_PREFIXES = [
  "/api/paymob/webhook",
  "/api/kashier/webhook",
  "/api/webhooks/",
];

// Apply internal API auth middleware to all routes except the homepage and
// signature-verified provider webhooks.
app.use("*", async (c, next) => {
  const path = c.req.path;
  if (
    PUBLIC_PATHS.includes(path) ||
    PUBLIC_PATH_PREFIXES.some((prefix) => path.startsWith(prefix))
  ) {
    return next();
  }
  return internalApiAuth()(c, next);
});

// Routes

app.route("/status", statusRoutes);
app.route("/emails", emails);
app.route("/paymob", paymobRoutes);
app.route("/kashier", kashierRoutes);
app.route("/webhooks/bosta", bostaWebhookRoutes);
app.route("/webhooks/shipblu", shipbluWebhookRoutes);
app.route("/webhooks/store-payments", storePaymentsWebhookRoutes);
app.route("/webhooks/tallaby-pay", tallabyPayWebhookRoutes);
app.route("/webhooks/whatsapp", whatsAppWebhookRoutes);
app.route("/webhooks/twilio/whatsapp", twilioWhatsAppWebhook);
app.route("/whatsapp", whatsAppRoutes);
app.route("/cart-reminders", cartReminderRoutes);
app.route("/webhooks", webhookRoutes);
