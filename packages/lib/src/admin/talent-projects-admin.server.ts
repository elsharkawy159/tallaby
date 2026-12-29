import type { SQL } from "drizzle-orm";
import { and, count, db, desc, eq, freelancers, freelancerServices, sql, talentClients, talentJobs, talentProjects } from "@workspace/db";
import type { FreelancerCurrency } from "../freelancers";
import type { ProjectStatus } from "../freelancers/deals.lib";
import { talentToday } from "../freelancers/jobs.lib";
import { visibleJob } from "../freelancers/jobs.server";
import { visibleService } from "../freelancers/seller.server";
import { escapeLikePattern } from "../souq/souq-search.lib";
import { ADMIN_LIST_PAGE_SIZE } from "./saas.lib";

/**
 * Admin › Freelancers › Projects and Numbers (ROADMAP.md F-189g). Reads only.
 * A project's notes and files are private to its two people, like their chat,
 * so nothing here reads them.
 */

export const ADMIN_PROJECT_VIEWS = ["open", "completed", "cancelled"] as const;
export type AdminProjectView = (typeof ADMIN_PROJECT_VIEWS)[number];
export type AdminTalentProject = {
  id: string;
  title: string;
  /** Null for someone who left. */
  client: string | null;
  freelancer: string | null;
  from: "job" | "quote";
  price: string;
  currency: FreelancerCurrency;
  status: ProjectStatus;
  dueOn: string;
  /** Not delivered, and the agreed day passed. */
  late: boolean;
  createdAt: string;
  updatedAt: string;
};

const OPEN = sql`${talentProjects.status} NOT IN ('completed', 'cancelled')`;
const NOT_DELIVERED: readonly ProjectStatus[] = ["pending", "in_progress", "revision_requested"];

/** The last changed first. */
export async function listTalentProjectsAdmin(filters: { q: string; view: AdminProjectView; page: number }): Promise<{ rows: AdminTalentProject[]; total: number }> {
  const view: Record<AdminProjectView, SQL> = {
    open: OPEN,
    completed: sql`${talentProjects.status} = 'completed'`,
    cancelled: sql`${talentProjects.status} = 'cancelled'`,
  };
  const q = filters.q.trim();
  const like = `%${escapeLikePattern(q)}%`;
  const where = and(view[filters.view], q ? sql`(${talentProjects.title} ILIKE ${like} OR ${talentClients.displayName} ILIKE ${like} OR ${freelancers.displayName} ILIKE ${like})` : undefined);
  const [rows, [total]] = await Promise.all([
    db
      .select({ project: talentProjects, client: talentClients.displayName, freelancer: freelancers.displayName })
      .from(talentProjects)
      .innerJoin(freelancers, eq(freelancers.userId, talentProjects.freelancerId))
      .leftJoin(talentClients, eq(talentClients.userId, talentProjects.clientId))
      .where(where)
      .orderBy(desc(talentProjects.updatedAt), talentProjects.id)
      .limit(ADMIN_LIST_PAGE_SIZE)
      .offset((filters.page - 1) * ADMIN_LIST_PAGE_SIZE),
    db
      .select({ total: count() })
      .from(talentProjects)
      .innerJoin(freelancers, eq(freelancers.userId, talentProjects.freelancerId))
      .leftJoin(talentClients, eq(talentClients.userId, talentProjects.clientId))
      .where(where),
  ]);
  const today = talentToday();
  return {
    rows: rows.map(({ project, client, freelancer }) => {
      const status = project.status as ProjectStatus;
      return {
        id: project.id,
        title: project.title,
        client: client || null,
        freelancer: freelancer || null,
        from: project.jobId || project.proposalId ? "job" : "quote",
        price: project.price,
        currency: project.currency as FreelancerCurrency,
        status,
        dueOn: project.dueOn,
        late: NOT_DELIVERED.includes(status) && project.dueOn < today,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
      };
    }),
    total: total?.total ?? 0,
  };
}

export const TALENT_NUMBERS_DAYS = 30;
/** Everything so far, and in the last 30 days. */
export type TalentCount = { total: number; recent: number };
export type TalentNumbers = {
  now: { liveServices: number; openJobs: number; openProjects: number };
  counts: Record<"freelancers" | "clients" | "contacts" | "conversations" | "jobs" | "proposals" | "acceptedProposals" | "requests" | "quotes" | "acceptedQuotes" | "projects" | "completedProjects" | "reviews" | "refusedTexts", TalentCount>;
};

/** How the marketplace is doing. Counts of things, never of money: Tallaby takes no payment there. */
export async function getTalentNumbers(): Promise<TalentNumbers> {
  const since = sql.raw(`now() - interval '${TALENT_NUMBERS_DAYS} days'`);
  /** `at` is when it happened; a row without it hasn't. Table and column names are fixed here, never input. */
  const of = (from: string, at: string) => sql`(SELECT jsonb_build_object('total', count(${sql.raw(at)}), 'recent', count(*) FILTER (WHERE ${sql.raw(at)} >= ${since})) FROM ${sql.raw(from)})`;
  const [[row], [services], [jobs], openProjects] = await Promise.all([
    db.execute<Pick<TalentNumbers, "counts">>(sql`
    SELECT
      jsonb_build_object(
        'freelancers', ${of("freelancers WHERE deleted_at IS NULL", "created_at")},
        'clients', ${of("talent_clients", "created_at")},
        'contacts', ${of("freelancer_events WHERE kind = 'contact'", "created_at")},
        'conversations', ${of("talent_conversations", "created_at")},
        'jobs', ${of("talent_jobs", "opened_at")},
        'proposals', ${of("talent_proposals", "submitted_at")},
        'acceptedProposals', ${of("talent_projects WHERE proposal_id IS NOT NULL", "created_at")},
        'requests', ${of("talent_service_requests", "created_at")},
        'quotes', ${of("talent_quotes", "created_at")},
        'acceptedQuotes', ${of("talent_projects WHERE quote_id IS NOT NULL", "created_at")},
        'projects', ${of("talent_projects", "created_at")},
        'completedProjects', ${of("talent_projects WHERE status = 'completed'", "completed_at")},
        'reviews', ${of("freelancer_ratings", "created_at")},
        'refusedTexts', ${of("talent_blocked_texts", "created_at")}
      ) AS counts`),
    db.select({ live: count() }).from(freelancerServices).innerJoin(freelancers, eq(freelancers.userId, freelancerServices.freelancerId)).where(visibleService),
    db.select({ open: count() }).from(talentJobs).innerJoin(talentClients, eq(talentClients.userId, talentJobs.clientId)).where(visibleJob),
    db.$count(talentProjects, OPEN),
  ]);
  return { now: { liveServices: services!.live, openJobs: jobs!.open, openProjects }, counts: row!.counts };
}
