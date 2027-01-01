/**
 * Partner accounts (ROADMAP.md F-202a, 0242): joining, the code a seller shares,
 * settings and closing. Server-only.
 *
 * Every function trusts its first argument: the caller passes the session's id.
 * Everything else is checked here with zod.
 */
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { and, db, desc, eq, gt, isNull, lt, ne, or, partnerCloseCodes, partners, sellers, sql } from "@workspace/db";
import { z } from "zod";
import { generateReferralCode } from "../referrals/referrals.lib";
import { isSwitchOn } from "../stores/platform-switches.server";
import { asciiDigits } from "../tallaby-pay/payouts.lib";
import { closingAmounts, getPartnerBalance, type ClosingAmounts } from "./money.server";
import { DEFAULT_PARTNER_TERMS, joinSchema, PARTNER_TERMS_VERSION, type PartnerStatus, type PartnerTerms } from "./partners.lib";
import { newestTerms } from "./terms.server";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

/** For signed-in partners only, so it stays out of the browser-safe `partners.lib`. */
export const PARTNERS_WHATSAPP_GROUP = "https://chat.whatsapp.com/LTAE7xfLLDWITsuts488ci";

const CODE_ATTEMPTS = 5;
export const PARTNER_CLOSE_CODE_MINUTES = 10;
const CLOSE_CODE_TRIES = 5;
const CLOSE_CODES_PER_HOUR = 3;

export function pgCode(error: unknown): string | undefined {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.cause?.code ?? e?.code;
}

export type Partner = {
  id: string;
  name: string;
  phone: string | null;
  locale: "ar" | "en";
  status: PartnerStatus;
  statusReason: string | null;
  code: string;
  /** Their percentage and months for a merchant who signs up now. An older merchant can have others. */
  terms: PartnerTerms;
  termsAccepted: boolean;
  /** Joining asks for the name and phone again: closing removed them, and an admin reopened the account. */
  needsDetails: boolean;
  emailMerchants: boolean;
  emailPayouts: boolean;
  whatsappPromptSeen: boolean;
};

/** A reopened partner who hasn't joined again. Any other partner accepts only the terms. */
const lostDetails = (row: { reopenedAt: string | null; termsAcceptedAt: string | null }) => row.reopenedAt !== null && row.termsAcceptedAt === null;

export async function getPartner(partnerId: string, q: Queryable = db): Promise<Partner | null> {
  // `getPartnerTerms` in the same query, since every page reads the partner.
  const own = newestTerms(partners.id, q).as("own");
  const [found] = await q
    .select({ row: partners, percent: own.percent, months: own.months })
    .from(partners)
    .leftJoinLateral(own, sql`true`)
    .where(eq(partners.id, partnerId));
  if (!found) return null;
  const { row, percent, months } = found;
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    locale: row.locale as Partner["locale"],
    status: row.status as PartnerStatus,
    statusReason: row.statusReason,
    code: row.referralCode,
    terms: percent === null || months === null ? DEFAULT_PARTNER_TERMS : { percent, months },
    termsAccepted: row.termsAcceptedAt !== null,
    needsDetails: lostDetails(row),
    emailMerchants: row.emailMerchants,
    emailPayouts: row.emailPayouts,
    whatsappPromptSeen: row.whatsappPromptSeenAt !== null,
  };
}

/**
 * Locks a partner for a money decision: `share` to post a commission, `update`
 * to withdraw or close. Nulls: no such row.
 *
 * Lock order, so that two of them can't deadlock:
 *   the merchant's `seller_wallet_top_ups` and `sellers` rows (a payment, the repair)
 *   → the partner's own `sellers` row → `partners` → `referral_payouts`, bells.
 * The seller row comes before the partner because deleting a login goes that way:
 * it deletes the seller, then closes the partner. An admin decision calls this
 * before it touches the payout, the ID or the commissions.
 *
 * One exception, older than partners: deleting a merchant's login locks their
 * `sellers` row and then, by cascade, their top-ups; a payment locks the top-up
 * first. The two can deadlock, and Postgres then cancels one of them.
 */
