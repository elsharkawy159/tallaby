/**
 * Importing leads from a file, and exporting them, by an admin with `sales.manage`
 * (ROADMAP.md F-202d, 0258). The browser reads the file and sends its rows in batches; every
 * row is read and checked again here. Nothing writes a contact into a log, an error, the
 * audit or `sales_lead_imports`. Server-only.
 *
 * `sales_lead_imports.counts` is `{ rows, batches: { "0": { of, results } } }`: how many rows
 * the file has, and of each saved batch a hash of its rows and one letter a row. So a batch
 * that is sent twice is answered from what was saved, and the counts are what happened.
 */
import { and, asc, db, desc, eq, inArray, isNull, or, salesLeadImports, salesLeads, sellers, sql, users } from "@workspace/db";
import { z } from "zod";
import { ADMIN_DEFAULT_REASON, type AdminAuditAction } from "../../admin/admin.lib";
import { writeAdminAudit } from "../../admin/guard.server";
import type { InviteIndustry } from "../invites/invites.lib";
import { parseInput, type Queryable, type Tx } from "../access.server";
import { plain } from "../input.lib";
import { hashOf } from "../token.server";
import {
  countResults, EXPORT_MAX, IMPORT_BATCH, IMPORT_MAX_ROWS, keysOf, LEAD_FIELDS, readCells, settleDuplicates,
  type ExportFilter, type ImportCounts, type ImportRow, type LeadExportRow, type LeadImport, type ReadRow, type RowKeys, type RowResult,
} from "./import.lib";
import { leadFilter, PHONE_COUNTRIES, phoneText, searchWords, type LeadFields, type LeadResult, type LeadStatus, type PhoneCountry } from "./leads.lib";
import { columnsOf, invalid, leadChange, LeadError, lockReceiver, managers, matches, owners, receiverSchema } from "./leads.server";
import { isOpenLead, leadReach, recordGiven, type LeadReach } from "./reach.server";

const column = z.int().min(0).max(1000);
const startSchema = z.strictObject({
  fileName: z.string().transform((name) => plain(name).slice(0, 255)).pipe(z.string().min(1)),
  /** The rows that will be sent, the wrong ones too. */
  rows: z.int().min(1).max(IMPORT_MAX_ROWS),
  mapping: z.partialRecord(z.enum(LEAD_FIELDS), column),
});
export type StartImportInput = z.input<typeof startSchema>;

const rowsSchema = z.array(z.strictObject({ row: z.int().min(1).max(1_048_576), cells: z.partialRecord(z.enum(LEAD_FIELDS), z.string().max(2100)) })).min(1).max(IMPORT_BATCH);
/** Where phones without a country's code are from (ruling L-12). */
const country = z.enum(PHONE_COUNTRIES).default("20");
const checkSchema = z.strictObject({ rows: rowsSchema, country });
const batchSchema = z.strictObject({
  importId: z.uuid(),
  /** Its number within the import, from 0. */
  batch: z.int().min(0).max(IMPORT_MAX_ROWS - 1),
  rows: rowsSchema,
  country,
  assignTo: receiverSchema.nullable().default(null),
});
export type ImportBatchInput = z.input<typeof batchSchema>;

/** The admin's reach, or `not_allowed`: before anything they sent is looked at. */
async function assertAdmin(tx: Tx, actorId: string): Promise<LeadReach> {
  const reach = await leadReach(tx, { kind: "admin", userId: actorId });
  if (!reach) throw new LeadError("not_allowed");
  return reach;
}

const audit = (tx: Tx, actorId: string, action: AdminAuditAction, targetId: string, after: Record<string, unknown>) =>
  writeAdminAudit(tx, { actorId, sellerId: null, targetType: "sales_leads", targetId, action, before: {}, after, reason: ADMIN_DEFAULT_REASON });

/* -------------------------------------------------------------- the check */

type Judged = RowResult & { read: ReadRow; keys: RowKeys | null };

