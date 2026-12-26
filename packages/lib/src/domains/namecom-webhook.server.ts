/**
 * What a verified name.com webhook does (F-133g). Delivery is at-least-once,
 * so each eventId is handled once (`namecom_webhook_events`). Events are
 * information only: no money moves here. Server-only.
 */
import { adminNotifications, and, db, eq, inArray, namecomWebhookEvents, registeredDomains, sellerNotifications } from "@workspace/db";

/** Our credit below this (USD) rings the Admin bell. */
export const REGISTRAR_CREDIT_FLOOR_USD = 100;

/** Domain names mentioned anywhere obvious in the payload (the shapes aren't fully documented). */
export function domainsInPayload(payload: Record<string, unknown>): string[] {
  const found = new Set<string>();
  const visit = (value: unknown, depth: number) => {
    if (depth > 3 || !value || typeof value !== "object") return;
    for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
      if ((key === "domainName" || key === "domain") && typeof v === "string") found.add(v.toLowerCase());
      else if (key === "domains" && Array.isArray(v)) for (const d of v) if (typeof d === "string") found.add(d.toLowerCase());
      else visit(v, depth + 1);
    }
  };
  visit(payload, 0);
  return [...found].filter((d) => /^[a-z0-9.-]{3,253}$/.test(d)).slice(0, 50);
}

function numberIn(payload: Record<string, unknown>, key: string): number | null {
  const direct = payload[key];
  if (typeof direct === "number") return direct;
  const data = payload.data as Record<string, unknown> | undefined;
  const nested = data?.[key];
  return typeof nested === "number" ? nested : null;
}

export type WebhookOutcome = "handled" | "duplicate" | "ignored";

export async function handleNamecomEvent(payload: Record<string, unknown>): Promise<WebhookOutcome> {
  const eventId = typeof payload.eventId === "string" ? payload.eventId.slice(0, 200) : null;
  const eventName = typeof payload.eventName === "string" ? payload.eventName.slice(0, 100) : null;
  if (!eventId || !eventName) return "ignored";

  const [claimed] = await db
    .insert(namecomWebhookEvents)
    .values({ eventId, eventName })
    .onConflictDoNothing()
    .returning({ eventId: namecomWebhookEvents.eventId });
  if (!claimed) return "duplicate";

  const domains = domainsInPayload(payload);

  switch (eventName) {
    case "contact.verification.status_change": {
      const status = JSON.stringify(payload).toLowerCase();
      if (!domains.length) return "handled";
      if (/"(status|verificationstatus)":"(verified|approved|success)"/.test(status) || /"isverified":true/.test(status)) {
        await db
          .update(registeredDomains)
          .set({ contactVerifiedAt: new Date().toISOString() })
          .where(inArray(registeredDomains.domain, domains));
      } else {
        // Not verified yet: remind the owner once per domain.
        const owned = await db
          .select({ sellerId: registeredDomains.sellerId, storeId: registeredDomains.storeId, domain: registeredDomains.domain })
          .from(registeredDomains)
          .where(and(inArray(registeredDomains.domain, domains), eq(registeredDomains.status, "active")));
        for (const d of owned) {
          if (!d.sellerId) continue;
          await db
            .insert(sellerNotifications)
            .values({ sellerId: d.sellerId, storeId: d.storeId, type: "domain_verify_email", data: { domain: d.domain, storeId: d.storeId }, dedupeKey: `domain_verify_email:webhook:${d.domain}` })
            .onConflictDoNothing();
        }
      }
      return "handled";
    }
    case "domain.registry.rejection":
    case "domain.registry.compliance_notice":
    case "account.domain.removal":
    case "domain.transfer_out.status_change": {
      await db
        .insert(adminNotifications)
        .values({ type: "registrar_notice", data: { eventName, domain: domains[0] ?? null }, dedupeKey: `registrar_notice:${eventId}` })
        .onConflictDoNothing();
      return "handled";
    }
    case "account.credit.balance_change": {
      const balance = numberIn(payload, "balance") ?? numberIn(payload, "newBalance");
      if (balance !== null && balance < REGISTRAR_CREDIT_FLOOR_USD) {
        await db
          .insert(adminNotifications)
          .values({ type: "registrar_credit_low", data: { balanceCents: Math.round(balance * 100) }, dedupeKey: `registrar_credit_low:${new Date().toISOString().slice(0, 13)}` })
          .onConflictDoNothing();
      }
      return "handled";
    }
    default:
      // domain.expiration and the rest: the renewal job is the source of truth.
      return "handled";
  }
}