export async function lockPartner(
  tx: Tx,
  partnerId: string,
  mode: "share" | "update",
): Promise<{ status: PartnerStatus | null; sellerStatus: string | null }> {
  const [seller] = await tx.select({ status: sellers.status }).from(sellers).where(eq(sellers.id, partnerId)).for("key share");
  const [partner] = await tx.select({ status: partners.status }).from(partners).where(eq(partners.id, partnerId)).for(mode);
  return {
    status: (partner?.status as PartnerStatus | undefined) ?? null,
    sellerStatus: seller ? (seller.status ?? "pending") : null,
  };
}

// ---------------------------------------------------------------------------
// Joining
// ---------------------------------------------------------------------------

/** Whether somebody with no partner row may join now: everyone once `partners_open` is on, a seller at any time. */
export async function canJoinPartners(userId: string): Promise<boolean> {
  const [seller] = await db.select({ id: sellers.id }).from(sellers).where(eq(sellers.id, userId)).limit(1);
  return seller !== undefined || isSwitchOn("partners_open");
}

const termsSchema = joinSchema.pick({ acceptTerms: true });

/**
 * Accepts the terms, and makes the partner row of a person who has none. Someone
 * with a row or a store may always do it; a new person only while `partners_open`
 * is on. Never changes a status: only an admin reopens an account.
 */
export async function joinPartners(userId: string, input: unknown): Promise<JoinResult> {
  if (!termsSchema.safeParse(input).success) return { success: false, error: "invalid_input" };
  // One transaction: a row saved without the terms would ignore the name and phone of the next try.
  return db.transaction((tx) => join(tx, userId, input));
}

type JoinResult = { success: true; partner: Partner } | { success: false; error: "invalid_input" | "not_open" | "closed" };

async function join(tx: Tx, userId: string, input: unknown): Promise<JoinResult> {
  const [row] = await tx
    .select({ status: partners.status, termsAcceptedAt: partners.termsAcceptedAt, reopenedAt: partners.reopenedAt })
    .from(partners)
    .where(eq(partners.id, userId))
    .limit(1);
  if (row?.status === "closed") return { success: false, error: "closed" };

  const needsDetails = !row || lostDetails(row);
  let details: { name: string; phone: string } | null = null;
  if (needsDetails) {
    const parsed = joinSchema.safeParse(input);
    if (!parsed.success) return { success: false, error: "invalid_input" };
    details = { name: parsed.data.name, phone: parsed.data.phone };
    if (!row && !(await ensureSellerPartner(userId, tx))) {
      if (!(await isSwitchOn("partners_open", tx))) return { success: false, error: "not_open" };
      await insertPartner(tx, userId, details);
    }
  }

  // Accepted once per version of the terms: a repeated click keeps the first date.
  await tx
    .update(partners)
    .set({ ...details, termsVersion: PARTNER_TERMS_VERSION, termsAcceptedAt: sql`now()`, updatedAt: sql`now()` })
    .where(
      and(
        eq(partners.id, userId),
        ne(partners.status, "closed"),
        or(isNull(partners.termsAcceptedAt), sql`${partners.termsVersion} IS DISTINCT FROM ${PARTNER_TERMS_VERSION}`),
      ),
    );
  const partner = await getPartner(userId, tx);
  if (!partner || partner.status === "closed") return { success: false, error: "closed" };
  return { success: true, partner };
}

/** The row of a person with no store. Does nothing when a second click already made it. */
async function insertPartner(tx: Tx, id: string, details: { name: string; phone: string }): Promise<void> {
  for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt++) {
    // No target: either the row is there already, or another partner has this code.
    const inserted = await tx
      .insert(partners)
      .values({ id, ...details, referralCode: generateReferralCode() })
      .onConflictDoNothing()
      .returning({ id: partners.id });
    if (inserted.length || (await getPartner(id, tx))) return;
  }
  throw new Error("Could not create a partner code");
}

/**
 * The partner row and code of a seller, made on first use; null for a closed
 * partner and for a person with no store. The code is also written to
 * `sellers.referral_code`: during the deploy, apps still running the old code
 * read it there.
 */
