import { logServerError } from "@workspace/db/log";
import { repairMissingCommissions, ringEndingTrials } from "@workspace/lib/partners/server";
import { approveDueCredits, emptyOldInvites, repairAcquisitions, repairFirstPayments, repairLeads } from "@workspace/lib/sales/server";
import { dispatchWebhookEvents, purgeOldWebhookEvents } from "@workspace/lib/webhooks/worker";
import { anyWhatsAppProviderConfigured, dispatchWhatsAppMessages } from "@workspace/lib/whatsapp/server";
import { runOutsideChat, runSiteReadings } from "../lib/outside-chat";
import { sendCareersEmails } from "../lib/emails/careers-email";
import { checkInviteSettings, sendInviteEmails } from "../lib/emails/merchant-invites";
import { sendPartnerEmails } from "../lib/emails/partner-email";
import { sendUnreadChatEmails } from "../lib/emails/talent-unread-email";
import { runHousekeeping } from "../lib/housekeeping";
import { runSouqListingRefresh } from "../lib/souq-listing";

/**
 * The work that repeats on its own, run by the backend, or by the worker
 * container once it exists. Two processes can run it at once: rows are claimed
 * with SKIP LOCKED and the rest is idempotent.
 */

/** WhatsApp dispatch (ROADMAP.md F-109, docs/whatsapp.md §4). A pass with Admin's switch off reads one row and sends nothing. */
const WHATSAPP_TICK_MS = 15_000;
/** Store webhooks (F-17c); a pass before 0198 does nothing. */
const WEBHOOKS_TICK_MS = 5_000;
/** Deliveries older than 30 days. */
const WEBHOOKS_PURGE_MS = 60 * 60 * 1000;
/** Old activity rows, spent rate windows, codes and tokens, finished follow-up work. */
const HOUSEKEEPING_MS = 60 * 60 * 1000;
/** A server that restarts often still cleans. */
const HOUSEKEEPING_FIRST_MS = 60_000;
/** Emails about chat messages nobody read (F-189e): the wait itself is 10 minutes. */
const CHAT_EMAILS_MS = 2 * 60_000;
/** What Tallaby Souq lists (0218). While it is stopped, Souq falls back to a query of about a second per page. */
const SOUQ_LISTING_MS = 5 * 60_000;
const SOUQ_LISTING_FIRST_MS = 10_000;
/** Emails of partners.tallaby.com (F-202a). */
const PARTNER_EMAILS_MS = 60_000;
/** Emails of careers.tallaby.com (F-203). Needs 0244 and 0245. */
const CAREERS_EMAILS_MS = 60_000;
/** Payments and emails of chat.tallaby.com (F-206f). Needs 0259. Does nothing while its switch is off. */
const OUTSIDE_CHAT_MS = 5 * 60_000;
/** Reading outside websites (F-206f): a pass works up to 4 minutes, and with none waiting it is two queries. */
const SITE_READINGS_MS = 60_000;
/** Invites of merchants and their reminders (F-202d). Needs 0252. Nothing goes out while its sender's switch is off. */
const INVITE_EMAILS_MS = 60_000;
/** Commissions that failed when a merchant paid, and origins that failed at sign-up. A server that restarts often still checks. */
const DAILY_REPAIR_MS = 24 * 60 * 60 * 1000;
const DAILY_REPAIR_FIRST_MS = 5 * 60_000;

/** Does nothing before 0243. One that was missed means something failed that day, so it is worth a look. */
async function addMissedCommissions(): Promise<void> {
  try {
    const { posted } = await repairMissingCommissions();
    if (posted > 0) console.warn("[referrals] missed commissions added", { posted });
  } catch (error) {
    logServerError("referrals", "commission check failed", {}, error);
  }
}

/** Where merchants came from (F-202d), when saving it failed at sign-up. Needs 0248. */
async function saveMissedOrigins(): Promise<void> {
  try {
    const saved = await repairAcquisitions();
    if (saved > 0) console.warn("[sales] missed merchant origins saved", { saved });
  } catch (error) {
    logServerError("sales", "merchant origin check failed", {}, error);
  }
}

/** Merchants' first payments (F-202d), when saving one failed as it was paid. Needs 0249. */
async function saveMissedFirstPayments(): Promise<void> {
  try {
    const saved = await repairFirstPayments();
    if (saved > 0) console.warn("[sales] missed first payments saved", { saved });
  } catch (error) {
    logServerError("sales", "first payment check failed", {}, error);
  }
}

