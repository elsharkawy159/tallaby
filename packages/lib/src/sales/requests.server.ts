/**
 * An employee asks for a merchant, and an admin decides whose a merchant is (ROADMAP.md
 * F-202d, 0261; spec, sections 8 and 10). Server-only.
 *
 * - Asking looks at nothing but the employee and their own requests, so its answer and its
 *   time can't tell whether a merchant exists, who has them or whether a partner is involved.
 *   Nor can the list of their requests: it has no more than a date, a state and the answer, and a
 *   request leaves it by its age alone, whatever became of the merchant.
 * - Only `moveMerchant` writes an owner or a credit. A case is given, or refused, and closed in
 *   one transaction.
 * - Locks, always in this order: the team, the employee of the case, the case (its request, its
 *   lead, or its merchant's row), then those of `moveMerchant`. Every decision starts with the
 *   team, so two never meet at a case. The employee comes before the lead as in `assignLeads`.
 */
import { and, count, db, desc, eq, merchantAcquisitions, salesCaseDecisions, salesLeads, salesMembers, salesMerchantRequests, sql } from "@workspace/db";
import { z } from "zod";
import { isUuid } from "../admin/saas.lib";
import { writeAdminAudit } from "../admin/guard.server";
import { merchantNameSql } from "../referrals/referrals.server";
import { must, parseInput, salesChange, SalesError, salesRead, type Queryable, type Result, type Tx } from "./access.server";
import { openCases, phoneKeySql } from "./cases.server";
import { reasonText } from "./input.lib";
import type { LeadResult } from "./leads/leads.lib";
import { leadChange, LeadError } from "./leads/leads.server";
import { leadReach } from "./leads/reach.server";
import { markLeadFor } from "./leads/system.server";
import type { SalesMemberStatus } from "./members.server";
import { earningFrom, moveMerchant, previewMove, type MovePreview } from "./origin.server";
import { ownPeople } from "./plans.server";
import { CASE_KINDS, CASES_PAGE_SIZE, merchantKey, REQUEST_DETAILS_DAYS, REQUESTS_A_DAY, REQUESTS_PAGE_SIZE, requestSchema, type CaseKind, type MyRequest, type RequestInput } from "./requests.lib";
import { revisionOf } from "./revision.server";

/* ------------------------------------------------------- the employee's side */

const isToday = sql`${salesMerchantRequests.createdAt} >= date_trunc('day', now() AT TIME ZONE 'Africa/Cairo') AT TIME ZONE 'Africa/Cairo'`;

/** Asks an admin for a merchant. `ok` says that the request was saved, and nothing else. */
export async function askForMerchant(userId: string, input: RequestInput, q: Queryable = db): Promise<LeadResult> {
  return leadChange(q, async (tx) => {
    // One at a time for each employee, or two at once would both be the day's last.
    const reach = await leadReach(tx, { kind: "member", userId }, "no key update");
    if (reach?.kind !== "member") throw new LeadError("not_allowed");
    const { merchant, reason } = parseInput(requestSchema, input);
    const [today] = await tx.select({ made: count() }).from(salesMerchantRequests).where(and(eq(salesMerchantRequests.memberId, reach.id), isToday));
    if (today!.made >= REQUESTS_A_DAY) throw new LeadError("daily_limit");
    await tx.insert(salesMerchantRequests).values({ memberId: reach.id, merchant, reason, merchantKey: merchantKey(merchant) });
    return {};
  });
}

const STATES: Record<string, MyRequest["state"]> = { open: "asked", given: "given", refused: "refused", expired: "closed" };

