/**
 * Templates of the sales team (ROADMAP.md F-202d, 0247). A template is only a starting
 * point: changing one never changes a person's plan, `applyTemplate` does. Its salary is
 * only in `./private`. Server-only.
 */
import { and, asc, db, desc, eq, inArray, isNull, lte, salesMembers, salesPlanVersions, salesTemplates, sql } from "@workspace/db";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { writeAdminAudit } from "../admin/guard.server";
import { parseInput, salesChange, SalesError, salesRead, type Queryable, type Result, type SalesErrorCode } from "./access.server";
import { EMPLOYMENT_TYPES, type EmploymentType } from "./members.server";
import { cairoMonth } from "./month.lib";
import { laterPlanMonths, monthSchema, ownRecordTest, planRefusal, writePlanVersion } from "./plans.server";
import { peopleRevisions, revisionOf } from "./revision.server";
import type { SalesRole } from "./roles.lib";
import { MAX_PEOPLE_AT_ONCE, payRulesSchema, type PayRules } from "./rules.lib";

const templateSchema = z.strictObject({
  /** Left out: a new template. */
  id: z.uuid().optional(),
  /** What the admin saw (`listTemplates`): a later change by somebody else is refused. */
  revision: z.string().max(64).optional(),
  name: z.string().trim().min(1).max(80),
  role: z.enum(["specialist", "manager"]),
  employmentType: z.enum(EMPLOYMENT_TYPES),
  hoursPerDay: z.number().positive().max(24).multipleOf(0.5),
  rules: payRulesSchema,
  /** Put away: no longer offered. Plans made from it stay. */
  archived: z.boolean().default(false),
});
export type TemplateInput = z.input<typeof templateSchema>;

/** Saves a template. Nobody's plan changes. */
export async function saveTemplate(actorId: string, input: TemplateInput, q: Queryable = db): Promise<Result<{ templateId: string }>> {
  return salesChange(q, actorId, "sales.manage", async (tx) => {
    const { id, revision, archived, hoursPerDay, ...rest } = parseInput(templateSchema, input);
    if (id && revision !== undefined) {
      const [saved] = await tx.select({ updatedAt: salesTemplates.updatedAt }).from(salesTemplates).where(eq(salesTemplates.id, id));
      if (saved && revisionOf([saved.updatedAt]) !== revision) throw new SalesError("changed");
    }
    const values = {
      ...rest,
      hoursPerDay: String(hoursPerDay),
      // Keeps the date of a template that was already put away.
      archivedAt: archived ? sql<string>`coalesce(${salesTemplates.archivedAt}, now())` : null,
    };
    const [row] = id
      ? await tx.update(salesTemplates).set({ ...values, updatedAt: sql`now()` }).where(eq(salesTemplates.id, id)).returning({ id: salesTemplates.id })
      : await tx.insert(salesTemplates).values({ ...values, archivedAt: archived ? sql`now()` : null }).returning({ id: salesTemplates.id });
    if (!row) throw new SalesError("not_found");
    await writeAdminAudit(tx, {
      actorId,
      sellerId: null,
      targetType: "sales_template",
      targetId: row.id,
      action: "sales_template_saved",
      before: {},
      // The id is enough: a name is typed by people, and every admin reads this log.
      after: { role: rest.role, archived, isNew: !id },
      reason: "Template saved",
    });
    return { templateId: row.id };
  });
}

export type SalesTemplate = {
  id: string;
  name: string;
  role: SalesRole;
  employmentType: EmploymentType;
  hoursPerDay: number;
  rules: PayRules;
  archived: boolean;
  revision: string;
};

/** The templates by name; with `archived` also those put away, last. */
export async function listTemplates(actorId: string, { archived = false }: { archived?: boolean } = {}, q: Queryable = db): Promise<Result<{ templates: SalesTemplate[] }>> {
  return salesRead(q, actorId, "sales.manage", async () => {
    const rows = await q
      .select()
      .from(salesTemplates)
      .where(archived ? undefined : isNull(salesTemplates.archivedAt))
      .orderBy(sql`${salesTemplates.archivedAt} IS NOT NULL`, asc(sql`lower(${salesTemplates.name})`), asc(salesTemplates.id));
    return {
      templates: rows.map((row) => ({
        id: row.id,
        name: row.name,
        role: row.role as SalesRole,
        employmentType: row.employmentType as EmploymentType,
        hoursPerDay: Number(row.hoursPerDay),
        rules: payRulesSchema.parse(row.rules),
        archived: row.archivedAt !== null,
        revision: revisionOf([row.updatedAt]),
      })),
    };
  });
}

