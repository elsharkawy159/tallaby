"use server";

import { headers } from "next/headers";
import { contacts, db } from "@workspace/db";
import { createSharedRateLimiter } from "@workspace/redis";
import { contactSchema, type ContactInput, type ContactResult } from "./contact.dto";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { STORE_ROOT_DOMAIN } from "@/lib/marketing/site.lib";

const limiter = createSharedRateLimiter({ name: "contact", limit: 5, windowMs: 10 * 60_000 });

/**
 * Stores a contact-page message in `contacts`, the same table the
 * marketplace contact form and the admin inbox use.
 */
export async function submitContactMessage(input: ContactInput): Promise<ContactResult> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const h = await headers();
  const ip = getClientIp(h) ?? "unknown";
  if (!(await limiter.consume(ip)).ok) return { ok: false, error: "rateLimited" };

  const { role, topic, fullName, email, storeLink, message } = parsed.data;
  const store = role === "seller" && storeLink ? `\n\nStore: ${storeLink}.${STORE_ROOT_DOMAIN}` : "";

  try {
    await db.insert(contacts).values({
      fullName,
      email,
      subject: `[tallaby.com · ${role}] ${topic}`,
      message: `${message}${store}`,
    });
    return { ok: true };
  } catch (error) {
    console.error("[marketing] contact insert failed", error);
    return { ok: false, error: "generic" };
  }
}