/** This employee's requests, the newest first, until 90 days after the answer. Null: they can't ask now. */
export async function listMyRequests(userId: string, { page = 1 }: { page?: number }, q: Queryable = db): Promise<{ rows: MyRequest[]; total: number; page: number; pages: number } | null> {
  const reach = await leadReach(q, { kind: "member", userId });
  if (reach?.kind !== "member") return null;
  const mine = and(eq(salesMerchantRequests.memberId, reach.id), sql`(${salesMerchantRequests.decidedAt} IS NULL OR ${salesMerchantRequests.decidedAt} >= now() - make_interval(days => ${REQUEST_DETAILS_DAYS}))`);
  const total = await q.$count(salesMerchantRequests, mine);
  const pages = Math.max(1, Math.ceil(total / REQUESTS_PAGE_SIZE));
  const current = Math.min(Math.max(1, Math.trunc(page) || 1), pages);
  const rows = await q
    .select({
      id: salesMerchantRequests.id,
      askedAt: salesMerchantRequests.createdAt,
      state: salesMerchantRequests.state,
      // Of one that was given the admin may have named others in it.
      answer: sql<string | null>`CASE WHEN ${salesMerchantRequests.state} = 'refused' THEN ${salesMerchantRequests.answer} END`,
    })
    .from(salesMerchantRequests)
    .where(mine)
    .orderBy(desc(salesMerchantRequests.createdAt), desc(salesMerchantRequests.id))
    .limit(REQUESTS_PAGE_SIZE)
    .offset((current - 1) * REQUESTS_PAGE_SIZE);
  return {
    rows: rows.map((row) => ({ ...row, state: STATES[row.state]! })),
    total,
    page: current,
    pages,
  };
}

/* ---------------------------------------------------------- the admin's side */

type CasePerson = { id: string; name: string; status: SalesMemberStatus; joinedOn: string; endedOn: string | null };
export type CaseMerchant = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  registeredAt: string;
  /** Their first payment that counts. */
  paidAt: string | null;
  /** Who the merchant counts for now. */
  owner: { kind: "partner" | "employee" | "none"; name: string | null };
};
export type CaseRow = {
  /** What `previewCase` and `decideCase` take. */
  caseId: string;
  /** What this admin saw; sent back with the decision, which is refused when it is no longer true. */
  revision: string;
  kind: CaseKind;
  since: string;
  /** This admin can't decide it: they, or somebody in a team they manage, have an interest in the merchant (rulings L-30 and L-32). */
  isOwn: boolean;
  /** Who would get the merchant is in a team this admin manages: they can only refuse. */
  isOwnTeam: boolean;
  /** Who would get the merchant; of `left`, who has them and left. Null: their record is gone. */
  employee: CasePerson | null;
  /** Null: what was typed leads to nobody. */
  merchant: CaseMerchant | null;
  /** Of a `conflict`: what the employee's claim was. */
  claim: string | null;
  lead: { businessName: string | null; contactName: string | null; phone: string | null; email: string | null; createdAt: string; lastContactedAt: string | null } | null;
  request: { merchant: string; reason: string } | null;
};

/** What the case is about: `<kind>:<subject>`, with the merchant's id where the subject can have several. */
type CaseKey = { kind: CaseKind; subjectId: string; merchantId: string | null };
const HAS_MERCHANT: Record<CaseKind, boolean> = { conflict: false, phone_match: true, request: false, left: true };

function readKey(caseId: string): CaseKey {
  const [kind, subjectId, merchantId, ...rest] = caseId.split(":");
  const known = CASE_KINDS.find((item) => item === kind);
  const isWhole = known && isUuid(subjectId ?? "") && (HAS_MERCHANT[known] ? isUuid(merchantId ?? "") : merchantId === undefined) && !rest.length;
  if (!isWhole) throw new SalesError("not_found");
  return { kind: known, subjectId: subjectId!, merchantId: merchantId ?? null };
}

/**
 * The merchant an email, a store's address or a phone (`r.merchant_key`) names: the login's
 * email, then a store, its own domain, and last a contact email or phone only one merchant has.
 */
const namedMerchant = sql`coalesce(
  (SELECT s.id FROM auth.users au JOIN sellers s ON s.id = au.id WHERE au.email = r.merchant_key AND au.is_sso_user = false),
  (SELECT st.seller_id FROM stores st WHERE st.subdomain = r.merchant_key AND st.deleted_at IS NULL LIMIT 1),
  (SELECT own.seller_id FROM seller_custom_domains own WHERE own.domain = r.merchant_key),
  (SELECT min(s.id::text)::uuid FROM sellers s WHERE r.merchant_key LIKE '%@%' AND lower(s.support_email) = r.merchant_key HAVING count(*) = 1),
  (SELECT min(s.id::text)::uuid FROM sellers s WHERE r.merchant_key ~ '^[0-9]+$' AND ${phoneKeySql(sql`s.support_phone`)} = r.merchant_key HAVING count(*) = 1))`;

