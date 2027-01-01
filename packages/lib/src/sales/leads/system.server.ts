/**
 * What the system does with leads (ROADMAP.md F-202d, 0258, 0260; spec, sections 8 and 10):
 * whose a new merchant is because of a lead, the statuses only it sets, what a lead forgets,
 * and the daily repair of all of it. Server-only.
 *
 * - `markLeadFor`, `leadsFollowInvites` and `forgetMerchantLeads` run inside a sign-up, a
 *   payment, an email or a deletion: in a savepoint of their own, and they never throw. They
 *   skip a lead somebody is saving instead of waiting for it, and `repairLeads` does it later.
 * - Locks: one lead, and nothing else after it; the repair locks a manager's row before the
 *   leads of their team, as ./reach.server does. So nobody here waits while holding a lead.
 * - It imports neither the leads' pages nor the invites' functions: both ask it.
 * - Another open lead with the same phone or email is looked for first: Postgres writes the
 *   contact of a unique violation into its own log. A contact is never in a log of ours.
 */
import { and, db, eq, inArray, ne, or, salesCaseDecisions, salesLeads, salesMembers, sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import type { SQL } from "drizzle-orm";
import { cairoDate } from "../../emails/seller-insights.lib";
import { withoutValues, type Queryable, type Tx } from "../access.server";
import { phoneKeySql } from "../cases.server";
import { employedOn } from "../employment.server";
import { signupEmailHash } from "../invites/claims.server";
import type { Claim, Merchant } from "../origin.server";
import { sourceOf } from "../origin.lib";
import { isOwnShop } from "../own-shop.server";
import { can, SALES_ROLES, type SalesRole } from "../roles.lib";
import { noteCleanup, REPAIR_LIMIT, REPAIR_PAGE, repairMissing, sideSave } from "../side-save.server";
import { hashOf } from "../token.server";
import { CLOSED_STATUSES, CONTACT_DAYS, HAND_STATUSES, type LeadStatus } from "./leads.lib";
import { giveIfOwnerLeft, giveLeads, isClosedStatus, isOpenLead, savedNow } from "./reach.server";

/** Ruling L-2: what a person did with the business itself, not a note or a status. */
const CONTACTS = sql`('call', 'whatsapp', 'email', 'meeting')`;
/** How long a lead nobody ever touched is kept. */
const UNTOUCHED_MONTHS = 12;
const BATCH = 500;

/** An address in lower case as `signup_origin` and the invites keep it. */
const hashed = (email: SQL) => sql`encode(sha256(convert_to(${email}, 'UTF8')), 'hex')`;
/** The status and the email's hash a lead `l` had at a moment: what the first change after it replaced, or today's. */
const statusAt = (at: SQL) => sql`coalesce((SELECT a.from_value FROM sales_lead_activities a WHERE a.lead_id = l.id AND a.kind IN ('status', 'system') AND a.created_at > ${at} ORDER BY a.id LIMIT 1), l.status)`;
const emailHashAt = (at: SQL) => sql`coalesce((SELECT a.email_hash_before FROM sales_lead_activities a WHERE a.lead_id = l.id AND a.email_hash_before IS NOT NULL AND a.created_at > ${at} ORDER BY a.id LIMIT 1), ${hashed(sql`l.email_key`)})`;
const uuids = (ids: string[]) => sql`${`{${ids.join(",")}}`}::uuid[]`;

/* ------------------------------------------------------ whose a merchant is */

/**
 * The employee whose lead the merchant was: the same confirmed email, and a lead that was
 * there before the sign-up, had an owner who worked here that day, and was called, written to
 * or met by them in the 60 days before. All as it was at the sign-up, also the lead's email,
 * so the daily repair answers the same. When a lead with this email was open then, only that
 * one can claim; else the newest closed one that meets the rest (ruling L-17).
 */
export async function leadClaim(q: Queryable, merchant: Merchant): Promise<Claim | null> {
  const { emailHash } = merchant;
  if (!emailHash) return null;
  // The address itself finds the lead at once. They changed it since: only its hash is left, and every lead is read.
  const email = merchant.emails.find((address) => hashOf(address) === emailHash);
  const rows = await q.execute<{ lead_id: string; member_id: string; user_id: string | null; email: string; phone: string | null }>(sql`
    WITH lead AS MATERIALIZED (
      SELECT l.id, l.created_at, signup.at AS signup_at,
             ${isClosedStatus(statusAt(sql`signup.at`))} AS closed,
             CASE WHEN EXISTS (SELECT 1 FROM sales_lead_activities a WHERE a.lead_id = l.id AND a.kind = 'assignment' AND a.created_at > signup.at)
                  THEN (SELECT a.from_value FROM sales_lead_activities a WHERE a.lead_id = l.id AND a.kind = 'assignment' AND a.created_at > signup.at ORDER BY a.id LIMIT 1)
                  ELSE 'member:' || l.owner_member_id END AS holder
        FROM (SELECT coalesce(created_at, now()) AS at FROM sellers WHERE id = ${merchant.id}) signup, sales_leads l
       WHERE l.id IN (SELECT id FROM sales_leads WHERE ${email ? sql`email_key = ${email}` : sql`${hashed(sql`email_key`)} = ${emailHash}`} UNION ALL SELECT lead_id FROM sales_lead_activities WHERE email_hash_before = ${emailHash})
         AND ${emailHashAt(sql`signup.at`)} = ${emailHash}
         AND l.created_at < signup.at AND (l.merchant_account_id IS NULL OR l.merchant_account_id = ${merchant.id}))
    SELECT lead.id AS lead_id, sales_members.id AS member_id, sales_members.user_id, sales_members.email, sales_members.phone
      FROM lead JOIN sales_members ON 'member:' || sales_members.id = lead.holder
     WHERE (NOT lead.closed OR NOT EXISTS (SELECT 1 FROM lead other WHERE NOT other.closed))
       AND ${employedOn(cairoDate(merchant.registeredAt))}
       AND EXISTS (
         SELECT 1 FROM sales_lead_activities a
          WHERE a.lead_id = lead.id AND a.kind IN ${CONTACTS} AND a.actor_kind = 'member' AND a.actor_id = sales_members.id
            AND a.created_at BETWEEN lead.signup_at - make_interval(days => ${CONTACT_DAYS}) AND lead.signup_at)
     ORDER BY lead.created_at DESC, lead.id`);
  for (const row of rows) {
    if (await isOwnShop(q, { userId: row.user_id, email: row.email, phone: row.phone }, merchant)) continue;
    return { kind: "employee", memberId: row.member_id, source: sourceOf(merchant.origin.src ?? null), method: "lead", leadId: row.lead_id };
  }
  return null;
}

/**
 * Whether this employee ever contacted a lead that has, or had before an edit, the address of
 * this hash: who `claimLostSignUps` asks `leadClaim` about, which reads the sign-up's moment.
 */
export const leadContactedBy = (memberId: string, emailHash: SQL): SQL<boolean> => {
  const contacted = sql`SELECT a.lead_id FROM sales_lead_activities a WHERE a.actor_kind = 'member' AND a.actor_id = ${memberId} AND a.kind IN ${CONTACTS}`;
  return sql<boolean>`${emailHash} IN (
    SELECT ${hashed(sql`l.email_key`)} FROM sales_leads l WHERE l.email_key IS NOT NULL AND l.id IN (${contacted})
    UNION ALL
    SELECT was.email_hash_before FROM sales_lead_activities was WHERE was.email_hash_before IS NOT NULL AND was.lead_id IN (${contacted}))`;
};

/* ------------------------------------------------------------ the statuses */

const LEAD = {
  id: salesLeads.id,
  status: sql<LeadStatus>`${salesLeads.status}`,
  phoneKey: salesLeads.phoneKey,
  emailKey: salesLeads.emailKey,
  ownerMemberId: salesLeads.ownerMemberId,
  teamManagerId: salesLeads.teamManagerId,
};
type Lead = { id: string; status: LeadStatus; phoneKey: string | null; emailKey: string | null; ownerMemberId: string | null; teamManagerId: string | null };
const isClosed = (status: LeadStatus) => CLOSED_STATUSES.includes(status);

/**
 * Takes a locked lead through these statuses, with a row of history for each. False: it is
 * closed, would be open again, and another open lead has its phone or email. `merchantId` is saved when given.
 */
async function moveLead(tx: Tx, lead: Lead, steps: LeadStatus[], merchantId: string | null = null): Promise<boolean> {
  const status = steps.at(-1)!;
  const reopens = isClosed(lead.status) && !isClosed(status);
  const same = or(lead.phoneKey ? eq(salesLeads.phoneKey, lead.phoneKey) : undefined, lead.emailKey ? eq(salesLeads.emailKey, lead.emailKey) : undefined);
  if (reopens && same) {
    const [taken] = await tx.select({ id: salesLeads.id }).from(salesLeads).where(and(same, isOpenLead, ne(salesLeads.id, lead.id))).limit(1);
    if (taken) return false;
  }
  // One statement: this runs inside a sign-up.
  const history = sql.join(steps.map((to, at) => sql`(${at}::int, ${steps[at - 1] ?? lead.status}::text, ${to}::text)`), sql`, `);
  await tx.execute(sql`
    WITH moved AS (
      UPDATE ${salesLeads} SET status = ${status}, status_at = clock_timestamp(), updated_at = ${savedNow}, merchant_account_id = coalesce(${merchantId}::uuid, merchant_account_id)
       WHERE ${eq(salesLeads.id, lead.id)} RETURNING id)
    INSERT INTO sales_lead_activities (lead_id, kind, from_value, to_value, created_at)
    SELECT moved.id, 'system', step.was, step.becomes, clock_timestamp() FROM moved, (VALUES ${history}) AS step (at, was, becomes) ORDER BY step.at`);
  if (reopens) await giveIfOwnerLeft(tx, null, lead);
  return true;
}

/**
 * The lead of a merchant: the one marked before; else the one that won them; else one that had
 * the email they signed up with, at that moment; else one whose invite they used. One that was
 * open then comes first, then the newest. A lead has one merchant.
 *
 * When they changed their address since, only its hash is left, and finding it reads every lead.
 * Only the daily repair does that (`readAll`). It can't just be a branch that a sign-up never
 * reaches: Postgres starts parallel workers for it all the same, 40 ms and more with 100,000 leads.
 */
export const leadOf = (merchantId: string, readAll = false) => sql`(
  WITH merchant AS MATERIALIZED (
         SELECT s.id, coalesce(s.created_at, now()) AS at, ${signupEmailHash({ id: sql`s.id`, origin: sql`s.signup_origin` })} AS hash, (SELECT lower(au.email) FROM auth.users au WHERE au.id = s.id) AS email
           FROM sellers s WHERE s.id = ${merchantId}),
       found AS (
         SELECT l.id, 1 AS how FROM sales_leads l WHERE l.merchant_account_id = ${merchantId}
         UNION ALL
         SELECT a.lead_id, 2 FROM merchant_acquisitions a WHERE a.merchant_account_id = ${merchantId} AND a.lead_id IS NOT NULL
         UNION ALL
         SELECT l.id, 3 FROM merchant m JOIN sales_leads l ON l.email_key = m.email WHERE ${hashed(sql`m.email`)} = m.hash AND ${emailHashAt(sql`m.at`)} = m.hash
         UNION ALL
         SELECT l.id, 3 FROM merchant m JOIN sales_lead_activities was ON was.email_hash_before = m.hash JOIN sales_leads l ON l.id = was.lead_id WHERE ${emailHashAt(sql`m.at`)} = m.hash
         ${readAll ? sql`UNION ALL SELECT l.id, 3 FROM merchant m JOIN sales_leads l ON ${hashed(sql`l.email_key`)} = m.hash WHERE ${emailHashAt(sql`m.at`)} = m.hash` : sql``}
         UNION ALL
         SELECT l.id, 4 FROM merchant m JOIN merchant_invites i ON i.email_hash = m.hash AND i.merchant_account_id = m.id JOIN sales_leads l ON l.invite_id = i.id)
  SELECT l.id FROM merchant m, found JOIN sales_leads l ON l.id = found.id
   WHERE l.merchant_account_id IS NULL OR l.merchant_account_id = ${merchantId}
   ORDER BY found.how, ${isClosedStatus(statusAt(sql`m.at`))}, l.created_at DESC, l.id
   LIMIT 1)`;

/** Whether a lead has this address, or had the one of this hash before an edit: two index lookups, in the query a sign-up makes anyway. Only without one is there nothing to ask. */
export const hasLead = (email: SQL, emailHash: SQL) =>
  sql<boolean>`(EXISTS (SELECT 1 FROM sales_leads l WHERE l.email_key = ${email}) OR EXISTS (SELECT 1 FROM sales_lead_activities a WHERE a.email_hash_before = ${emailHash}))`;

/**
 * Marks the merchant's lead (`which` is its id) as registered, and as paid when `upTo` says
 * so and their first payment is saved. False: there is nothing to mark now.
 */
async function markLead(tx: Tx, merchantId: string, upTo: "registered" | "paid", which: SQL): Promise<boolean> {
  const [lead] = await tx
    .select({ ...LEAD, hasPaid: sql<boolean>`EXISTS (SELECT 1 FROM merchant_first_payments f WHERE f.merchant_account_id = ${merchantId})` })
    .from(salesLeads)
    .where(sql`${salesLeads.id} = ${which} AND (${salesLeads.merchantAccountId} IS NULL OR ${salesLeads.merchantAccountId} = ${merchantId})`)
    .for("update", { skipLocked: true });
  if (!lead) return false;
  const steps: LeadStatus[] = [];
  if (lead.status !== "registered" && lead.status !== "paid") steps.push("registered");
  if (upTo === "paid" && lead.hasPaid && lead.status !== "paid") steps.push("paid");
  return steps.length > 0 && moveLead(tx, lead, steps, merchantId);
}

/**
 * The merchant signed up, or paid for the first time: their lead says so, whoever they count
 * for. Call it in the same transaction, after that is saved. It never throws and waits for
 * nobody: what fails is logged, and the daily repair does it. Give the id of the lead that won them.
 */
export async function markLeadFor(tx: Tx, merchantId: string, status: "registered" | "paid", leadId?: string | null): Promise<void> {
  try {
    await sideSave(tx, (sp) => markLead(sp, merchantId, status, leadId ? sql`${leadId}::uuid` : leadOf(merchantId)));
  } catch (error) {
    logServerError("sales", "lead not marked, the daily repair will", { merchantId, status }, withoutValues(error));
  }
}

/** The email of an invite `i` went out, and its link works. */
const isOut = (i: SQL) => sql`(${i}.state IN ('sent', 'opened') AND ${i}.expires_at > now())`;
/** What became of a lead's invite. A lead whose invite is gone is like one that ended. */
const INVITE_IS = sql<"out" | "waits" | "used" | "ended">`CASE WHEN ${isOut(sql`i`)} THEN 'out' WHEN i.state = 'queued' AND i.expires_at > now() THEN 'waits' WHEN i.state = 'registered' THEN 'used' ELSE 'ended' END`;

/** Takes the leads `which` to where their invites are: invited, or back to contacted. Returns how many it moved. */
async function followInvites(tx: Tx, which: SQL): Promise<number> {
  const leads = await tx
    .select({
      ...LEAD,
      inviteIs: INVITE_IS,
      another: sql<string | null>`(SELECT o.id FROM merchant_invites o WHERE o.email_hash = ${hashed(sql`${salesLeads.emailKey}`)} AND o.sender_kind = 'employee' AND o.id <> ${salesLeads.inviteId} AND ${isOut(sql`o`)} ORDER BY o.sent_at DESC LIMIT 1)`,
    })
    .from(salesLeads)
    .leftJoin(sql`merchant_invites i`, sql`i.id = ${salesLeads.inviteId}`)
    .where(which)
    .orderBy(salesLeads.id)
    .for("update", { of: salesLeads, skipLocked: true });
  let moved = 0;
  for (const { inviteIs, another, ...lead } of leads) {
    if (inviteIs === "out" && HAND_STATUSES.includes(lead.status)) moved += Number(await moveLead(tx, lead, ["invited"]));
    if (inviteIs !== "ended" || lead.status !== "invited") continue;
    // An older or a newer one still works: from now on the lead follows that one.
    if (another) await tx.update(salesLeads).set({ inviteId: another }).where(eq(salesLeads.id, lead.id));
    else await moveLead(tx, lead, ["contacted"]);
    moved++;
  }
  return moved;
}

/** These invites of employees went out or ended: the leads they were sent from follow. Never throws, and waits for nobody. */
export async function leadsFollowInvites(q: Queryable, invites: { id: string }[]): Promise<void> {
  if (!invites.length) return;
  const ids = invites.map(({ id }) => id);
  try {
    await sideSave(q, (sp) => followInvites(sp, inArray(salesLeads.inviteId, ids)));
  } catch (error) {
    logServerError("sales", "lead doesn't follow its invite yet, the daily repair will", { inviteId: ids[0] }, withoutValues(error));
  }
}

/* -------------------------------------------------------------- forgetting */

/**
 * Empties the leads of the merchants `s`: every lead with an address of theirs, the one they
 * registered from, one an admin confirmed by its phone, and one with a phone only their store
 * has. By its phone alone no lead of another merchant. What stays is that it happened: statuses,
 * dates, who had it, its invite and the merchant's id. Of its history only the texts and the
 * hashes of emails go. Returns how many it emptied.
 *
 * A lead that had an address of theirs and has another one now stays, with `none` in place of
 * that hash: empty, the address after it would be read as the one of that time (`emailHashAt`).
 */
async function forgetLeads(tx: Tx, which: SQL, limit: number): Promise<number> {
  const gone = sql`
    gone AS MATERIALIZED (
      SELECT s.id, ${signupEmailHash({ id: sql`s.id`, origin: sql`s.signup_origin` })} AS hash, (SELECT ${hashed(sql`lower(au.email)`)} FROM auth.users au WHERE au.id = s.id) AS hash_now, ${phoneKeySql(sql`s.support_phone`)} AS phone
        FROM sellers s WHERE ${which}),
    hashes AS MATERIALIZED (SELECT hash FROM gone WHERE hash IS NOT NULL UNION SELECT hash_now FROM gone WHERE hash_now IS NOT NULL)`;
  await tx.execute(sql`WITH ${gone} UPDATE sales_lead_activities a SET email_hash_before = 'none' FROM hashes WHERE a.email_hash_before = hashes.hash`);
  const confirmed = (merchant: SQL) => sql`EXISTS (SELECT 1 FROM sales_case_decisions d WHERE d.kind = 'phone_match' AND d.subject_id = l.id AND d.given_to IS NOT NULL AND d.merchant_account_id ${merchant})`;
  const found = await tx.execute<{ id: string }>(sql`
    WITH ${gone}
    SELECT l.id FROM sales_leads l
     WHERE l.forgotten_at IS NULL
       AND (l.merchant_account_id IN (SELECT id FROM gone)
            -- One tied to somebody else is theirs, also when they use an old address of the deleted merchant.
            OR l.merchant_account_id IS NULL AND ${hashed(sql`l.email_key`)} IN (SELECT hash FROM hashes)
            OR l.merchant_account_id IS NULL AND NOT ${confirmed(sql`NOT IN (SELECT id FROM gone)`)}
               AND (${confirmed(sql`IN (SELECT id FROM gone)`)}
                    OR l.phone_key IN (SELECT phone FROM gone)
                       AND NOT EXISTS (SELECT 1 FROM sellers other WHERE ${phoneKeySql(sql`other.support_phone`)} = l.phone_key AND other.id NOT IN (SELECT id FROM gone))))
     ORDER BY l.id LIMIT ${limit} FOR UPDATE OF l SKIP LOCKED`);
  const ids = found.map(({ id }) => id);
  if (!ids.length) return 0;
  await tx
    .update(salesLeads)
    .set({
      businessName: null, contactName: null, email: null, emailKey: null, phone: null, phoneKey: null, industry: null, city: null, website: null, socialLinks: null,
      source: null, score: null, note: null, searchWords: "", nextFollowUp: null, forgottenAt: sql`now()`, updatedAt: savedNow,
    })
    .where(inArray(salesLeads.id, ids));
  await tx.execute(sql`UPDATE sales_lead_activities SET text = NULL, email_hash_before = NULL WHERE lead_id = ANY(${uuids(ids)}) AND (text IS NOT NULL OR email_hash_before IS NOT NULL)`);
  return ids.length;
}

/** A merchant deleted their account: their leads forget them. Never throws, and waits for nobody; `repairLeads` repeats it. */
export async function forgetMerchantLeads(tx: Tx, merchantId: string): Promise<void> {
  try {
    await sideSave(tx, (sp) => forgetLeads(sp, sql`s.id = ${merchantId}`, REPAIR_LIMIT));
  } catch (error) {
    logServerError("sales", "a deleted merchant is still named in leads", { merchantId }, withoutValues(error));
  }
}

/* --------------------------------------------------------------- every day */

const not = (id: SQL, skip: string[]) => sql`${id} <> ALL(${uuids(skip)})`;

/** Merchants whose lead doesn't say yet that they registered or paid. */
const missedMarks = (skip: string[], count: number) => {
  const at = sql`coalesce(s.created_at, now())`;
  const hash = signupEmailHash({ id: sql`s.id`, origin: sql`s.signup_origin` });
  const unmarked = (merchantId: SQL) => sql`l.merchant_account_id IS NULL AND NOT EXISTS (SELECT 1 FROM sales_leads other WHERE other.merchant_account_id = ${merchantId})`;
  return db.execute<{ id: string }>(sql`
    SELECT id FROM (
      SELECT l.merchant_account_id AS id FROM sales_leads l JOIN merchant_first_payments f ON f.merchant_account_id = l.merchant_account_id WHERE l.status <> 'paid'
      UNION
      SELECT s.id FROM sellers s JOIN sales_leads l ON ${hashed(sql`l.email_key`)} = ${hash} WHERE ${unmarked(sql`s.id`)} AND ${emailHashAt(at)} = ${hash}
      UNION
      SELECT s.id FROM sellers s JOIN sales_lead_activities was ON was.email_hash_before = ${hash} JOIN sales_leads l ON l.id = was.lead_id WHERE ${unmarked(sql`s.id`)} AND ${emailHashAt(at)} = ${hash}
      UNION
      SELECT i.merchant_account_id FROM sales_leads l JOIN merchant_invites i ON i.id = l.invite_id WHERE i.merchant_account_id IS NOT NULL AND ${unmarked(sql`i.merchant_account_id`)}) missed
     WHERE ${not(sql`id`, skip)} ORDER BY id LIMIT ${count}`);
};

/** Cases in which an admin confirmed a lead by its phone, and the lead isn't tied to that merchant. The earliest wins. */
const missedConfirmed = (skip: string[], count: number) =>
  db.execute<{ id: string }>(sql`
    SELECT d.id FROM sales_case_decisions d JOIN sales_leads l ON l.id = d.subject_id
     WHERE d.kind = 'phone_match' AND d.given_to IS NOT NULL AND l.merchant_account_id IS NULL AND l.forgotten_at IS NULL AND l.status NOT IN ('registered', 'paid') AND ${not(sql`d.id`, skip)}
     ORDER BY d.decided_at, d.id LIMIT ${count}`);

const markConfirmed = (decisionId: string) =>
  sideSave(db, async (tx) => {
    const [decision] = await tx.select({ merchantId: salesCaseDecisions.merchantAccountId, leadId: salesCaseDecisions.subjectId }).from(salesCaseDecisions).where(eq(salesCaseDecisions.id, decisionId));
    return decision ? markLead(tx, decision.merchantId, "paid", sql`${decision.leadId}::uuid`) : false;
  });

/** Leads that aren't where their invite is. Only the daily run sees one expire. */
const astray = (skip: string[], count: number) =>
  db.execute<{ id: string }>(sql`
    SELECT l.id FROM sales_leads l LEFT JOIN merchant_invites i ON i.id = l.invite_id
     WHERE l.invite_id IS NOT NULL AND (l.status = 'invited' AND ${INVITE_IS} = 'ended' OR ${INVITE_IS} = 'out' AND l.status NOT IN ('invited', 'registered', 'paid')) AND ${not(sql`l.id`, skip)}
     ORDER BY l.id LIMIT ${count}`);

const TEAM_ROLES = (Object.keys(SALES_ROLES) as SalesRole[]).filter((role) => can(role, "leads.team"));
const isManager = and(ne(salesMembers.status, "ended"), inArray(salesMembers.role, TEAM_ROLES));

/** Rulings L-10 and L-13: a team whose manager ended, or isn't a manager any more, holds nothing. Its leads wait for an admin. A paused manager keeps the team and its leads. */
async function freeLostTeams(limit: number): Promise<number> {
  const teams = await db.execute<{ id: string }>(sql`
    SELECT DISTINCT ${salesLeads.teamManagerId} AS id FROM ${salesLeads}
     WHERE ${salesLeads.teamManagerId} IS NOT NULL AND NOT EXISTS (SELECT 1 FROM ${salesMembers} WHERE ${salesMembers.id} = ${salesLeads.teamManagerId} AND ${isManager})`);
  let freed = 0;
  for (const { id } of teams) {
    if (freed >= limit) break;
    freed += await sideSave(db, async (tx) => {
      // Their row first, as everywhere: they can't become a manager again meanwhile.
      const [member] = await tx.select({ manages: sql<boolean>`${isManager}` }).from(salesMembers).where(eq(salesMembers.id, id)).for("share");
      if (member?.manages) return 0;
      const held = await tx.select(LEAD).from(salesLeads).where(eq(salesLeads.teamManagerId, id)).orderBy(salesLeads.id).limit(limit - freed).for("update", { skipLocked: true });
      await giveLeads(tx, null, held, { ownerMemberId: null, teamManagerId: null });
      return held.length;
    }).catch((error) => {
      logServerError("sales", "leads of a lost team not freed", { managerId: id }, withoutValues(error));
      return 0;
    });
  }
  return freed;
}

/**
 * Nobody ever touched it: no contact, note, status or edit by a person, no follow-up, no
 * invite, no merchant. Who has it doesn't matter. The note of an import is no person's work
 * here, unless somebody edited it, which its history says.
 */
const isUntouched = sql`l.status = 'new' AND l.created_at < now() - make_interval(months => ${UNTOUCHED_MONTHS}) AND l.last_contacted_at IS NULL AND l.next_follow_up IS NULL
  AND l.invite_id IS NULL AND l.merchant_account_id IS NULL AND (l.note IS NULL OR l.import_id IS NOT NULL)
  AND NOT EXISTS (SELECT 1 FROM sales_lead_activities a WHERE a.lead_id = l.id AND a.kind NOT IN ('assignment', 'system'))`;

async function deleteUntouched(limit: number): Promise<number> {
  let deleted = 0;
  while (deleted < limit) {
    const count = Math.min(BATCH, limit - deleted);
    const done = await db.transaction(async (tx) => {
      const found = await tx.execute<{ id: string }>(sql`SELECT l.id FROM sales_leads l WHERE ${isUntouched} ORDER BY l.created_at LIMIT ${count} FOR UPDATE SKIP LOCKED`);
      if (!found.length) return 0;
      // Asked again now that they are locked: a contact saved at this moment wasn't seen before.
      return (await tx.execute(sql`DELETE FROM sales_leads l WHERE l.id = ANY(${uuids(found.map(({ id }) => id))}) AND ${isUntouched} RETURNING l.id`)).length;
    });
    deleted += done;
    if (done < count) break;
  }
  return deleted;
}

/**
 * Every day, each part at most `limit`: registered and paid that were missed, leads confirmed by
 * phone, invites that went out or ended, teams whose manager left, what a deleted merchant's
 * leads still say, and leads nobody touched for 12 months. One part that fails stops no other,
 * and when it is the forgetting, Admin › To do says so. It can stop at any point: the next run
 * goes on. Run it after `repairAcquisitions` and `repairFirstPayments`. Returns how many leads
 * it changed or deleted.
 */
export async function repairLeads(limit: number = REPAIR_LIMIT): Promise<number> {
  const failed = (what: string, ids: Record<string, string>, error: unknown) => logServerError("sales", `lead repair failed: ${what}`, ids, withoutValues(error));
  const page = REPAIR_PAGE;
  const parts: [string, () => Promise<number>][] = [
    ["statuses", () => repairMissing({ limit, page }, missedMarks, (id) => sideSave(db, (tx) => markLead(tx, id, "paid", leadOf(id, true))), (id, error) => failed("status", { merchantId: id }, error))],
    ["confirmed", () => repairMissing({ limit, page }, missedConfirmed, markConfirmed, (id, error) => failed("confirmed by phone", { decisionId: id }, error))],
    ["invites", () => repairMissing({ limit, page }, astray, async (id) => (await sideSave(db, (tx) => followInvites(tx, sql`${salesLeads.id} = ${id}`))) > 0, (id, error) => failed("invite", { leadId: id }, error))],
    ["teams", () => freeLostTeams(limit)],
    ["forgetting", () => db.transaction((tx) => forgetLeads(tx, sql`s.id IN (SELECT d.seller_id FROM seller_account_deletions d WHERE d.status = 'pending')`, limit))],
    ["untouched", () => deleteUntouched(limit)],
  ];
  let changed = 0;
  const broken = new Set<string>();
  for (const [what, run] of parts) changed += await run().catch((error) => (failed(what, {}, error), broken.add(what), 0));
  await noteCleanup("leads", !broken.has("forgetting"));
  return changed;
}