/** What each row is, in three queries however many there are. An address also counts as a merchant's when a store signed up with it and changed it since. */
async function judge(tx: Tx, rows: ImportRow[], from: PhoneCountry, importId?: string): Promise<Judged[]> {
  const reads = rows.map(({ row, cells }) => ({ row, read: readCells(cells, from) })).map((row) => ({ ...row, keys: keysOf(row.read) }));
  const unique = (values: (string | null | undefined)[]) => [...new Set(values.filter((value) => value != null))];
  const emails = unique(reads.map(({ keys }) => keys?.emailKey));
  const phones = unique(reads.map(({ keys }) => keys?.phoneKey));
  if (!emails.length && !phones.length) return reads.map((row) => ({ ...row, ...wrongOf(row.read) }));

  const list = (values: string[]) => sql`(${sql.join(values.map((value) => sql`${value}`), sql`, `)})`;
  const merchantEmails = new Set<string>();
  if (emails.length) {
    // `au.email` as it stands: see `hasStore`.
    const logins = await tx.execute<{ email: string }>(sql`SELECT au.email FROM auth.users au JOIN sellers s ON s.id = au.id WHERE au.email IN ${list(emails)} AND au.is_sso_user = false`);
    for (const { email } of logins) merchantEmails.add(email);
  }
  const emailOf = new Map(emails.map((email) => [hashOf(email), email]));
  const phoneOf = new Map(phones.flatMap((key) => [phoneText(key), `+${key}`, key].map((form) => [form, key] as const)));
  const signupHash = sql<string | null>`${sellers.signupOrigin}->>'emailHash'`;
  // Both read all stores, so once a batch.
  const stores = await tx
    .select({ phone: sellers.supportPhone, hash: signupHash })
    .from(sellers)
    .where(or(phoneOf.size ? inArray(sellers.supportPhone, [...phoneOf.keys()]) : undefined, emailOf.size ? sql`${signupHash} IN ${list([...emailOf.keys()])}` : undefined));
  const merchantPhones = new Set<string>();
  for (const { phone, hash } of stores) {
    if (phone && phoneOf.has(phone)) merchantPhones.add(phoneOf.get(phone)!);
    if (hash && emailOf.has(hash)) merchantEmails.add(emailOf.get(hash)!);
  }

  const known = await tx
    .select({ phoneKey: salesLeads.phoneKey, emailKey: salesLeads.emailKey, importId: salesLeads.importId })
    .from(salesLeads)
    .where(and(isOpenLead, or(phones.length ? inArray(salesLeads.phoneKey, phones) : undefined, emails.length ? inArray(salesLeads.emailKey, emails) : undefined)));
  const leads = new Map(known.flatMap((lead) => [lead.phoneKey && `p${lead.phoneKey}`, lead.emailKey && `e${lead.emailKey}`].flatMap((key) => (key ? [[key, lead.importId] as const] : []))));

  const judged = reads.map(({ row, read, keys }): Judged => {
    if (!keys || !("lead" in read)) return { row, read, keys, ...wrongOf(read) };
    if (keys.emailKey && merchantEmails.has(keys.emailKey)) return { row, read, keys, result: "is_merchant" };
    const same = [`p${keys.phoneKey}`, `e${keys.emailKey}`].filter((key) => leads.has(key));
    // In an earlier batch of this very file.
    if (same.length) return { row, read, keys, result: importId && same.every((key) => leads.get(key) === importId) ? "duplicate_in_file" : "is_lead" };
    return { row, read, keys, result: "new", ...(keys.phoneKey && merchantPhones.has(keys.phoneKey) && { phoneOfMerchant: true }), ...(read.left.length && { left: read.left }) };
  });
  return settleDuplicates(judged);
}

const wrongOf = (read: ReadRow) => ({ result: "wrong" as const, wrong: "wrong" in read ? read.wrong : [] });
/** What the page hears of a row: not what was read of it. */
const answerOf = ({ row, result, phoneOfMerchant, left, sameAs, wrong }: RowResult): RowResult => ({
  row, result, ...(phoneOfMerchant && { phoneOfMerchant }), ...(left && { left }), ...(sameAs !== undefined && { sameAs }), ...(wrong && { wrong }),
});

/** What would become of some rows, 200 at most. Saves nothing. Duplicates are looked for among these rows only: the page joins its batches with `settleDuplicates`. */
export async function checkImport(actorId: string, input: z.input<typeof checkSchema>, q: Queryable = db): Promise<LeadResult<{ results: RowResult[] }>> {
  return leadChange(q, async (tx) => {
    await assertAdmin(tx, actorId);
    const { rows, country: from } = parseInput(checkSchema, input);
    return { results: (await judge(tx, rows, from)).map(answerOf) };
  });
}

/* ------------------------------------------------------------- the import */

type Kept = { rows: number; batches: Record<string, { of: string; results: string }> };
/** One letter for what became of a row; `p`: new, with a merchant's phone. */
const LETTERS = { n: "new", p: "new", d: "duplicate_in_file", l: "is_lead", m: "is_merchant", w: "wrong" } as const;
const letterOf = ({ result, phoneOfMerchant }: RowResult) => (phoneOfMerchant ? "p" : Object.entries(LETTERS).find(([, name]) => name === result)![0]);
const resultsOf = (letters: string) => [...letters].map((letter) => ({ result: LETTERS[letter as keyof typeof LETTERS], ...(letter === "p" && { phoneOfMerchant: true }) }));
const allLetters = (kept: Kept) => Object.values(kept.batches).map(({ results }) => results).join("");
const countsOf = (kept: Kept) => countResults(resultsOf(allLetters(kept)));