/** What applying a template does to one person. */
export type TemplateEffect = {
  memberId: string;
  name: string | null;
  /** Why this person is left out, or null. */
  refused: SalesErrorCode | null;
  /** The bonus rules in force for that month until now, and after. Null: none. */
  before: PayRules | null;
  after: PayRules | null;
  /** A plan already saved for that very month is replaced. */
  replaces: boolean;
  /** The later months with rules of their own, where this change ends. */
  laterMonths: string[];
  /** The new version, null in a preview and for someone left out. */
  versionId: string | null;
};

const applySchema = z.object({
  templateId: z.uuid(),
  memberIds: z.array(z.uuid()).min(1).max(MAX_PEOPLE_AT_ONCE),
  month: monthSchema,
});

/**
 * Gives people the rules of a template from a month on. With `preview` nothing is saved
 * and the answer says what would change for each person; the page shows that before it
 * applies. People who can't get it are named with the reason, the others get it.
 * Salaries stay; `applyTemplatePay` sets them for an admin who may. The `revision` of a
 * preview makes sure that what is saved is what was shown (`changed` when it isn't).
 */
export async function applyTemplate(
  actorId: string,
  templateId: string,
  memberIds: string[],
  month: string,
  { preview = false, revision }: { preview?: boolean; revision?: string } = {},
  q: Queryable = db,
): Promise<Result<{ people: TemplateEffect[]; revision: string }>> {
  return salesChange(q, actorId, "sales.manage", async (tx) => {
    const wanted = parseInput(applySchema, { templateId, memberIds, month });
    const now = new Date();
    if (wanted.month < cairoMonth(now)) throw new SalesError("past_month");
    const [template] = await tx
      .select({ rules: salesTemplates.rules, archivedAt: salesTemplates.archivedAt, updatedAt: salesTemplates.updatedAt })
      .from(salesTemplates)
      .where(eq(salesTemplates.id, wanted.templateId));
    if (!template || template.archivedAt !== null) throw new SalesError("not_found");
    const after = payRulesSchema.parse(template.rules);

    const ids = [...new Set(wanted.memberIds)];
    const revisions = await peopleRevisions(tx, ids);
    const seen = revisionOf([template.updatedAt, wanted.month, ...ids.map((id) => revisions.get(id) ?? "")]);
    if (revision !== undefined && revision !== seen) throw new SalesError("changed");
    const members = await tx.select().from(salesMembers).where(inArray(salesMembers.id, ids)).for("update");
    const versions = await tx
      .selectDistinctOn([salesPlanVersions.memberId], {
        memberId: salesPlanVersions.memberId,
        month: salesPlanVersions.effectiveMonth,
        rules: salesPlanVersions.rules,
      })
      .from(salesPlanVersions)
      .where(and(inArray(salesPlanVersions.memberId, ids), lte(salesPlanVersions.effectiveMonth, wanted.month)))
      .orderBy(salesPlanVersions.memberId, desc(salesPlanVersions.effectiveMonth));
    const inForce = new Map(versions.map((version) => [version.memberId, version]));
    const later = await laterPlanMonths(tx, ids, wanted.month);
    const found = new Map(members.map((member) => [member.id, member]));
    const isOwn = await ownRecordTest(tx, actorId);

    const people: TemplateEffect[] = [];
    for (const memberId of ids) {
      const member = found.get(memberId);
      if (!member) {
        people.push({ memberId, name: null, refused: "not_found", before: null, after: null, replaces: false, laterMonths: [], versionId: null });
        continue;
      }
      const current = inForce.get(memberId);
      const before = current ? payRulesSchema.parse(current.rules) : null;
      const refused = isOwn(member)
        ? "own_account"
        : planRefusal(member, { month: wanted.month, now, hasPlan: before !== null, payAccess: false });
      const versionId =
        refused || preview ? null : await writePlanVersion(tx, actorId, { memberId, month: wanted.month, rules: after, templateId: wanted.templateId });
      people.push({
        memberId,
        name: member.name,
        refused,
        before,
        after: refused ? before : after,
        replaces: !refused && current?.month === wanted.month && !isDeepStrictEqual(before, after),
        laterMonths: refused ? [] : (later.get(memberId) ?? []),
        versionId,
      });
    }
    return { people, revision: seen };
  });
}