export async function ensureSellerPartner(sellerId: string, q: Queryable = db): Promise<{ code: string } | null> {
  const [row] = await q
    .select({ sellerCode: sellers.referralCode, code: partners.referralCode, status: partners.status })
    .from(sellers)
    .leftJoin(partners, eq(partners.id, sellers.id))
    .where(eq(sellers.id, sellerId))
    .limit(1);
  if (!row || row.status === "closed") return null;
  if (row.code && row.code === row.sellerCode) return { code: row.code };

  for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt++) {
    try {
      return await q.transaction((tx) => writeSellerPartner(tx, sellerId, attempt === 0));
    } catch (error) {
      if (pgCode(error) !== "23505") throw error;
    }
  }
  throw new Error("Could not create a referral code");
}

/** `keepCode` is false once the seller's own code turned out to be another partner's. */
async function writeSellerPartner(tx: Tx, sellerId: string, keepCode: boolean): Promise<{ code: string } | null> {
  const [seller] = await tx.select({ code: sellers.referralCode }).from(sellers).where(eq(sellers.id, sellerId)).for("update");
  if (!seller) return null;
  const newCode = (keepCode ? seller.code : null) ?? generateReferralCode();
  // The name and phone 0242 gives a seller. The partner goes first: its trigger then finds the row.
  await tx.execute(sql`
    INSERT INTO partners (id, name, phone, referral_code)
    SELECT s.id,
      left(coalesce(nullif(btrim(s.display_name), ''), nullif(btrim(s.business_name), ''), 'Partner'), 100),
      left(s.support_phone, 32),
      ${newCode}
    FROM sellers s WHERE s.id = ${sellerId}
    ON CONFLICT (id) DO NOTHING
  `);
  const [partner] = await tx.select({ code: partners.referralCode, status: partners.status }).from(partners).where(eq(partners.id, sellerId));
  if (!partner || partner.status === "closed") return null;
  // A partner who opened a store later keeps the code they already share.
  if (partner.code !== seller.code) await tx.update(sellers).set({ referralCode: partner.code }).where(eq(sellers.id, sellerId));
  return { code: partner.code };
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

/** Fields left out keep their value. */
const settingsSchema = z
  .object({
    name: joinSchema.shape.name,
    phone: joinSchema.shape.phone,
    locale: z.enum(["ar", "en"]),
    emailMerchants: z.boolean(),
    emailPayouts: z.boolean(),
  })
  .partial();

export async function updatePartnerSettings(partnerId: string, input: unknown): Promise<{ success: boolean }> {
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return { success: false };
  const saved = await db
    .update(partners)
    .set({ ...parsed.data, updatedAt: sql`now()` })
    .where(and(eq(partners.id, partnerId), ne(partners.status, "closed")))
    .returning({ id: partners.id });
  return { success: saved.length > 0 };
}

export async function markWhatsappPromptSeen(partnerId: string): Promise<void> {
  await db
    .update(partners)
    .set({ whatsappPromptSeenAt: sql`now()` })
    .where(and(eq(partners.id, partnerId), isNull(partners.whatsappPromptSeenAt)));
}

// ---------------------------------------------------------------------------
// Closing
// ---------------------------------------------------------------------------

const hashCloseCode = (secret: string, id: string, code: string) =>
  createHmac("sha256", secret).update(`partner-close:${id}:${code}`).digest("hex");

function sameHash(a: string, b: string): boolean {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}

const closeCodeSchema = z
  .string()
  .max(40)
  .transform((code) => asciiDigits(code).trim())
  .pipe(z.string().regex(/^[0-9]{6}$/));

/** Locks the partner's row; false when there is no open account. */
async function lockOpenPartner(tx: Tx, partnerId: string): Promise<boolean> {
  const { status } = await lockPartner(tx, partnerId, "update");
  return status !== null && status !== "closed";
}

/** A code to email before closing. Null: no open partner account. Only its HMAC is stored. */
export async function createCloseCode(partnerId: string, secret: string): Promise<{ id: string; code: string } | "rate_limited" | null> {
  const id = crypto.randomUUID();
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  return db.transaction(async (tx) => {
    // The lock also makes the hourly count hold.
    if (!(await lockOpenPartner(tx, partnerId))) return null;
    // The clock, not the transaction's start: of two requests at once, the one that waited made the newer code.
    const [recent] = await tx
      .select({ n: sql<number>`count(*)::int`, now: sql<string>`clock_timestamp()::text` })
      .from(partnerCloseCodes)
      .where(and(eq(partnerCloseCodes.partnerId, partnerId), gt(partnerCloseCodes.createdAt, sql`now() - interval '1 hour'`)));
    const { n, now } = recent!;
    if (n >= CLOSE_CODES_PER_HOUR) return "rate_limited";
    // Old codes go as new ones come: no cron for a table this small.
    await tx.delete(partnerCloseCodes).where(and(eq(partnerCloseCodes.partnerId, partnerId), lt(partnerCloseCodes.createdAt, sql`now() - interval '1 day'`)));
    await tx.insert(partnerCloseCodes).values({
      id,
      partnerId,
      codeHash: hashCloseCode(secret, id, code),
      createdAt: now,
      expiresAt: sql`${now}::timestamptz + make_interval(mins => ${PARTNER_CLOSE_CODE_MINUTES})` as unknown as string,
    });
    return { id, code };
  });
}

/**
 * Closes the account with the newest code. The balance not withdrawn is given up; a store on the same login stays.
 * `shown` is what the partner agreed to: when the amounts are different by now, nothing closes, and the same code
 * works again with the new ones. It is only compared, never used as an amount.
 */
export async function closePartner(
  partnerId: string,
  code: string,
  secret: string,
  { lost, open }: ClosingAmounts,
): Promise<{ success: true } | { success: false; error: "wrong_code" | "no_code" } | ({ success: false; error: "amount_changed" } & ClosingAmounts)> {
  const typed = closeCodeSchema.safeParse(code);
  if (!typed.success) return { success: false, error: "wrong_code" };
  const [row] = await db
    .select({ id: partnerCloseCodes.id })
    .from(partnerCloseCodes)
    .where(eq(partnerCloseCodes.partnerId, partnerId))
    .orderBy(desc(partnerCloseCodes.createdAt))
    .limit(1);
  if (!row) return { success: false, error: "no_code" };
  // Each try is counted, and committed, before it is compared: tries sent together can't pass the limit.
  const [tried] = await db
    .update(partnerCloseCodes)
    .set({ attempts: sql`${partnerCloseCodes.attempts} + 1` })
    .where(
      and(
        eq(partnerCloseCodes.id, row.id),
        isNull(partnerCloseCodes.usedAt),
        gt(partnerCloseCodes.expiresAt, sql`now()`),
        lt(partnerCloseCodes.attempts, CLOSE_CODE_TRIES),
      ),
    )
    .returning({ codeHash: partnerCloseCodes.codeHash });
  if (!tried) return { success: false, error: "no_code" };
  if (!sameHash(tried.codeHash, hashCloseCode(secret, row.id, typed.data))) return { success: false, error: "wrong_code" };

  return db.transaction(async (tx) => {
    if (!(await lockOpenPartner(tx, partnerId))) return { success: false as const, error: "no_code" as const };
    const amounts = closingAmounts(await getPartnerBalance(tx, partnerId));
    if (amounts.lost !== lost || amounts.open !== open) {
      // The code was right, so this wasn't one of its tries.
      await tx.update(partnerCloseCodes).set({ attempts: sql`${partnerCloseCodes.attempts} - 1` }).where(eq(partnerCloseCodes.id, row.id));
      return { success: false as const, error: "amount_changed" as const, ...amounts };
    }
    // A code closes the account once, even when it is sent twice at once.
    const used = await tx
      .update(partnerCloseCodes)
      .set({ usedAt: sql`now()` })
      .where(and(eq(partnerCloseCodes.id, row.id), isNull(partnerCloseCodes.usedAt)))
      .returning({ id: partnerCloseCodes.id });
    if (!used.length) return { success: false as const, error: "no_code" as const };
    // Also deletes the account's codes.
    await tx.execute(sql`SELECT close_partner_account(${partnerId})`);
    return { success: true as const };
  });
}