/** Leads (F-202d): statuses the sign-up, the payment or an invite couldn't set, and what may not be kept. After the origins and the payments, which it reads. Needs 0260. */
async function keepLeads(): Promise<void> {
  try {
    const changed = await repairLeads();
    if (changed > 0) console.warn("[sales] leads updated by the daily check", { changed });
  } catch (error) {
    logServerError("sales", "lead check failed", {}, error);
  }
}

/** Bonus credits whose waiting time is over (F-202d). Needs 0249. */
async function approveCredits(): Promise<void> {
  try {
    await approveDueCredits();
  } catch (error) {
    logServerError("sales", "credit approval run failed", {}, error);
  }
}

/** What is known of people whose invite ended long ago (F-202d). Needs 0252. */
async function emptyInvites(): Promise<void> {
  try {
    await emptyOldInvites();
  } catch (error) {
    logServerError("sales", "emptying old invites failed", {}, error);
  }
}

/** The partners' bells for merchants whose trial ends soon (F-202d). Needs 0254. */
async function ringTrials(): Promise<void> {
  try {
    await ringEndingTrials();
  } catch (error) {
    logServerError("referrals", "the bells of ending trials failed", {}, error);
  }
}

/** What a payment or a sign-up couldn't save that day, then the credits that are due, the invites that are old and the trials that end soon. Origins go first: a commission's partner and a payment's owner come from there. */
async function repairMissed(): Promise<void> {
  await saveMissedOrigins();
  await addMissedCommissions();
  await saveMissedFirstPayments();
  await keepLeads();
  await approveCredits();
  await emptyInvites();
  await ringTrials();
}

export function startBackgroundLoops(): { stop: () => Promise<void> } {
  let stopping = false;
  const timers: NodeJS.Timeout[] = [];
  const running = new Set<Promise<void>>();

  /** Runs `work` every `ms`, one at a time; errors are the work's own to log. */
  const every = (ms: number, work: () => Promise<unknown>, firstMs?: number) => {
    let current: Promise<void> | null = null;
    const run = () => {
      if (stopping || current) return;
      const pass: Promise<void> = work()
        .then(
          () => undefined,
          () => undefined,
        )
        .finally(() => {
          current = null;
          running.delete(pass);
        });
      current = pass;
      running.add(pass);
    };
    timers.push(setInterval(run, ms));
    if (firstMs !== undefined) timers.push(setTimeout(run, firstMs));
  };

  if (process.env.WHATSAPP_WORKER === "1" && anyWhatsAppProviderConfigured()) {
    every(WHATSAPP_TICK_MS, () => dispatchWhatsAppMessages());
    console.log("WhatsApp worker started");
  }

  if (process.env.WEBHOOKS_WORKER === "1") {
    let purgedAt = 0;
    every(WEBHOOKS_TICK_MS, async () => {
      let more = true;
      // At once again while anyone has more waiting.
      while (more && !stopping) {
        ({ more } = await dispatchWebhookEvents());
        if (Date.now() - purgedAt >= WEBHOOKS_PURGE_MS) {
          purgedAt = Date.now();
          await purgeOldWebhookEvents();
        }
      }
    });
    console.log("Webhooks worker started");
  }

  every(HOUSEKEEPING_MS, runHousekeeping, HOUSEKEEPING_FIRST_MS);
  every(CHAT_EMAILS_MS, sendUnreadChatEmails);
  every(PARTNER_EMAILS_MS, sendPartnerEmails);
  checkInviteSettings();
  every(INVITE_EMAILS_MS, sendInviteEmails);
  every(CAREERS_EMAILS_MS, sendCareersEmails);
  every(OUTSIDE_CHAT_MS, runOutsideChat);
  every(SITE_READINGS_MS, runSiteReadings);
  every(DAILY_REPAIR_MS, repairMissed, DAILY_REPAIR_FIRST_MS);
  every(SOUQ_LISTING_MS, runSouqListingRefresh, SOUQ_LISTING_FIRST_MS);
  for (const timer of timers) timer.unref();

  return {
    stop: async () => {
      stopping = true;
      for (const timer of timers) clearInterval(timer);
      await Promise.all(running);
    },
  };
}
