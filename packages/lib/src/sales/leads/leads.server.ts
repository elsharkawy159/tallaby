/**
 * Leads of the sales team (ROADMAP.md F-202d, 0258). Every function takes who asks and works
 * out by itself what they reach (./reach.server); a lead out of reach is not found. Nothing
 * here writes a contact into a log, an error or the audit. Server-only.
 */
import { and, asc, count, db, desc, eq, inArray, isNull, lt, lte, merchantAcquisitions, merchantInvites, or, salesLeadActivities, salesLeads, salesMembers, sellers, sql, users } from "@workspace/db";
import type { SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { isUuid } from "../../admin/saas.lib";
import { pgCode } from "../../partners/partners.server";
import { cairoToday } from "../../products/preorder.lib";
import { escapeLikePattern } from "../../souq/souq-search.lib";
import { parseInput, SalesError, withoutValues, type Queryable, type Tx } from "../access.server";
import { hasOrHadStore, shownTo } from "../invites/invites.server";
import type { InviteIndustry } from "../invites/invites.lib";
import { longText } from "../input.lib";
import { ownRecordTest } from "../plans.server";
import { can, type SalesRole } from "../roles.lib";
import { hashOf } from "../token.server";
import {
  ASSIGN_MAX, BOARD_PAGE_SIZE, CHANGE_MAX, leadColumnsFilter, SHARE_MAX, shareEvenly, CLOSED_STATUSES, CONTACT_KINDS, HAND_STATUSES, isDue, LEAD_HISTORY_MAX, LEAD_STATUSES, leadFields, leadFilter, LEADS_A_DAY, leadSearch, searchWords, storePhoneForms,
  type LeadActivity, type LeadColumn, type LeadColumnsFilter, type LeadDetail, type LeadErrorCode, type LeadFields, type LeadFilter, type LeadHolder, type LeadInput, type LeadReceiverRow, type LeadRefusal, type LeadResult, type LeadRow, type LeadsChanged, type LeadSort, type LeadStatus, type LeadViewer,
} from "./leads.lib";
import { giveIfOwnerLeft, giveLeads, inReach, isOpenLead, leadReach, peopleOf, savedNow, type Holder, type LeadReach } from "./reach.server";

type Lead = typeof salesLeads.$inferSelect;
type Activity = Omit<typeof salesLeadActivities.$inferInsert, "leadId" | "actorKind" | "actorId">;

/** A refusal: thrown, so it undoes what the same call wrote. */
export class LeadError extends Error {
  constructor(readonly code: LeadErrorCode, readonly more: Pick<LeadRefusal, "fields" | "whose" | "leadId" | "assigneeIds"> = {}) {
    super(code);
  }
}

/** Two transactions that wait for each other, or a wait longer than the caller allows. */
const BUSY = ["40P01", "55P03"];

/** One write in a transaction (a savepoint inside the caller's): saved whole, or refused with nothing saved. A blocked one is tried once more. */
export async function leadChange<T extends object>(q: Queryable, run: (tx: Tx) => Promise<T>, again = true): Promise<LeadResult<T>> {
  try {
    return { ok: true, ...(await q.transaction(run)) };
  } catch (error) {
    if (error instanceof LeadError) return { ok: false, error: error.code, ...error.more };
    if (error instanceof SalesError && error.code === "invalid") return { ok: false, error: "invalid", fields: error.fields };
    if (BUSY.includes(pgCode(error) ?? "")) return again ? leadChange(q, run, false) : { ok: false, error: "busy" };
    // A failed query's message has its values, so also a phone: only the code goes on.
    throw withoutValues(error);
  }
}

const isClosed = (status: string) => CLOSED_STATUSES.includes(status as LeadStatus);
export const invalid = (...fields: string[]) => new LeadError("invalid", { fields });

/** The viewer's reach and the lead, both locked, or `not_found`: also one that was forgotten, so nobody writes about its merchant again. */
async function lockLead(tx: Tx, viewer: LeadViewer, leadId: string): Promise<{ reach: LeadReach; lead: Lead }> {
  const reach = await leadReach(tx, viewer, "share");
  if (!reach) throw new LeadError("not_found");
  const [lead] = await tx.select().from(salesLeads).where(and(eq(salesLeads.id, leadId), isNull(salesLeads.forgottenAt), inReach(reach))).for("update");
  if (!lead) throw new LeadError("not_found");
  return { reach, lead };
}

type Keys = Pick<Lead, "phoneKey" | "emailKey">;
const isTaken = (yours?: { id: string }) => new LeadError("is_lead", yours ? { whose: "yours", leadId: yours.id } : { whose: "another" });

/** Another open lead with this phone or email, as a refusal: whether the viewer reaches it, and nothing more. */
async function takenBy(tx: Tx, reach: LeadReach, keys: Keys, exceptId?: string): Promise<LeadError | null> {
  const same = or(keys.phoneKey ? eq(salesLeads.phoneKey, keys.phoneKey) : undefined, keys.emailKey ? eq(salesLeads.emailKey, keys.emailKey) : undefined);
  const yours = sql<boolean>`coalesce(${inReach(reach)}, false)`;
  const [found] = await tx
    .select({ id: salesLeads.id, yours })
    .from(salesLeads)
    .where(and(same, isOpenLead, exceptId ? sql`${salesLeads.id} <> ${exceptId}` : undefined))
    .orderBy(desc(yours))
    .limit(1);
  return found ? isTaken(found.yours ? found : undefined) : null;
}

/**
 * Saves a locked lead with its history, at the real time, because a sign-up is judged by what
 * the lead was at its moment. Answers the time for the next `updateLead`. Looks for another
 * lead with its phone or email first: Postgres writes the contact of a unique violation into
 * its own log, so that is only for two saves at the same moment.
 */
async function save(tx: Tx, reach: LeadReach, lead: Lead, changes: Partial<Record<keyof Lead, unknown>>, activities: Activity[] = []): Promise<string> {
  const next = { ...lead, ...changes } as Lead;
  const claims = !isClosed(next.status) && (isClosed(lead.status) || next.phoneKey !== lead.phoneKey || next.emailKey !== lead.emailKey);
  const taken = claims && (await takenBy(tx, reach, next, lead.id));
  if (taken) throw taken;
  const write = (inner: Tx) => inner.update(salesLeads).set({ ...(changes as Partial<Lead>), updatedAt: savedNow }).where(eq(salesLeads.id, lead.id)).returning({ updatedAt: salesLeads.updatedAt });
  const [saved] = await (claims
    ? tx.transaction(write).catch(async (error) => {
        throw pgCode(error) === "23505" ? ((await takenBy(tx, reach, next, lead.id)) ?? isTaken()) : error;
      })
    : write(tx));
  if (activities.length) await tx.insert(salesLeadActivities).values(activities.map((activity) => ({ ...activity, leadId: lead.id, actorKind: reach.kind, actorId: reach.id, createdAt: sql`clock_timestamp()` })));
  return saved!.updatedAt;
}

/** The columns of some typed fields. */
export function columnsOf(fields: Partial<LeadFields>) {
  const { phone, email, socialLinks, ...same } = fields;
  return {
    ...same,
    ...(phone !== undefined && { phone: phone?.text ?? null, phoneKey: phone?.key ?? null }),
    ...(email !== undefined && { email: email?.text ?? null, emailKey: email?.key ?? null }),
    ...(socialLinks !== undefined && { socialLinks: socialLinks.join("\n") || null }),
  };
}

function assertLead(lead: Pick<Lead, "businessName" | "contactName" | "phoneKey" | "emailKey">): void {
  if (!lead.businessName && !lead.contactName) throw invalid("businessName", "contactName");
  if (!lead.phoneKey && !lead.emailKey) throw invalid("phone", "email");
}

async function assertNoMerchant(tx: Tx, emailKey: string | null): Promise<void> {
  if (!emailKey) return;
  const [found] = await tx.execute<{ store: boolean }>(sql`SELECT ${hasOrHadStore(emailKey)} AS store`);
  if (found!.store) throw new LeadError("is_merchant");
}

/** Whether a merchant's store has this phone. */
async function isPhoneOfMerchant(q: Queryable, phoneKey: string | null): Promise<boolean> {
  if (!phoneKey) return false;
  const [row] = await q.select({ id: sellers.id }).from(sellers).where(inArray(sellers.supportPhone, storePhoneForms(phoneKey))).limit(1);
  return row !== undefined;
}

const isToday = sql`${salesLeads.createdAt} >= date_trunc('day', now() AT TIME ZONE 'Africa/Cairo') AT TIME ZONE 'Africa/Cairo'`;

/** Adds a lead by hand. An employee's is their own; an admin's waits to be assigned. */
export async function createLead(viewer: LeadViewer, input: LeadInput, q: Queryable = db): Promise<LeadResult<{ leadId: string; updatedAt: string; phoneOfMerchant: boolean }>> {
  return leadChange(q, async (tx) => {
    // One at a time for each employee, or two at once would both be the day's last.
    const reach = await leadReach(tx, viewer, "no key update");
    if (!reach) throw new LeadError("not_allowed");
    const lead = columnsOf(parseInput(leadFields, input)) as Required<ReturnType<typeof columnsOf>> & Lead;
    assertLead(lead);
    if (lead.nextFollowUp && lead.nextFollowUp < cairoToday()) throw invalid("nextFollowUp");
    if (reach.kind === "member") {
      const [today] = await tx.select({ made: count() }).from(salesLeads).where(and(eq(salesLeads.createdBy, reach.id), isNull(salesLeads.importId), isToday));
      if (today!.made >= LEADS_A_DAY) throw new LeadError("daily_limit");
    }
    await assertNoMerchant(tx, lead.emailKey);
    // A refused one is no error, which Postgres would log with the phone or email. It also waits for somebody at the same moment.
    const [saved] = await tx
      .insert(salesLeads)
      .values({ ...lead, searchWords: searchWords(lead.businessName, lead.contactName), ownerMemberId: reach.kind === "member" ? reach.id : null, createdBy: reach.id })
      .onConflictDoNothing()
      .returning({ leadId: salesLeads.id, updatedAt: salesLeads.updatedAt });
    if (!saved) throw (await takenBy(tx, reach, lead)) ?? isTaken();
    return { ...saved, phoneOfMerchant: await isPhoneOfMerchant(tx, lead.phoneKey) };
  });
}

const idSchema = z.uuid();
const updateSchema = z.strictObject({ leadId: idSchema, seenAt: z.string().max(40), ...leadFields.shape });
export type UpdateLeadInput = z.input<typeof updateSchema>;

/**
 * The row of history of an edit by a person: the names of the fields that changed, never a
 * value. When the email did, also the hash of the one before: ./system.server reads the address
 * the lead had at a sign-up from it. Null: nothing changed.
 */
function editOf(lead: Lead, given: Partial<LeadFields>): Activity | null {
  const isOther = (field: string) => Object.entries(columnsOf({ [field]: given[field as keyof LeadFields] })).some(([column, value]) => lead[column as keyof Lead] !== value);
  const changedFields = Object.keys(given).filter(isOther);
  if (!changedFields.length) return null;
  const isMoved = given.email !== undefined && (given.email?.key ?? null) !== lead.emailKey;
  return { kind: "edit", changedFields, ...(isMoved && { emailHashBefore: lead.emailKey ? hashOf(lead.emailKey) : "none" }) };
}

/** A day that has passed is no follow-up, but one the lead has already may stay. */
function assertDay(lead: Lead, day: string | null): void {
  if (day && day !== lead.nextFollowUp && day < cairoToday()) throw invalid("nextFollowUp");
}

/** Changes the fields given and leaves the rest. `seenAt` is the `updatedAt` the page was opened with, exactly as it was answered. */
export async function updateLead(viewer: LeadViewer, input: UpdateLeadInput, q: Queryable = db): Promise<LeadResult<{ updatedAt: string }>> {
  return leadChange(q, async (tx) => {
    const { leadId, seenAt, ...typed } = parseInput(updateSchema, input);
    const { reach, lead } = await lockLead(tx, viewer, leadId);
    if (lead.updatedAt !== seenAt) throw new LeadError("changed");
    const given = Object.fromEntries(Object.entries(typed).filter(([field]) => input[field as keyof UpdateLeadInput] !== undefined)) as Partial<LeadFields>;
    const changes = columnsOf(given);
    const next = { ...lead, ...changes };
    assertLead(next);
    assertDay(lead, next.nextFollowUp);
    // One that registered has its merchant's own address.
    if (next.emailKey !== lead.emailKey && !lead.merchantAccountId) await assertNoMerchant(tx, next.emailKey);
    const edit = editOf(lead, given);
    return { updatedAt: await save(tx, reach, lead, { ...changes, searchWords: searchWords(next.businessName, next.contactName) }, edit ? [edit] : []) };
  });
}

/** What another status chosen by a person changes, or null for the same one. */
function statusChange(lead: Lead, status: LeadStatus): { changes: Partial<Record<keyof Lead, unknown>>; activities: Activity[] } | null {
  if (!HAND_STATUSES.includes(status) || !HAND_STATUSES.includes(lead.status as LeadStatus)) throw new LeadError("system_status");
  if (status === lead.status) return null;
  return { changes: { status, statusAt: sql`now()` }, activities: [{ kind: "status", fromValue: lead.status, toValue: status }] };
}

const statusSchema = z.strictObject({
  leadId: idSchema,
  status: z.enum(LEAD_STATUSES),
  /** The status the person saw, as on a board: `changed` when the lead has another by now, unless it is the one they chose. */
  from: z.enum(LEAD_STATUSES).optional(),
});

export async function setLeadStatus(viewer: LeadViewer, input: z.input<typeof statusSchema>, q: Queryable = db): Promise<LeadResult<{ updatedAt: string }>> {
  return leadChange(q, async (tx) => {
    const { leadId, status, from } = parseInput(statusSchema, input);
    const { reach, lead } = await lockLead(tx, viewer, leadId);
    if (from && lead.status !== from && lead.status !== status) throw new LeadError("changed");
    return saveStep(tx, reach, lead, status, {}, []);
  });
}

/** Saves what one step changes, its status included. */
async function saveStep(tx: Tx, reach: LeadReach, lead: Lead, status: LeadStatus | undefined, changes: Partial<Record<keyof Lead, unknown>>, activities: Activity[]): Promise<{ status: LeadStatus; updatedAt: string }> {
  const moved = status && statusChange(lead, status);
  const now = (moved ? status : lead.status) as LeadStatus;
  if (!moved && activities.length === 0) return { status: now, updatedAt: lead.updatedAt };
  const updatedAt = await save(tx, reach, lead, { ...changes, ...(moved && moved.changes) }, [...activities, ...(moved ? moved.activities : [])]);
  const reopened = isClosed(lead.status) && !isClosed(now);
  if (!reopened || !(await giveIfOwnerLeft(tx, reach, lead))) return { status: now, updatedAt };
  const [given] = await tx.select({ updatedAt: salesLeads.updatedAt }).from(salesLeads).where(eq(salesLeads.id, lead.id));
  return { status: now, updatedAt: given!.updatedAt };
}

const changesSchema = z
  .strictObject({
    leadIds: z.array(idSchema).min(1).max(ASSIGN_MAX),
    status: z.enum(LEAD_STATUSES).optional(),
    /** Left out: the days stay as they are; null: none. */
    nextFollowUp: z.iso.date().nullable().optional(),
  })
  .refine(({ status, nextFollowUp }) => status !== undefined || nextFollowUp !== undefined);
export type ChangeLeadsInput = z.input<typeof changesSchema>;

/**
 * The status and the follow-up day of many leads (ruling L-5): each as `setLeadStatus` and
 * `updateLead` would, all of it or nothing, and one that is refused doesn't stop the others.
 */
export async function changeLeads(viewer: LeadViewer, input: ChangeLeadsInput, q: Queryable = db): Promise<LeadResult<LeadsChanged>> {
  return leadChange(q, async (tx) => {
    const { leadIds, status, nextFollowUp } = parseInput(changesSchema, input);
    const ids = [...new Set(leadIds.map((id) => id.toLowerCase()))].sort();
    if (ids.length > CHANGE_MAX) throw new LeadError("too_many");
    const reach = await leadReach(tx, viewer, "share");
    // In the order every other writer locks them.
    const leads = reach ? await tx.select().from(salesLeads).where(and(inArray(salesLeads.id, ids), isNull(salesLeads.forgottenAt), inReach(reach))).orderBy(salesLeads.id).for("update") : [];
    const found = new Map(leads.map((lead) => [lead.id, lead]));
    const answer: LeadsChanged = { changed: 0, refused: [] };
    for (const leadId of ids) {
      const lead = found.get(leadId);
      const saved = lead
        ? await leadChange(tx, async (inner) => {
            if (nextFollowUp !== undefined) assertDay(lead, nextFollowUp);
            const edit = nextFollowUp !== undefined && editOf(lead, { nextFollowUp });
            return saveStep(inner, reach!, lead, status, edit ? { nextFollowUp } : {}, edit ? [edit] : []);
          })
        : ({ ok: false, error: "not_found" } as const);
      if (!saved.ok) answer.refused.push({ leadId, code: saved.error });
      else if (saved.updatedAt !== lead!.updatedAt) answer.changed++;
    }
    return answer;
  });
}

const contactSchema = z
  .strictObject({
    leadId: idSchema,
    kind: z.enum(CONTACT_KINDS),
    text: longText(2000),
    /** Left out: the day stays as it is; null: none. */
    nextFollowUp: z.iso.date().nullable().optional(),
    status: z.enum(LEAD_STATUSES).optional(),
    /** Made by the page, once for each contact: sent again, it saves nothing new. */
    entryKey: idSchema.optional(),
  })
  .refine(({ kind, text }) => kind !== "note" || text !== null, { path: ["text"] });
export type LogContactInput = z.input<typeof contactSchema>;

/**
 * Records a contact or a note, with the next follow-up and the status, all or nothing. A new
 * lead that was contacted is `contacted` by itself (ruling L-6), and a contact ends a follow-up
 * that is due by now, unless a day is given (ruling L-25).
 */
export async function logContact(viewer: LeadViewer, input: LogContactInput, q: Queryable = db): Promise<LeadResult<{ status: LeadStatus; updatedAt: string }>> {
  return leadChange(q, async (tx) => {
    const { leadId, kind, text, nextFollowUp, status, entryKey } = parseInput(contactSchema, input);
    const { reach, lead } = await lockLead(tx, viewer, leadId);
    if (entryKey) {
      // The answer to the first try was lost: it is saved already.
      const [before] = await tx.select({ id: salesLeadActivities.id }).from(salesLeadActivities).where(and(eq(salesLeadActivities.leadId, lead.id), eq(salesLeadActivities.entryKey, entryKey)));
      if (before) return { status: lead.status as LeadStatus, updatedAt: lead.updatedAt };
    }
    const today = cairoToday();
    if (nextFollowUp && nextFollowUp < today) throw invalid("nextFollowUp");
    const contacted = kind !== "note";
    const day = nextFollowUp === undefined && contacted && isDue(lead.nextFollowUp, today) ? null : nextFollowUp;
    return saveStep(tx, reach, lead, status ?? (contacted && lead.status === "new" ? "contacted" : undefined), {
      ...(contacted && { lastContactedAt: sql`now()` }),
      ...(day !== undefined && { nextFollowUp: day }),
    }, [{ kind, text, entryKey }]);
  });
}

/** A person, a manager's team, or several people who share the leads evenly. */
export const receiverSchema = z.union([z.strictObject({ memberId: idSchema }), z.strictObject({ teamManagerId: idSchema }), z.strictObject({ evenly: z.array(idSchema).min(1).max(SHARE_MAX) })]);
export type LeadReceiver = z.input<typeof receiverSchema>;
const assignSchema = z.strictObject({ leadIds: z.array(idSchema).min(1).max(ASSIGN_MAX), to: receiverSchema.nullable() });
export type AssignLeadsInput = z.input<typeof assignSchema>;

/**
 * Gives leads to a person, to a manager's team, evenly to several people, or to nobody. A manager gives only inside
 * their own team. `skipped`: out of reach, there already, or forgotten: nobody can work on one.
 * The merchant of a registered lead stays where they are.
 */
export async function assignLeads(viewer: LeadViewer, input: AssignLeadsInput, q: Queryable = db): Promise<LeadResult<{ moved: number; skipped: number }>> {
  return leadChange(q, async (tx) => {
    const reach = await leadReach(tx, viewer, "share");
    if (!reach || (reach.kind === "member" && !reach.assigns)) throw new LeadError("not_allowed");
    const { leadIds, to } = parseInput(assignSchema, input);
    // Out of every team is for an admin.
    if (!to && reach.kind === "member") throw new LeadError("not_allowed");
    const holdersFor = await lockReceiver(tx, reach, to);
    const ids = [...new Set(leadIds.map((id) => id.toLowerCase()))];
    const leads = await tx
      .select({ id: salesLeads.id, ownerMemberId: salesLeads.ownerMemberId, teamManagerId: salesLeads.teamManagerId })
      .from(salesLeads)
      .where(and(inArray(salesLeads.id, ids), isNull(salesLeads.forgottenAt), inReach(reach)))
      .orderBy(salesLeads.id)
      .for("update");
    const holders = holdersFor(leads);
    const groups = new Map<string, { to: Holder; leads: typeof leads }>();
    for (const [at, lead] of leads.entries()) {
      const holder = holders[at]!;
      if (lead.ownerMemberId === holder.ownerMemberId && lead.teamManagerId === holder.teamManagerId) continue;
      const key = holder.ownerMemberId ?? holder.teamManagerId ?? "";
      groups.set(key, { to: holder, leads: [...(groups.get(key)?.leads ?? []), lead] });
    }
    for (const group of groups.values()) await giveLeads(tx, reach, group.leads, group.to);
    const moving = [...groups.values()].flatMap((group) => group.leads);
    return { moved: moving.length, skipped: ids.length - moving.length };
  });
}

/**
 * Who gets leads, locked so they can't leave meanwhile. They must be active, or nobody would
 * see the leads; the leads can wait for somebody who starts later. Answers who each lead goes
 * to, by who has it now; `before`: how many of the same file were shared already. An admin who
 * works here too can't get any from themself: a lead can bring a bonus (ruling L-22).
 */
export async function lockReceiver(tx: Tx, reach: LeadReach, to: z.output<typeof receiverSchema> | null): Promise<(leads: Pick<Holder, "ownerMemberId">[], before?: number) => Holder[]> {
  if (!to) return (leads) => leads.map(() => ({ ownerMemberId: null, teamManagerId: null }));
  const toTeam = "teamManagerId" in to;
  const ids = [...new Set((toTeam ? [to.teamManagerId] : "evenly" in to ? to.evenly : [to.memberId]).map((id) => id.toLowerCase()))];
  const people = await tx
    .select({ id: salesMembers.id, role: sql<SalesRole>`${salesMembers.role}`, ofTeam: reach.kind === "member" ? sql<boolean | null>`${peopleOf(reach.id)}` : sql<boolean>`false`, userId: salesMembers.userId, email: salesMembers.email })
    .from(salesMembers)
    .where(and(inArray(salesMembers.id, ids), eq(salesMembers.status, "active")))
    .orderBy(salesMembers.id)
    .for("share");
  if (reach.kind === "admin" && people.some(await ownRecordTest(tx, reach.id))) throw new LeadError("own_account");
  const fits = new Set(
    people
      .filter((person) => can(person.role, toTeam ? "leads.team" : "leads.own"))
      .filter((person) => reach.kind === "admin" || person.id === reach.id || (!toTeam && person.ofTeam === true))
      .map((person) => person.id),
  );
  const assigneeIds = ids.filter((id) => !fits.has(id));
  if (assigneeIds.length) throw new LeadError("assignee_invalid", "evenly" in to ? { assigneeIds } : {});
  if (toTeam) return (leads) => leads.map(() => ({ ownerMemberId: null, teamManagerId: ids[0]! }));
  return (leads, before = 0) => shareEvenly(leads.map((lead) => lead.ownerMemberId), ids, before).map((id) => ({ ownerMemberId: id, teamManagerId: null }));
}

/* ---------------------------------------------------------------- reading */

export const owners = alias(salesMembers, "lead_owner");
export const managers = alias(salesMembers, "lead_manager");

const ROW = {
  id: salesLeads.id,
  businessName: salesLeads.businessName,
  contactName: salesLeads.contactName,
  email: salesLeads.email,
  phone: salesLeads.phone,
  phoneKey: salesLeads.phoneKey,
  industry: sql<InviteIndustry | null>`${salesLeads.industry}`,
  city: salesLeads.city,
  score: salesLeads.score,
  status: sql<LeadStatus>`${salesLeads.status}`,
  statusAt: salesLeads.statusAt,
  owner: { id: owners.id, name: owners.name },
  team: { id: managers.id, name: managers.name },
  nextFollowUp: salesLeads.nextFollowUp,
  lastContactedAt: salesLeads.lastContactedAt,
  createdAt: salesLeads.createdAt,
  updatedAt: salesLeads.updatedAt,
  forgotten: sql<boolean>`${salesLeads.forgottenAt} IS NOT NULL`,
};

/**
 * The store of a lead that registered: its name when the merchant counts for the lead's owner
 * or for the viewer, and always for an admin. Anybody else hears `another`, and nothing of who
 * has it. Needs the join of `merchantAcquisitions`.
 */
const merchantFor = (reach: LeadReach) => {
  const counts = reach.kind === "admin" ? sql`true` : sql`${merchantAcquisitions.ownerKind} = 'employee' AND ${merchantAcquisitions.ownerMemberId} IN (${salesLeads.ownerMemberId}, ${reach.id})`;
  return sql<LeadRow["merchant"]>`CASE WHEN ${salesLeads.merchantAccountId} IS NULL THEN NULL
    WHEN ${counts} THEN jsonb_build_object('id', ${salesLeads.merchantAccountId}, 'name', CASE WHEN ${salesLeads.forgottenAt} IS NULL THEN ${merchantAcquisitions.merchantName} END)
    ELSE '"another"'::jsonb END`;
};
/** The lead's invite, when who asks may see it: the system may have tied the lead to a colleague's. */
const itsInvite = (reach: LeadReach) =>
  and(eq(merchantInvites.id, salesLeads.inviteId), eq(merchantInvites.senderKind, "employee"), reach.kind === "admin" ? undefined : inArray(merchantInvites.senderId, [reach.id, ...(reach.team ?? [])]));
const inviteFor = (reach: LeadReach) =>
  reach.kind === "admin" ? sql<string | null>`${salesLeads.inviteId}` : sql<string | null>`(SELECT ${merchantInvites.id} FROM ${merchantInvites} WHERE ${itsInvite(reach)})`;
const inviteStateFor = (reach: LeadReach) =>
  sql<LeadDetail["inviteState"]>`(SELECT ${shownTo({ kind: "employee" })} FROM ${merchantInvites} WHERE ${itsInvite(reach)} AND ${merchantInvites.emailHash} = encode(sha256(convert_to(${salesLeads.emailKey}, 'UTF8')), 'hex'))`;
const itsMerchant = eq(merchantAcquisitions.merchantAccountId, salesLeads.merchantAccountId);

const SORTS: Record<LeadSort, SQL[]> = {
  newest: [desc(salesLeads.createdAt), desc(salesLeads.id)],
  follow_up: [asc(salesLeads.nextFollowUp), desc(salesLeads.id)],
  score: [sql`${salesLeads.score} DESC NULLS LAST`, desc(salesLeads.id)],
  last_contacted: [sql`${salesLeads.lastContactedAt} DESC NULLS LAST`, desc(salesLeads.id)],
};

function searched(typed: string): SQL {
  const search = leadSearch(typed);
  if (!search) return sql`false`;
  const starts = (column: typeof salesLeads.phoneKey | typeof salesLeads.emailKey, text: string | null) => (text ? sql`${column} LIKE ${`${escapeLikePattern(text)}%`}` : undefined);
  return or(
    search.words ? sql`to_tsvector('simple'::regconfig, ${salesLeads.searchWords}) @@ to_tsquery('simple'::regconfig, ${search.words})` : undefined,
    starts(salesLeads.phoneKey, search.phone),
    starts(salesLeads.emailKey, search.email),
  )!;
}

/** What a checked filter asks for, but the status and who asks. */
export const matches = ({ search, ownerId, industry, city, due, waiting }: Pick<z.output<typeof leadFilter>, "search" | "ownerId" | "industry" | "city" | "due" | "waiting">): SQL | undefined =>
  and(
    search?.trim() ? searched(search) : undefined,
    ownerId === "none" ? isNull(salesLeads.ownerMemberId) : ownerId ? eq(salesLeads.ownerMemberId, ownerId) : undefined,
    industry ? eq(salesLeads.industry, industry) : undefined,
    city ? sql`lower(${salesLeads.city}) = lower(${city})` : undefined,
    due ? and(isOpenLead, { today: eq, overdue: lt, now: lte }[due](salesLeads.nextFollowUp, cairoToday())) : undefined,
    waiting ? and(isOpenLead, isNull(salesLeads.forgottenAt)) : undefined,
  );

/** The leads of a query of ids, in this order, with what a list shows of them. */
const rowsOf = (tx: Tx, reach: LeadReach, ids: SQL, order: SQL[]): Promise<LeadRow[]> =>
  tx
    .select({ ...ROW, merchant: merchantFor(reach) })
    .from(salesLeads)
    .leftJoin(merchantAcquisitions, itsMerchant)
    .leftJoin(owners, eq(owners.id, salesLeads.ownerMemberId))
    .leftJoin(managers, eq(managers.id, salesLeads.teamManagerId))
    .where(sql`${salesLeads.id} IN (${ids})`)
    .orderBy(...order);

const countByStatus = (tx: Tx, where: SQL | undefined) =>
  tx.select({ status: sql<LeadStatus>`${salesLeads.status}`, leads: count() }).from(salesLeads).where(where).groupBy(salesLeads.status);

/** One page of the leads the viewer reaches; a page past the end is the last one. `counts` are of every status, with the other filters. */
export async function listLeads(viewer: LeadViewer, filter: LeadFilter, q: Queryable = db): Promise<{ rows: LeadRow[]; total: number; counts: Record<LeadStatus, number> }> {
  const counts = Object.fromEntries(LEAD_STATUSES.map((status) => [status, 0])) as Record<LeadStatus, number>;
  const read = leadFilter.safeParse(filter);
  if (!read.success) return { rows: [], total: 0, counts };
  const { search, ownerId, industry, city, due, waiting, status, sort, size } = read.data;
  try {
    return await q.transaction(async (tx) => {
      const reach = await leadReach(tx, viewer);
      if (!reach) return { rows: [], total: 0, counts };
      const where = and(inReach(reach), matches({ search, ownerId, industry, city, due, waiting }));
      for (const row of await countByStatus(tx, where)) counts[row.status] = row.leads;
      const total = status ? counts[status] : Object.values(counts).reduce((sum, leads) => sum + leads, 0);
      if (total === 0) return { rows: [], total, counts };
      const page = Math.min(Math.max(1, Math.trunc(read.data.page)), Math.max(1, Math.ceil(total / size)));
      const order = SORTS[sort];
      // The page's ids first, or every match is joined and carried whole through the sort. The few
      // matches of a search are read before they are sorted (OFFSET 0): for one phone Postgres
      // would rather walk all leads in their order until it meets it.
      const ids = sql`SELECT ${salesLeads.id} FROM (SELECT * FROM ${salesLeads} WHERE ${and(where, status ? eq(salesLeads.status, status) : undefined)} ${search?.trim() && total < 2000 ? sql`OFFSET 0` : sql``}) AS sales_leads
        ORDER BY ${sql.join(order, sql`, `)} LIMIT ${size} OFFSET ${(page - 1) * size}`;
      return { rows: await rowsOf(tx, reach, ids, order), total, counts };
    });
  } catch (error) {
    throw withoutValues(error);
  }
}

/** How many leads the viewer reaches, or has with `ownerId` (`waiting`: that can still be given to somebody), and how many of them wait for a follow-up today and since before. */
export async function leadCounts(viewer: LeadViewer, { ownerId, waiting }: { ownerId?: string; waiting?: boolean } = {}, q: Queryable = db): Promise<{ all: number; today: number; overdue: number }> {
  return q.transaction(async (tx) => {
    const reach = await leadReach(tx, viewer);
    if (!reach) return { all: 0, today: 0, overdue: 0 };
    const due = (day: "today" | "overdue") => sql<number>`(count(*) FILTER (WHERE ${matches({ due: day })}))::int`;
    const [counts] = await tx.select({ all: count(), today: due("today"), overdue: due("overdue") }).from(salesLeads).where(and(inReach(reach), matches({ ownerId, waiting })));
    return counts!;
  });
}

/**
 * The columns of a board: the first BOARD_PAGE_SIZE leads of each status within reach, and how
 * many there are; `sizes` reads more of some. With `status` only that one, without the ones `seen` already: a page by
 * number would skip or repeat cards once some were moved.
 */
export async function leadColumns(viewer: LeadViewer, filter: LeadColumnsFilter, q: Queryable = db): Promise<Partial<Record<LeadStatus, LeadColumn>>> {
  const read = leadColumnsFilter.safeParse(filter);
  const { status, seen = [], sizes, sort, ...asked } = read.success ? read.data : { sort: "newest" as const };
  const columns = Object.fromEntries((status ? [status] : LEAD_STATUSES).map((one) => [one, { rows: [], total: 0 }])) as Partial<Record<LeadStatus, LeadColumn>>;
  if (!read.success) return columns;
  try {
    return await q.transaction(async (tx) => {
      const reach = await leadReach(tx, viewer);
      if (!reach) return columns;
      const where = and(inReach(reach), matches(asked), status ? eq(salesLeads.status, status) : undefined);
      const order = SORTS[sort];
      for (const { status: one, leads } of await countByStatus(tx, where)) {
        const fresh = seen.length ? sql`${salesLeads.id} <> ALL(${`{${seen.join(",")}}`}::uuid[])` : undefined;
        const ids = sql`SELECT ${salesLeads.id} FROM ${salesLeads} WHERE ${and(where, eq(salesLeads.status, one), fresh)} ORDER BY ${sql.join(order, sql`, `)} LIMIT ${sizes?.[one] ?? BOARD_PAGE_SIZE}`;
        columns[one] = { rows: await rowsOf(tx, reach, ids, order), total: leads };
      }
      return columns;
    });
  } catch (error) {
    throw withoutValues(error);
  }
}

/** Who a manager can give leads to, themself included, as `lockReceiver` allows it, and what each has to do. Null for anybody who gives none. */
export async function leadReceivers(viewer: LeadViewer, q: Queryable = db): Promise<LeadReceiverRow[] | null> {
  const reach = await leadReach(q, viewer);
  if (reach?.kind !== "member" || !reach.assigns) return null;
  const people = await q
    .select({
      id: salesMembers.id,
      name: salesMembers.name,
      role: sql<SalesRole>`${salesMembers.role}`,
      joinedOn: salesMembers.joinedOn,
      open: count(salesLeads.id),
      overdue: sql<number>`count(*) FILTER (WHERE ${salesLeads.nextFollowUp} < ${cairoToday()})::int`,
    })
    .from(salesMembers)
    .leftJoin(salesLeads, and(eq(salesLeads.ownerMemberId, salesMembers.id), isOpenLead))
    .where(and(eq(salesMembers.status, "active"), or(eq(salesMembers.id, reach.id), peopleOf(reach.id))))
    .groupBy(salesMembers.id)
    .orderBy(salesMembers.name, salesMembers.id);
  return people.filter(({ role }) => can(role, "leads.own")).map(({ id, name, open, overdue, joinedOn }) => ({ id, name, open, overdue, startsOn: joinedOn > cairoToday() ? joinedOn : null }));
}

/** One lead with its newest history, or null when the viewer doesn't reach it. */
export async function getLead(viewer: LeadViewer, leadId: string, q: Queryable = db): Promise<LeadDetail | null> {
  if (!isUuid(leadId)) return null;
  try {
    return await q.transaction(async (tx) => {
      const reach = await leadReach(tx, viewer);
      if (!reach) return null;
      const [lead] = await tx
        .select({ ...ROW, merchant: merchantFor(reach), website: salesLeads.website, socialLinks: salesLeads.socialLinks, source: salesLeads.source, note: salesLeads.note, inviteId: inviteFor(reach), inviteState: inviteStateFor(reach) })
        .from(salesLeads)
        .leftJoin(merchantAcquisitions, itsMerchant)
        .leftJoin(owners, eq(owners.id, salesLeads.ownerMemberId))
        .leftJoin(managers, eq(managers.id, salesLeads.teamManagerId))
        .where(and(eq(salesLeads.id, leadId), inReach(reach)));
      if (!lead) return null;
      return { ...lead, socialLinks: lead.socialLinks?.split("\n") ?? [], phoneOfMerchant: await isPhoneOfMerchant(tx, lead.phoneKey), history: await historyOf(tx, reach, leadId) };
    });
  } catch (error) {
    throw withoutValues(error);
  }
}

async function historyOf(tx: Tx, reach: LeadReach, leadId: string): Promise<LeadActivity[]> {
  const rows = await tx.select().from(salesLeadActivities).where(eq(salesLeadActivities.leadId, leadId)).orderBy(desc(salesLeadActivities.id)).limit(LEAD_HISTORY_MAX);
  const holderId = (value: string | null) => value?.split(":")[1];
  const memberIds = new Set(rows.flatMap((row) => [row.actorKind === "member" ? row.actorId : null, ...(row.kind === "assignment" ? [holderId(row.fromValue), holderId(row.toValue)] : [])]).filter((id) => id != null));
  const adminIds = reach.kind === "admin" ? new Set(rows.flatMap((row) => (row.actorKind === "admin" && row.actorId ? [row.actorId] : []))) : new Set<string>();
  const names = new Map<string, string | null>([
    ...(memberIds.size ? await tx.select({ id: salesMembers.id, name: salesMembers.name }).from(salesMembers).where(inArray(salesMembers.id, [...memberIds])) : []).map((row) => [row.id, row.name] as const),
    ...(adminIds.size ? await tx.select({ id: users.id, name: users.fullName }).from(users).where(inArray(users.id, [...adminIds])) : []).map((row) => [row.id, row.name] as const),
  ]);
  const value = (row: (typeof rows)[number], text: string | null): LeadStatus | LeadHolder | null => {
    if (!text || row.kind !== "assignment") return text as LeadStatus | null;
    const id = holderId(text)!;
    return { team: text.startsWith("team:"), id, name: names.get(id) ?? "" };
  };
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind as LeadActivity["kind"],
    text: row.text,
    by: row.actorKind === "member" ? { kind: "member", id: row.actorId, name: names.get(row.actorId!) ?? null } : row.actorKind === "admin" ? { kind: "admin", id: reach.kind === "admin" ? row.actorId : null, name: names.get(row.actorId!) ?? null } : null,
    from: value(row, row.fromValue),
    to: value(row, row.toValue),
    fields: row.changedFields as LeadActivity["fields"],
    createdAt: row.createdAt,
  }));
}