/** Opens an import: a file's name, its columns and how many rows will come. */
export async function startImport(actorId: string, input: StartImportInput, q: Queryable = db): Promise<LeadResult<{ importId: string }>> {
  return leadChange(q, async (tx) => {
    await assertAdmin(tx, actorId);
    const { fileName, rows, mapping } = parseInput(startSchema, input);
    const [made] = await tx.insert(salesLeadImports).values({ fileName, mapping, counts: { rows, batches: {} } satisfies Kept, createdBy: actorId }).returning({ id: salesLeadImports.id });
    await audit(tx, actorId, "sales_leads_import_started", made!.id, { file: fileName, rows });
    return { importId: made!.id };
  });
}

/** An import of this admin's own, locked: two requests for one batch wait for each other. */
async function lockImport(tx: Tx, actorId: string, importId: string) {
  const [file] = await tx.select().from(salesLeadImports).where(and(eq(salesLeadImports.id, importId), eq(salesLeadImports.createdBy, actorId))).for("update");
  if (!file) throw new LeadError("not_found");
  return { ...file, kept: file.counts as Kept };
}

/**
 * Saves the good rows of one batch, all or nothing, and says what became of each. Sent twice,
 * it is answered from what was saved. A lead that exists is never changed. Evenly shared
 * leads go on from the batch before. `counts` are of the whole import so far.
 */
export async function importBatch(actorId: string, input: ImportBatchInput, q: Queryable = db): Promise<LeadResult<{ results: RowResult[]; counts: ImportCounts }>> {
  return leadChange(q, async (tx) => {
    const reach = await assertAdmin(tx, actorId);
    const { importId, batch, rows, country: from, assignTo } = parseInput(batchSchema, input);
    const file = await lockImport(tx, actorId, importId);
    const of = hashOf(JSON.stringify([from, rows.map(({ row, cells }) => [row, LEAD_FIELDS.map((field) => cells[field] ?? "")])])).slice(0, 16);
    const before = file.kept.batches[batch];
    if (before) {
      if (before.of !== of) throw invalid("batch");
      const results = resultsOf(before.results).map((saved, at): RowResult => {
        const { row, cells } = rows[at]!;
        const read = saved.result === "wrong" || saved.result === "new" ? readCells(cells, from) : null;
        return answerOf({ row, ...saved, ...(read && ("wrong" in read ? { wrong: read.wrong } : read.left.length > 0 && { left: read.left })) });
      });
      return { results, counts: countsOf(file.kept) };
    }
    if (file.finishedAt || allLetters(file.kept).length + rows.length > file.kept.rows) throw invalid("rows");

    // Imports take turns, so two admins' files never wait for each other's rows, and what is looked up here is still so when it is saved.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended('sales-lead-import', 0))`);
    const holdersFor = await lockReceiver(tx, reach, assignTo);
    const judged = await judge(tx, rows, from, importId);
    const fresh = judged.filter((row) => row.result === "new");
    const holders = holdersFor(fresh.map(() => ({ ownerMemberId: null })), countsOf(file.kept).new);
    const order = (keys: RowKeys | null) => `${keys?.phoneKey ?? ""} ${keys?.emailKey ?? ""}`;
    const values = fresh
      .map(({ read, keys }, at) => ({ lead: (read as { lead: LeadFields }).lead, keys, holder: holders[at]! }))
      .sort((a, b) => (order(a.keys) < order(b.keys) ? -1 : 1))
      .map(({ lead, holder }) => ({ ...columnsOf(lead), ...holder, searchWords: searchWords(lead.businessName, lead.contactName), importId, createdBy: reach.id }));
    // Somebody may type one of these leads at this moment: that one is theirs, and no error that Postgres would log with the contact.
    const saved = values.length ? await tx.insert(salesLeads).values(values).onConflictDoNothing().returning({ id: salesLeads.id, phoneKey: salesLeads.phoneKey, emailKey: salesLeads.emailKey, ownerMemberId: salesLeads.ownerMemberId, teamManagerId: salesLeads.teamManagerId }) : [];
    if (assignTo) await recordGiven(tx, reach, saved.map(({ id, ownerMemberId, teamManagerId }) => ({ id, to: { ownerMemberId, teamManagerId } })));
    const isSaved = new Set(saved.map(order));
    const results = judged.map((row) => answerOf(row.result === "new" && !isSaved.has(order(row.keys)) ? { row: row.row, result: "is_lead" } : row));

    const kept: Kept = { ...file.kept, batches: { ...file.kept.batches, [batch]: { of, results: results.map(letterOf).join("") } } };
    await tx.update(salesLeadImports).set({ counts: kept }).where(eq(salesLeadImports.id, importId));
    return { results, counts: countsOf(kept) };
  });
}

