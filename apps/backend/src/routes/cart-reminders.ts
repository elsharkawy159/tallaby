import { Hono } from "hono";
import { dropLateCartReminderEmails, listPendingCartReminderEmails, planCartReminders, recordCartReminderOrders } from "@workspace/lib/cart-reminders/run";
import { dispatchWhatsAppMessages } from "@workspace/lib/whatsapp/server";
import { sendCartReminderEmail, type CartReminderEmailOutcome } from "../lib/emails/cart-reminder-email";

/**
 * Paid cart reminders (ROADMAP.md F-158), under internalApiAuth. The ten-minute
 * ecommerce job `cart-reminders` calls `/run`: it plans what is due on both
 * channels, hands the WhatsApp messages to the dispatcher and sends the emails
 * one by one. Nothing here can remind twice: planning is unique per cart and
 * attempt, and each send has its own once-only claim. Counts only in the answer
 * and the logs.
 */
const cartReminders = new Hono();

const WHATSAPP_BATCH = 50;
/** Under the job's 300 s; what is left waits for the next run. */
const EMAIL_BUDGET_MS = 200_000;

async function sendWhatsApp(ids: readonly string[]): Promise<void> {
  // The dispatcher never throws, and its own loop picks up anything left.
  for (let i = 0; i < ids.length; i += WHATSAPP_BATCH) await dispatchWhatsAppMessages({ ids: ids.slice(i, i + WHATSAPP_BATCH) });
}

async function sendEmails(startedAt: number): Promise<Record<CartReminderEmailOutcome, number>> {
  const counts = { sent: 0, skipped: 0, retry: 0, failed: 0 };
  for (const id of await listPendingCartReminderEmails()) {
    if (Date.now() - startedAt > EMAIL_BUDGET_MS) break;
    try {
      counts[await sendCartReminderEmail(id)] += 1;
    } catch (error) {
      // One reminder's database error never stops the others; it stays pending.
      counts.retry += 1;
      console.error("[cart-reminders] email run failed", id, (error as Error)?.name);
    }
  }
  return counts;
}

cartReminders.post("/run", async (c) => {
  const startedAt = Date.now();
  const orders = await recordCartReminderOrders();
  await dropLateCartReminderEmails();
  const [whatsapp, email] = [await planCartReminders("whatsapp"), await planCartReminders("email")];
  const summary: Record<string, unknown> = { orders };
  if (whatsapp.status === "done") {
    const { ids, ...counts } = whatsapp;
    summary.whatsapp = counts;
    void sendWhatsApp(ids);
  } else summary.whatsapp = whatsapp;
  if (email.status === "done") {
    const { ids: _ids, ...counts } = email;
    summary.email = { ...counts, emails: await sendEmails(startedAt) };
  } else summary.email = email;
  console.info("[cart-reminders]", JSON.stringify(summary));
  return c.json(summary, whatsapp.status === "error" || email.status === "error" ? 500 : 200);
});

export default cartReminders;