type Identity = { userId: string | null; email: string; managerId: string | null };
type Found = {
  kind: CaseKind;
  subject_id: string;
  merchant_id: string | null;
  since: string;
  merchant_name: string | null;
  merchant_email: string | null;
  merchant_phone: string | null;
  registered_at: string | null;
  paid_at: string | null;
  owner_kind: "partner" | "employee" | "none";
  owner_partner_id: string | null;
  partner_name: string | null;
  claim: string | null;
  member: (CasePerson & Identity) | null;
  owner: ({ id: string; name: string } & Identity) | null;
  lead: NonNullable<CaseRow["lead"]> | null;
  request: CaseRow["request"];
};

/** The open cases, oldest first, with both sides; `only`: that one. */
async function readCases(q: Queryable, { kinds, only, limit = 1, offset = 0 }: { kinds?: readonly CaseKind[]; only?: CaseKey; limit?: number; offset?: number }): Promise<Found[]> {
  const which = only ? sql`c.subject_id = ${only.subjectId} AND ${only.merchantId ? sql`c.merchant_id = ${only.merchantId}` : sql`true`}` : sql`true`;
  const rows = await q.execute<Found>(sql`
    WITH page AS MATERIALIZED (
      SELECT * FROM (${openCases(only ? [only.kind] : kinds)}) c WHERE ${which} ORDER BY c.since, c.kind, c.subject_id, c.merchant_id LIMIT ${limit} OFFSET ${offset})
    SELECT c.kind, c.subject_id, found.id AS merchant_id, to_json(c.since) #>> '{}' AS since,
           coalesce(CASE WHEN s.id IS NOT NULL THEN ${merchantNameSql("s")} END, a.merchant_name) AS merchant_name, u.email AS merchant_email, s.support_phone AS merchant_phone,
           to_json(coalesce(a.registered_at, s.created_at)) #>> '{}' AS registered_at, to_json(paid.credited_at) #>> '{}' AS paid_at,
           -- Without a row of their own (from before 0248) a partner can still have them.
           coalesce(a.owner_kind, CASE WHEN s.referred_by_seller_id IS NOT NULL THEN 'partner' ELSE 'none' END) AS owner_kind, partner.id AS owner_partner_id, partner.name AS partner_name,
           CASE WHEN c.kind = 'conflict' THEN a.conflict_source END AS claim,
           CASE WHEN m.id IS NOT NULL THEN json_build_object('id', m.id, 'name', m.name, 'status', m.status, 'joinedOn', m.joined_on, 'endedOn', m.ended_on, 'userId', m.user_id, 'email', m.email, 'managerId', m.manager_id) END AS member,
           CASE WHEN o.id IS NOT NULL THEN json_build_object('id', o.id, 'name', o.name, 'userId', o.user_id, 'email', o.email, 'managerId', o.manager_id) END AS owner,
           CASE WHEN l.id IS NOT NULL THEN json_build_object('businessName', l.business_name, 'contactName', l.contact_name, 'phone', l.phone, 'email', l.email, 'createdAt', l.created_at, 'lastContactedAt', l.last_contacted_at) END AS lead,
           CASE WHEN r.id IS NOT NULL THEN json_build_object('merchant', r.merchant, 'reason', r.reason) END AS request
      FROM page c
      LEFT JOIN sales_merchant_requests r ON c.kind = 'request' AND r.id = c.subject_id
      LEFT JOIN LATERAL (SELECT CASE WHEN c.kind = 'request' THEN ${namedMerchant} ELSE c.merchant_id END AS id) found ON true
      LEFT JOIN merchant_acquisitions a ON a.merchant_account_id = found.id
      LEFT JOIN sellers s ON s.id = found.id
      LEFT JOIN users u ON u.id = found.id
      LEFT JOIN merchant_first_payments paid ON paid.merchant_account_id = found.id
      LEFT JOIN partners partner ON partner.id = CASE WHEN a.merchant_account_id IS NULL THEN s.referred_by_seller_id ELSE a.owner_partner_id END
      LEFT JOIN sales_members m ON m.id = c.member_id
      LEFT JOIN sales_members o ON o.id = a.owner_member_id
      LEFT JOIN sales_leads l ON l.forgotten_at IS NULL AND l.id = CASE c.kind WHEN 'phone_match' THEN c.subject_id WHEN 'conflict' THEN a.lead_id END
     ORDER BY c.since, c.kind, c.subject_id, c.merchant_id`);
  return [...rows];
}