/** Closes an import whose every row was sent. Asked again, it only answers the counts. */
export async function finishImport(actorId: string, importId: string, q: Queryable = db): Promise<LeadResult<{ counts: ImportCounts }>> {
  return leadChange(q, async (tx) => {
    await assertAdmin(tx, actorId);
    const file = await lockImport(tx, actorId, parseInput(z.uuid(), importId));
    const counts = countsOf(file.kept);
    if (file.finishedAt) return { counts };
    if (allLetters(file.kept).length < file.kept.rows) throw invalid("rows");
    await tx.update(salesLeadImports).set({ finishedAt: sql`now()` }).where(eq(salesLeadImports.id, importId));
    await audit(tx, actorId, "sales_leads_imported", importId, { file: file.fileName, rows: file.kept.rows, ...counts });
    return { counts };
  });
}

/** The latest imports, of every admin. One that nothing was sent of, as when the page was left at that moment, isn't one. */
export async function listImports(actorId: string, q: Queryable = db): Promise<LeadResult<{ imports: LeadImport[] }>> {
  return leadChange(q, async (tx) => {
    await assertAdmin(tx, actorId);
    const files = await tx
      .select({ id: salesLeadImports.id, fileName: salesLeadImports.fileName, counts: salesLeadImports.counts, by: users.fullName, startedAt: salesLeadImports.startedAt, finishedAt: salesLeadImports.finishedAt })
      .from(salesLeadImports)
      .leftJoin(users, eq(users.id, salesLeadImports.createdBy))
      .where(sql`${salesLeadImports.counts}->'batches' <> '{}'::jsonb`)
      .orderBy(desc(salesLeadImports.startedAt), asc(salesLeadImports.id))
      .limit(10);
    return { imports: files.map(({ counts, ...file }) => ({ ...file, rows: (counts as Kept).rows, counts: countsOf(counts as Kept) })) };
  });
}

/* ------------------------------------------------------------- the export */

/** Every lead of a filter, with its contacts, for a file. Recorded: who, how many and which filter, without what was searched for. A forgotten lead has nothing left to export. */
export async function exportLeads(actorId: string, filter: ExportFilter, q: Queryable = db): Promise<LeadResult<{ rows: LeadExportRow[] }>> {
  return leadChange(q, async (tx) => {
    await assertAdmin(tx, actorId);
    const { search, status, ownerId, industry, city, due } = parseInput(leadFilter, { ...filter, page: 1 });
    const rows = await tx
      .select({
        businessName: salesLeads.businessName, contactName: salesLeads.contactName, phone: salesLeads.phone, email: salesLeads.email, industry: sql<InviteIndustry | null>`${salesLeads.industry}`, city: salesLeads.city,
        website: salesLeads.website, socialLinks: salesLeads.socialLinks, source: salesLeads.source, score: salesLeads.score, note: salesLeads.note, status: sql<LeadStatus>`${salesLeads.status}`,
        owner: owners.name, team: managers.name, nextFollowUp: salesLeads.nextFollowUp, lastContactedAt: salesLeads.lastContactedAt, createdAt: salesLeads.createdAt,
      })
      .from(salesLeads)
      .leftJoin(owners, eq(owners.id, salesLeads.ownerMemberId))
      .leftJoin(managers, eq(managers.id, salesLeads.teamManagerId))
      .where(and(isNull(salesLeads.forgottenAt), status ? eq(salesLeads.status, status) : undefined, matches({ search, ownerId, industry, city, due })))
      .orderBy(desc(salesLeads.createdAt), desc(salesLeads.id))
      .limit(EXPORT_MAX + 1);
    if (rows.length > EXPORT_MAX) throw new LeadError("too_many");
    const used = Object.fromEntries(Object.entries({ status, ownerId, industry, city, due }).filter(([, value]) => value));
    await audit(tx, actorId, "sales_leads_exported", "export", { leads: rows.length, filter: used, searched: Boolean(search?.trim()) });
    return { rows: rows.map((row) => ({ ...row, socialLinks: row.socialLinks?.split("\n") ?? [] })) };
  });
}