type Refusal = "own_account" | "own_team";
/** Why an admin can't decide a case at all, or can't give its merchant. */
type Interest = { decide: Refusal | null; give: Refusal | null };

/**
 * Who decides nothing (rulings L-30 and L-32): an admin who asks for the merchant or has them,
 * has a claim to them nobody decided yet, has a lead of them (by its phone, its email or their
 * sign-up, contacted or not), or is the partner who won them or still earns from them; and the
 * manager of who has them now. The manager of who would get them can refuse, and not give.
 */
async function ownCaseTest(q: Queryable, actorId: string, cases: Found[]): Promise<(found: Found) => Interest> {
  const { ids, isOwn, isOwnTeam } = await ownPeople(q, actorId);
  const merchantIds = [...new Set(cases.flatMap(({ merchant_id }) => merchant_id ?? []))];
  const mine = new Set(await earningFrom(q, merchantIds, actorId));
  if (ids.length && merchantIds.length) {
    const anyOf = (list: readonly string[]) => sql`ANY(${`{${list.join(",")}}`}::uuid[])`;
    const own = anyOf(ids);
    const claims = await q.execute<{ id: string | null }>(sql`
      SELECT a.merchant_account_id AS id FROM merchant_acquisitions a WHERE a.conflict_member_id = ${own} AND a.conflict_decided_at IS NULL
      UNION SELECT s.id FROM sellers s
               LEFT JOIN users u ON u.id = s.id
               LEFT JOIN auth.users au ON au.id = s.id
               JOIN sales_leads l ON l.merchant_account_id = s.id OR l.phone_key = ${phoneKeySql(sql`s.support_phone`)} OR l.email_key IN (lower(au.email), lower(u.email), lower(s.support_email))
              WHERE s.id = ${anyOf(merchantIds)} AND l.owner_member_id = ${own} AND l.forgotten_at IS NULL
      UNION SELECT ${namedMerchant} FROM sales_merchant_requests r WHERE r.member_id = ${own} AND r.state = 'open' AND r.forgotten_at IS NULL`);
    for (const { id } of claims) if (id) mine.add(id);
  }
  return ({ merchant_id, member, owner, owner_partner_id }) => {
    const isMine = [member, owner].some((one) => one && isOwn(one)) || owner_partner_id === actorId || (merchant_id !== null && mine.has(merchant_id));
    return { decide: isMine ? "own_account" : owner && isOwnTeam(owner) ? "own_team" : null, give: member && isOwnTeam(member) ? "own_team" : null };
  };
}

/** Why this admin can't give the merchant of this case to this person, or null. */
async function refusalFor(q: Queryable, actorId: string, found: Found, memberId: string): Promise<Refusal | null> {
  const interest = (await ownCaseTest(q, actorId, [found]))(found);
  if (interest.decide) return interest.decide;
  const [member] = await q.select({ userId: salesMembers.userId, email: salesMembers.email, managerId: salesMembers.managerId }).from(salesMembers).where(eq(salesMembers.id, memberId));
  const { isOwn, isOwnTeam } = await ownPeople(q, actorId);
  return member && isOwn(member) ? "own_account" : member && isOwnTeam(member) ? "own_team" : null;
}

const revision = (found: Found) => revisionOf([found.merchant_id, found.member?.id, found.owner_kind, found.owner?.id, found.owner_partner_id, found.paid_at].map((id) => id ?? ""));

function toRow(found: Found, interest: Interest): CaseRow {
  const { kind, subject_id, merchant_id, member, lead } = found;
  return {
    caseId: [kind, subject_id, ...(HAS_MERCHANT[kind] ? [merchant_id] : [])].join(":"),
    revision: revision(found),
    kind,
    since: found.since,
    isOwn: interest.decide !== null,
    isOwnTeam: interest.give !== null,
    employee: member && { id: member.id, name: member.name, status: member.status, joinedOn: member.joinedOn, endedOn: member.endedOn },
    merchant: merchant_id === null ? null : {
      id: merchant_id,
      name: found.merchant_name ?? "",
      email: found.merchant_email,
      phone: found.merchant_phone,
      registeredAt: found.registered_at!,
      paidAt: found.paid_at,
      owner: { kind: found.owner_kind, name: found.owner?.name ?? found.partner_name },
    },
    claim: found.claim,
    lead,
    request: found.request,
  };
}

/** The open cases, those that wait longest first. `counts`: of every kind, whatever is shown. */
export async function listCases(
  actorId: string,
  { kind, page = 1 }: { kind?: CaseKind; page?: number },
  q: Queryable = db,
): Promise<Result<{ rows: CaseRow[]; total: number; counts: Record<CaseKind, number>; page: number; pages: number }>> {
  return salesRead(q, actorId, "sales.manage", async () => {
    const counted = await q.execute<{ kind: CaseKind; n: number }>(sql`SELECT kind, count(*)::int AS n FROM (${openCases()}) c GROUP BY kind`);
    const counts = Object.fromEntries(CASE_KINDS.map((item) => [item, counted.find((row) => row.kind === item)?.n ?? 0])) as Record<CaseKind, number>;
    const total = kind ? counts[kind] : CASE_KINDS.reduce((sum, item) => sum + counts[item], 0);
    const pages = Math.max(1, Math.ceil(total / CASES_PAGE_SIZE));
    const current = Math.min(Math.max(1, Math.trunc(page) || 1), pages);
    const found = total ? await readCases(q, { kinds: kind && [kind], limit: CASES_PAGE_SIZE, offset: (current - 1) * CASES_PAGE_SIZE }) : [];
    const interestIn = await ownCaseTest(q, actorId, found);
    return { rows: found.map((row) => toRow(row, interestIn(row))), total, counts, page: current, pages };
  });
}

/** What giving the merchant would credit, and what it can't. Of `left`, to `memberId`. Null: nobody to give, or nobody chosen yet. */
export async function previewCase(actorId: string, { caseId, memberId }: { caseId: string; memberId?: string }, q: Queryable = db): Promise<Result<{ move: MovePreview | null }>> {
  return salesRead(q, actorId, "sales.manage", async () => {
    const key = readKey(String(caseId));
    const [found] = await readCases(q, { only: key });
    if (!found) throw new SalesError(await whyClosed(q, key));
    const receiver = key.kind === "left" ? memberId : found.member?.id;
    if (!found.merchant_id || !receiver) return { move: null };
    if (!isUuid(receiver)) throw new SalesError("not_found");
    const move = await previewMove(q, { merchantAccountId: found.merchant_id, memberId: receiver });
    return { move: { ...move, refused: (await refusalFor(q, actorId, found, receiver)) ?? move.refused } };
  });
}

/** Why a case isn't open: decided, no longer a case, or never one. */
async function whyClosed(q: Queryable, { kind, subjectId, merchantId }: CaseKey): Promise<"case_decided" | "changed" | "not_found"> {
  const [row] = await q.execute<{ decided: boolean; exists: boolean }>(
    kind === "request"
      ? sql`SELECT state IN ('given', 'refused') AS decided, true AS exists FROM sales_merchant_requests WHERE id = ${subjectId}`
      : kind === "conflict"
        ? sql`SELECT conflict_decided_at IS NOT NULL AS decided, conflict_member_id IS NOT NULL AS exists FROM merchant_acquisitions WHERE merchant_account_id = ${subjectId}`
        : sql`SELECT EXISTS (SELECT 1 FROM sales_case_decisions WHERE merchant_account_id = ${merchantId} AND kind = ${kind} AND subject_id = ${subjectId}) AS decided,
                     EXISTS (SELECT 1 FROM ${kind === "left" ? sql`sales_members` : sql`sales_leads`} WHERE id = ${subjectId}) AS exists`,
  );
  if (!row?.exists) return "not_found";
  return row.decided ? "case_decided" : "changed";
}

const decideSchema = z
  .strictObject({
    caseId: z.string().max(200),
    revision: z.string().max(64),
    give: z.boolean(),
    /** Who gets the merchant of somebody who left. Every other case says itself who. */
    memberId: z.uuid().optional(),
    credit: z.strictObject({ registered: z.boolean(), paying: z.boolean() }).optional(),
    doubleReward: z.strictObject({ reason: reasonText }).optional(),
    /** Of a refused `request`, the employee reads it. */
    reason: reasonText,
  })
  .superRefine(({ caseId, give, memberId, credit, doubleReward }, context) => {
    const wrong = (path: string) => context.addIssue({ code: "custom", path: [path] });
    if (give && caseId.startsWith("left:") ? !memberId : memberId) wrong("memberId");
    if (!give && credit) wrong("credit");
    if (!give && doubleReward) wrong("doubleReward");
  });
export type DecideCaseInput = z.input<typeof decideSchema>;

/** Locks what the case is read from, after its employee. */
async function lockCase(tx: Tx, { kind, subjectId, merchantId }: CaseKey): Promise<void> {
  if (kind === "request") await tx.select({ id: salesMerchantRequests.id }).from(salesMerchantRequests).where(eq(salesMerchantRequests.id, subjectId)).for("update");
  else if (kind === "phone_match") await tx.select({ id: salesLeads.id }).from(salesLeads).where(eq(salesLeads.id, subjectId)).for("update");
  else await tx.select({ id: merchantAcquisitions.merchantAccountId }).from(merchantAcquisitions).where(eq(merchantAcquisitions.merchantAccountId, merchantId ?? subjectId)).for("update");
}

/** Gives the merchant of a case to its employee, or refuses, once. */
export async function decideCase(actorId: string, input: DecideCaseInput, q: Queryable = db): Promise<Result> {
  return salesChange(q, actorId, "sales.manage", async (tx) => {
    const { caseId, revision: seen, give, memberId, credit, doubleReward, reason } = parseInput(decideSchema, input);
    const key = readKey(caseId);
    const [before] = await readCases(tx, { only: key });
    if (!before) throw new SalesError(await whyClosed(tx, key));
    if (before.member) await tx.select({ id: salesMembers.id }).from(salesMembers).where(eq(salesMembers.id, before.member.id)).for("update");
    await lockCase(tx, key);
    // Again: somebody may have given the lead away, or emptied the request, until the lock.
    const [found] = await readCases(tx, { only: key });
    if (!found) throw new SalesError(await whyClosed(tx, key));
    const interest = (await ownCaseTest(tx, actorId, [found]))(found);
    const refusal = interest.decide ?? (give ? interest.give : null);
    if (refusal) throw new SalesError(refusal);
    if (revision(found) !== seen) throw new SalesError("changed");

    const receiver = key.kind === "left" ? memberId : found.member?.id;
    if (give) {
      if (!found.merchant_id) throw new SalesError("no_merchant");
      if (!receiver) throw new SalesError("not_found");
      must(await moveMerchant(actorId, { merchantAccountId: found.merchant_id, memberId: receiver, credit: credit ?? { registered: false, paying: false }, doubleReward, reason }, tx));
    }
    await closeCase(tx, { key, found, actorId, givenTo: give ? receiver! : null, reason });
    // From now on the lead is this merchant's, as one their email led to. The daily repair does what fails here.
    if (give && key.kind === "phone_match") await markLeadFor(tx, found.merchant_id!, "paid", key.subjectId);
    // A move has its own audit row.
    if (!give) {
      await writeAdminAudit(tx, {
        actorId,
        sellerId: null,
        targetType: found.merchant_id ? "merchant_account" : "sales_merchant_request",
        targetId: found.merchant_id ?? key.subjectId,
        action: "sales_case_refused",
        before: {},
        after: { kind: key.kind, memberId: found.member?.id ?? null },
        reason,
      });
    }
    return {};
  });
}

/** Saves that the case was decided, so it never comes back. */
async function closeCase(tx: Tx, { key, found, actorId, givenTo, reason }: { key: CaseKey; found: Found; actorId: string; givenTo: string | null; reason: string }): Promise<void> {
  const now = sql`now()`;
  if (key.kind === "request") {
    await tx
      .update(salesMerchantRequests)
      .set({ state: givenTo ? "given" : "refused", merchantAccountId: found.merchant_id, decidedBy: actorId, decidedAt: now, answer: reason })
      .where(eq(salesMerchantRequests.id, key.subjectId));
  } else if (key.kind === "conflict") {
    // `moveMerchant` closes it when it gives the merchant.
    if (!givenTo) {
      await tx
        .update(merchantAcquisitions)
        .set({ conflictDecidedAt: now, conflictDecidedBy: actorId, conflictDecisionReason: reason, updatedAt: now })
        .where(eq(merchantAcquisitions.merchantAccountId, key.subjectId));
    }
  } else {
    await tx.insert(salesCaseDecisions).values({ kind: key.kind, merchantAccountId: key.merchantId!, subjectId: key.subjectId, givenTo, reason, decidedBy: actorId });
  }
}
