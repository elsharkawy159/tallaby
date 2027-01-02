import { Suspense, type ReactNode } from "react";
import { logServerError } from "@workspace/db/log";
import { pageCount, parseAdminListParams, pickEnum } from "@workspace/lib/admin";
import {
  listFreelancerRatingsAdmin,
  listFreelancerReports,
  listFreelancerReviews,
  listFreelancersAdmin,
  listTalentChatReports,
  listTalentJobsAdmin,
  getTalentNumbers,
  listTalentPauses,
  listTalentProjectsAdmin,
  listTalentReviews,
  ADMIN_JOB_VIEWS,
  ADMIN_PROJECT_VIEWS,
  TALENT_NUMBERS_DAYS,
  type AdminChatReport,
  type AdminTalentJob,
  type AdminTalentProject,
  type AdminTalentReview,
  type AdminFreelancerRating,
  type AdminFreelancerReport,
  type AdminFreelancerReview,
  type AdminFreelancerRow,
} from "@workspace/lib/admin/server";
import { listTalentCategories, talentSettings } from "@workspace/lib/freelancers/server";
import { cn } from "@workspace/ui/lib/utils";
import { contactUrl, freelancerImageUrl, freelancerPrice, ratingAverage, talentCategoryNames, type ServiceContent } from "@workspace/lib/freelancers";
import {
  AdminPage,
  AdminTable,
  EmptyState,
  FilterBar,
  LoadError,
  NameLink,
  NoAccess,
  PageSkeleton,
  Panel,
  PanelBody,
  Pill,
  ReviewCard,
  ReviewGrid,
  StatCard,
  StatGrid,
  StatGridSkeleton,
  StatusBadge,
  UrlTabs,
  ago,
  date,
  dateTime,
  number,
  pickTab,
  type AdminTableColumn,
  type ReviewFact,
} from "@/components/admin-ui";
import { checkAdminPermission } from "@/lib/auth/admin-auth";
import { AdminPager, buildHref } from "../_components/admin-pager";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { getTodoCounts } from "../todo/todo.server";
import { ReportedChat } from "./reported-chat.client";
import { LiftPause, PauseAction, RatingVisibility, RemoveJob, ResolveReport, ResumeAction, ReviewActions, TakeDownAction, TalentReviewActions, WorkVisibility } from "./freelancers.client";
import { CategoryEditor, SettingsForm } from "./talent-settings.client";
import { JOB_STATES, PROJECT_STATES, REFUSED_KINDS, SERVICE_STATES, TABS, TAB_LABELS, changedParts, isNewAccount, type FreelancersTab } from "./freelancers.lib";

export const metadata = pageMetadata("/freelancers");
export const instant = true;

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Freelancers on talent.tallaby.com (ROADMAP.md F-182, 0223): services to approve, people, ratings and reports. */
export default function FreelancersPage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title={menuPage("/freelancers").title}
      description="People who sell services to our sellers. A service shows on talent.tallaby.com and in the seller dashboard only after you approve it, and so does every later edit."
    >
      <Suspense fallback={<PageSkeleton />}>
        <FreelancersContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

const STATUSES = ["active", "paused"] as const;
const STARS = ["5", "4", "3", "2", "1"] as const;
const REPORT_VIEWS = ["open", "resolved"] as const;

/** URL params: `tab` (the services to review without it), `page`; `q` and `status` (freelancers), `stars` (ratings), `view` (reports and reported chats), `jobs` and `projects` (which ones, with `q`). */
async function FreelancersContent({ searchParams }: PageProps) {
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  const params = await searchParams;
  const tab = pickTab(typeof params.tab === "string" ? params.tab : undefined, TABS);
  const { q, page } = parseAdminListParams(params);
  const status = pickEnum(params.status, STATUSES);
  const stars = pickEnum(params.stars, STARS);
  const view = pickEnum(params.view, REPORT_VIEWS) ?? "open";
  const jobs = pickEnum(params.jobs, ADMIN_JOB_VIEWS) ?? "open";
  const projects = pickEnum(params.projects, ADMIN_PROJECT_VIEWS) ?? "open";
  const counts = await getTodoCounts();
  const waiting: Partial<Record<FreelancersTab, number>> = { review: counts.freelancer_service ?? 0, refused: counts.talent_review ?? 0, reports: counts.freelancer_report ?? 0, chats: counts.talent_chat_report ?? 0, ratings: counts.talent_review_report ?? 0 };
  return (
    <>
      <UrlTabs baseHref="/freelancers" active={tab} tabs={TABS.map((key) => ({ key, label: TAB_LABELS[key], count: waiting[key] }))} />
      {tab === "freelancers" && (
        <FilterBar
          search={{ placeholder: "Name, job, email or WhatsApp", param: "q" }}
          filters={[
            {
              id: "status",
              title: "Status",
              type: "select",
              options: [
                { value: "active", label: "Active" },
                { value: "paused", label: "Paused" },
              ],
            },
          ]}
        />
      )}
      {tab === "jobs" && (
        <FilterBar
          search={{ placeholder: "Title, text or client", param: "q" }}
          filters={[
            {
              id: "jobs",
              title: "Jobs",
              type: "select",
              defaultValue: "open",
              options: [
                { value: "open", label: "Open and paused" },
                { value: "ended", label: "Ended" },
                { value: "removed", label: "Removed" },
              ],
            },
          ]}
        />
      )}
      {tab === "projects" && (
        <FilterBar
          search={{ placeholder: "Title, client or freelancer", param: "q" }}
          filters={[
            {
              id: "projects",
              title: "Projects",
              type: "select",
              defaultValue: "open",
              options: [
                { value: "open", label: "Open" },
                { value: "completed", label: "Completed" },
                { value: "cancelled", label: "Cancelled" },
              ],
            },
          ]}
        />
      )}
      {tab === "ratings" && (
        <FilterBar filters={[{ id: "stars", title: "Stars", type: "select", options: STARS.map((value) => ({ value, label: value === "1" ? "1 star" : `${value} stars` })) }]} />
      )}
      {(tab === "reports" || tab === "chats") && (
        <FilterBar
          filters={[
            {
              id: "view",
              title: "Reports",
              type: "select",
              defaultValue: "open",
              options: [
                { value: "open", label: "Open" },
                { value: "resolved", label: "Resolved" },
              ],
            },
          ]}
        />
      )}
      <Suspense key={[tab, q, status, stars, view, jobs, projects, page].join("|")} fallback={tab === "numbers" ? <StatGridSkeleton cards={8} /> : <PageSkeleton />}>
        {tab === "review" && <ReviewList />}
        {tab === "refused" && <RefusedList />}
        {tab === "jobs" && <JobList q={q ?? ""} view={jobs} page={page} />}
        {tab === "projects" && <ProjectList q={q ?? ""} view={projects} page={page} />}
        {tab === "numbers" && <Numbers />}
        {tab === "freelancers" && <PeopleList q={q ?? ""} status={status} page={page} />}
        {tab === "ratings" && <RatingsList stars={stars} page={page} />}
        {tab === "reports" && <ReportsList view={view} />}
        {tab === "chats" && <ChatReports view={view} />}
        {tab === "categories" && <CategoryList />}
        {tab === "settings" && <Settings />}
      </Suspense>
    </>
  );
}

/** One tab's rows, or null after its failure is logged. */
async function load<T>(what: string, read: () => Promise<T>): Promise<T | null> {
  try {
    return await read();
  } catch (error) {
    logServerError("admin", `${what} failed`, {}, error);
    return null;
  }
}

function Empty({ title }: { title: string }) {
  return (
    <Panel>
      <EmptyState title={title} />
    </Panel>
  );
}

/* ── Shared pieces ─────────────────────────────────────────────────────── */

/** Pictures come from the public bucket at their uploaded size, so a click opens the whole one. */
function Picture({ path, alt = "", className }: { path: string; alt?: string; className: string }) {
  const src = freelancerImageUrl(path) ?? "";
  return (
    <a href={src} target="_blank" rel="noopener noreferrer" className="shrink-0" aria-label={alt || "Open the picture"}>
      {/* eslint-disable-next-line @next/next/no-img-element -- small admin thumbnail from the public bucket */}
      <img src={src} alt="" loading="lazy" className={cn("rounded-lg border object-cover", className)} />
    </a>
  );
}

function Person({ name, jobTitle, photoPath, children }: { name: string; jobTitle: string; photoPath: string | null; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      {photoPath ? (
        <Picture path={photoPath} alt={`Photo of ${name}`} className="size-12 rounded-full" />
      ) : (
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full border text-center text-[10px] font-normal text-muted-foreground">No photo</span>
      )}
      <div className="min-w-0">
        <NameLink name={name} />
        {jobTitle && (
          <span dir="auto" className="block truncate text-left text-xs font-normal text-muted-foreground" title={jobTitle}>
            {jobTitle}
          </span>
        )}
        {children && <div className="mt-1 flex flex-wrap gap-1">{children}</div>}
      </div>
    </div>
  );
}

const Text = ({ children }: { children: string }) => (
  <p className="text-left text-sm whitespace-pre-line [overflow-wrap:anywhere]" dir="auto">
    {children}
  </p>
);

/** The number opens a chat, so an admin can ask before deciding. */
const WhatsApp = ({ value }: { value: string }) => (
  <a className="text-primary-ink hover:underline" dir="ltr" href={contactUrl("whatsapp", value, "")} target="_blank" rel="noopener noreferrer">
    {value}
  </a>
);

const Email = ({ value }: { value: string }) => (
  <a className="text-primary-ink hover:underline" href={`mailto:${value}`}>
    {value}
  </a>
);

const average = (count: number, sum: number) => `${ratingAverage(count, sum) ?? "—"} from ${count} ${count === 1 ? "rating" : "ratings"}`;

/** Who the person is on Tallaby, and why sellers may not see them. */
function accountFacts(person: { email: string | null; whatsapp: string | null; seller: AdminFreelancerRow["seller"] }): ReviewFact[] {
  return [
    { label: "WhatsApp", value: person.whatsapp ? <WhatsApp value={person.whatsapp} /> : "Not added" },
    { label: "Login email", value: person.email ? <Email value={person.email} /> : "None" },
    ...(person.seller ? [{ label: "Also a seller", value: <NameLink href={`/sellers/${person.seller.id}`} name={person.seller.name || "Seller with no name"} /> }] : []),
  ];
}

const accountWarning = ({ suspended, closing }: { suspended: boolean; closing: boolean }) =>
  suspended ? "This account is suspended, so sellers don't see its services." : closing ? "This person asked to delete their account, so sellers don't see their services." : null;

/* ── To review ─────────────────────────────────────────────────────────── */

async function ReviewList() {
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  const [rows, categories] = await Promise.all([load("freelancer reviews", listFreelancerReviews), load("talent categories", () => listTalentCategories())]);
  const names = talentCategoryNames(categories ?? [], "en");
  if (!rows) return <LoadError message="The services could not be loaded." />;
  if (rows.length === 0) return <Empty title="No service is waiting for review." />;
  return (
    <ReviewGrid className="md:grid-cols-1 xl:grid-cols-2">
      {rows.map((row) => (
        <ServiceReview key={row.id} row={row} names={names} />
      ))}
    </ReviewGrid>
  );
}

function ServiceReview({ row, names }: { row: AdminFreelancerReview; /** Category names by key. */ names: Record<string, string> }) {
  const { freelancer, live, next } = row;
  const changed = changedParts(live, next);
  return (
    <ReviewCard
      title={
        <Person name={freelancer.name} jobTitle={freelancer.jobTitle} photoPath={freelancer.photoPath}>
          <Pill tone={live ? "primary" : "warning"}>{live ? "Edit of a live service" : "New service"}</Pill>
          {freelancer.paused && <Pill>Paused</Pill>}
        </Person>
      }
      subtitle={<span title={dateTime(row.since)}>Sent {ago(row.since)}</span>}
      facts={[
        { label: "Price from", value: row.priceFrom ? freelancerPrice(row.priceFrom, row.currency, "en") : "Not set" },
        ...accountFacts(freelancer),
        ...(freelancer.deletedRatings.length > 0
          ? [
              {
                label: "Deleted services",
                value: (
                  <ul>
                    {freelancer.deletedRatings.map((service, index) => (
                      <li key={index}>
                        <bdi>{service.title}</bdi>: {average(service.count, service.sum)}
                      </li>
                    ))}
                  </ul>
                ),
              },
            ]
          : []),
      ]}
      warning={accountWarning(freelancer)}
      actions={<ReviewActions serviceId={row.id} version={row.version} title={next.title} edit={live !== null} />}
    >
      {live ? (
        <>
          <p className="text-sm">
            <span className="text-muted-foreground">Changed: </span>
            {changed.length > 0 ? changed.join(", ") : "nothing"}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Version label="People see now" content={live} names={names} />
            <Version label="After the edit" content={next} names={names} highlight />
          </div>
        </>
      ) : (
        <Version content={next} names={names} />
      )}
    </ReviewCard>
  );
}

function Version({ label, content, names, highlight = false }: { label?: string; content: ServiceContent; names: Record<string, string>; highlight?: boolean }) {
  const pictures = [content.coverPath, ...content.galleryPaths].filter((path): path is string => path !== null);
  return (
    <div className={cn("min-w-0 space-y-2", label && "rounded-lg border p-3", highlight && "border-primary")}>
      {label && <p className="text-xs font-semibold text-muted-foreground">{label}</p>}
      <h3 dir="auto" className="text-left font-semibold [overflow-wrap:anywhere]">
        {content.title}
      </h3>
      <Pill>{names[content.category] ?? content.category}</Pill>
      {pictures.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {pictures.map((path) => (
            <Picture key={path} path={path} className="size-16" />
          ))}
        </div>
      )}
      <Text>{content.description}</Text>
      {content.faqs.map((faq, index) => (
        <div key={index} className="border-t pt-2">
          <p dir="auto" className="text-left text-sm font-semibold [overflow-wrap:anywhere]">
            {faq.q}
          </p>
          <Text>{faq.a}</Text>
        </div>
      ))}
    </div>
  );
}

/* ── Refused texts and jobs (F-189d, 0229) ─────────────────────────────── */

async function RefusedList() {
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  const [reviews, pauses] = await Promise.all([load("talent reviews", listTalentReviews), load("talent pauses", listTalentPauses)]);
  if (!reviews || !pauses) return <LoadError message="The refused texts could not be loaded." />;
  return (
    <>
      <p className="max-w-prose text-sm text-muted-foreground">
        The automatic check refuses phone numbers, emails, links, account names and blocked words. These authors say it was wrong. What passes the check is posted or sent without you.
      </p>
      {reviews.length === 0 ? (
        <Empty title="Nobody is waiting for a review." />
      ) : (
        <ReviewGrid className="md:grid-cols-1 xl:grid-cols-2">
          {reviews.map((row) => (
            <RefusedText key={row.id} row={row} />
          ))}
        </ReviewGrid>
      )}
      {pauses.length > 0 && (
        <Panel>
          <PanelBody>
            <Rows title="Paused for too many refused texts" none="">
              {pauses.map((pause) => (
                <li key={pause.userId} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <NameLink name={pause.name} />
                    <p className="text-xs text-muted-foreground">Until {dateTime(pause.until)}</p>
                    <p dir="auto" className="text-left text-xs text-muted-foreground [overflow-wrap:anywhere]">
                      {pause.matches.join(", ")}
                    </p>
                  </div>
                  <LiftPause userId={pause.userId} />
                </li>
              ))}
            </Rows>
          </PanelBody>
        </Panel>
      )}
    </>
  );
}

function RefusedText({ row }: { row: AdminTalentReview }) {
  return (
    <ReviewCard
      title={<NameLink name={row.jobTitle} />}
      subtitle={<span title={dateTime(row.since)}>Asked {ago(row.since)}</span>}
      aside={<Pill>{row.about === "job" ? "Job" : "Proposal"}</Pill>}
      facts={[
        { label: "From", value: <bdi>{row.name}</bdi> },
        {
          label: "Refused for",
          value: (
            <>
              {REFUSED_KINDS[row.kind]}: <bdi className="font-semibold">{row.match}</bdi>
            </>
          ),
        },
        ...(row.skills.length > 0 ? [{ label: "Skills", value: row.skills.join(", ") }] : []),
        ...(row.milestones.length > 0 ? [{ label: "Steps", value: <bdi>{row.milestones.map((step) => step.title).join(", ")}</bdi> }] : []),
      ]}
      actions={<TalentReviewActions reviewId={row.id} about={row.about} title={row.jobTitle} />}
    >
      <Text>{row.text}</Text>
    </ReviewCard>
  );
}

const JOB_COLUMNS: AdminTableColumn[] = [
  { id: "job", header: "Job" },
  { id: "client", header: "Client" },
  { id: "proposals", header: "Proposals" },
  { id: "until", header: "Apply by" },
  { id: "action", header: "Action" },
];

async function JobList({ q, view, page }: { q: string; view: (typeof ADMIN_JOB_VIEWS)[number]; page: number }) {
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  const data = await load("talent jobs", () => listTalentJobsAdmin({ q, view, page }));
  if (!data) return <LoadError message="The jobs could not be loaded." />;
  if (data.rows.length === 0) return <Empty title={page > 1 ? "Nothing on this page." : q ? "No job matches." : "No jobs here."} />;
  return (
    <Panel>
      <PanelBody className="px-2 pt-2 sm:px-2">
        <AdminTable columns={JOB_COLUMNS} rows={data.rows.map((row) => ({ id: row.id, cells: jobCells(row) }))} />
        <AdminPager page={page} pages={pageCount(data.total)} href={(to) => buildHref("/freelancers", { tab: "jobs", q, jobs: view === "open" ? null : view, page: to > 1 ? to : null })} />
      </PanelBody>
    </Panel>
  );
}

function jobCells(row: AdminTalentJob) {
  const state = JOB_STATES[row.status];
  const open = row.status === "open" || row.status === "paused";
  return {
    job: (
      <div className="min-w-0 sm:max-w-[360px]">
        <NameLink name={row.title} />
        <div className="mt-0.5 flex flex-wrap items-center gap-1">
          <Pill tone={state.tone}>{state.label}</Pill>
          {open && row.ended && <Pill>Last day passed</Pill>}
        </div>
        <details className="mt-1 text-sm">
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Read it</summary>
          <Text>{row.description}</Text>
        </details>
        {row.adminReason && (
          <p className="text-xs text-muted-foreground">
            Reason: <bdi>{row.adminReason}</bdi>
          </p>
        )}
      </div>
    ),
    client: <bdi>{row.client ?? "Someone who left"}</bdi>,
    proposals: number(row.proposals),
    until: <span className="whitespace-nowrap">{date(row.applyUntil)}</span>,
    action: open ? <RemoveJob jobId={row.id} title={row.title} /> : null,
  };
}

/* ── Projects and numbers (F-189g) ─────────────────────────────────────── */

const PROJECT_COLUMNS: AdminTableColumn[] = [
  { id: "project", header: "Project" },
  { id: "client", header: "Client" },
  { id: "freelancer", header: "Freelancer" },
  { id: "price", header: "Agreed price" },
  { id: "due", header: "Delivery date" },
  { id: "updated", header: "Last change" },
];

async function ProjectList({ q, view, page }: { q: string; view: (typeof ADMIN_PROJECT_VIEWS)[number]; page: number }) {
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  const data = await load("talent projects", () => listTalentProjectsAdmin({ q, view, page }));
  if (!data) return <LoadError message="The projects could not be loaded." />;
  return (
    <>
      <p className="max-w-prose text-sm text-muted-foreground">
        Work agreed on talent.tallaby.com. People pay each other directly, so nothing here says whether a price was paid. Their notes and files are private.
      </p>
      {data.rows.length === 0 ? (
        <Empty title={page > 1 ? "Nothing on this page." : q ? "No project matches." : "No projects here."} />
      ) : (
        <Panel>
          <PanelBody className="px-2 pt-2 sm:px-2">
            <AdminTable columns={PROJECT_COLUMNS} rows={data.rows.map((row) => ({ id: row.id, cells: projectCells(row) }))} />
            <AdminPager page={page} pages={pageCount(data.total)} href={(to) => buildHref("/freelancers", { tab: "projects", q, projects: view === "open" ? null : view, page: to > 1 ? to : null })} />
          </PanelBody>
        </Panel>
      )}
    </>
  );
}

function projectCells(row: AdminTalentProject) {
  const state = PROJECT_STATES[row.status];
  return {
    project: (
      <div className="min-w-0 sm:max-w-[320px]">
        <NameLink name={row.title} />
        <div className="mt-0.5 flex flex-wrap items-center gap-1">
          <Pill tone={state.tone}>{state.label}</Pill>
          {row.late && <Pill tone="danger">Late</Pill>}
          <Pill>{row.from === "job" ? "From a job" : "From a quote"}</Pill>
        </div>
      </div>
    ),
    client: <bdi>{row.client ?? "Someone who left"}</bdi>,
    freelancer: <bdi>{row.freelancer ?? "Someone who left"}</bdi>,
    price: <span className="whitespace-nowrap">{freelancerPrice(row.price, row.currency, "en")}</span>,
    due: <span className="whitespace-nowrap">{date(row.dueOn)}</span>,
    updated: (
      <span className="whitespace-nowrap" title={dateTime(row.updatedAt)}>
        {ago(row.updatedAt)}
      </span>
    ),
  };
}

async function Numbers() {
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  const data = await load("talent numbers", getTalentNumbers);
  if (!data) return <LoadError message="The numbers could not be loaded." />;
  const { now, counts } = data;
  const card = (label: string, key: keyof typeof counts, href?: string) => (
    <StatCard key={key} label={label} value={counts[key].total} hint={`${number(counts[key].recent)} in the last ${TALENT_NUMBERS_DAYS} days`} href={href} />
  );
  return (
    <>
      <NumberGroup title="Now">
        <StatCard label="Live services" value={now.liveServices} />
        <StatCard label="Open jobs" value={now.openJobs} href="/freelancers?tab=jobs" />
        <StatCard label="Open projects" value={now.openProjects} href="/freelancers?tab=projects" />
      </NumberGroup>
      <NumberGroup title="People">
        {card("Freelancers", "freelancers", "/freelancers?tab=freelancers")}
        {card("Clients", "clients")}
        {card("Conversations", "conversations")}
        {card("Contacts from the seller dashboard", "contacts")}
      </NumberGroup>
      <NumberGroup title="Jobs and services">
        {card("Jobs posted", "jobs")}
        {card("Proposals sent", "proposals")}
        {card("Proposals accepted", "acceptedProposals")}
        {card("Service requests", "requests")}
        {card("Quotes sent", "quotes")}
        {card("Quotes accepted", "acceptedQuotes")}
      </NumberGroup>
      <NumberGroup title="Work">
        {card("Projects started", "projects")}
        {card("Projects completed", "completedProjects", "/freelancers?tab=projects&projects=completed")}
        {card("Reviews", "reviews", "/freelancers?tab=ratings")}
        {card("Texts refused by the check", "refusedTexts", "/freelancers?tab=refused")}
      </NumberGroup>
    </>
  );
}

function NumberGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold">{title}</h2>
      <StatGrid>{children}</StatGrid>
    </section>
  );
}

/* ── Freelancers ───────────────────────────────────────────────────────── */

async function PeopleList({ q, status, page }: { q: string; status: (typeof STATUSES)[number] | null; page: number }) {
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  const data = await load("freelancer list", () => listFreelancersAdmin({ q, status: status ?? "all", page }));
  if (!data) return <LoadError message="The freelancers could not be loaded." />;
  if (data.rows.length === 0) return <Empty title={page > 1 ? "Nothing on this page." : q || status ? "No freelancer matches." : "No freelancers yet."} />;
  return (
    <>
      <p className="text-sm text-muted-foreground">
        {number(data.total)} {data.total === 1 ? "freelancer" : "freelancers"}
      </p>
      <ReviewGrid className="md:grid-cols-1 xl:grid-cols-2">
        {data.rows.map((row) => (
          <FreelancerCard key={row.id} row={row} />
        ))}
      </ReviewGrid>
      <AdminPager page={page} pages={pageCount(data.total)} href={(to) => buildHref("/freelancers", { tab: "freelancers", q, status, page: to > 1 ? to : null })} />
    </>
  );
}

function FreelancerCard({ row }: { row: AdminFreelancerRow }) {
  const byAdmin = row.pausedBy === "admin";
  return (
    <ReviewCard
      title={
        <Person name={row.name} jobTitle={row.jobTitle} photoPath={row.photoPath}>
          <StatusBadge kind="request" status={row.status} />
          {row.status === "paused" && <Pill>{byAdmin ? "By an admin" : "By the freelancer"}</Pill>}
          {row.openReports > 0 && (
            <Pill tone="danger">
              {row.openReports} open {row.openReports === 1 ? "report" : "reports"}
            </Pill>
          )}
        </Person>
      }
      facts={[
        ...accountFacts(row),
        ...(row.phone ? [{ label: "Phone", value: <span dir="ltr">{row.phone}</span> }] : []),
        ...(row.telegram ? [{ label: "Telegram", value: <span dir="ltr">@{row.telegram}</span> }] : []),
        ...(row.contactEmail && row.contactEmail !== row.email ? [{ label: "Contact email", value: <Email value={row.contactEmail} /> }] : []),
        ...(row.skills.length > 0 ? [{ label: "Skills", value: row.skills.join(", ") }] : []),
        ...(byAdmin && row.pauseReason ? [{ label: "Pause reason", value: row.pauseReason }] : []),
        { label: "Joined", value: dateTime(row.createdAt) },
      ]}
      warning={accountWarning(row)}
      actions={byAdmin ? <ResumeAction userId={row.id} /> : <PauseAction userId={row.id} name={row.name} />}
    >
      {row.bio && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">About</summary>
          <div className="mt-1">
            <Text>{row.bio}</Text>
          </div>
        </details>
      )}
      <Rows title="Services" none="No services yet.">
        {row.services.map((service) => {
          const state = SERVICE_STATES[service.state];
          return (
            <li key={service.id} className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <NameLink name={service.title} />
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Pill tone={state.tone}>{state.label}</Pill>
                  {service.ratingCount > 0 && average(service.ratingCount, service.ratingSum)}
                </div>
              </div>
              {state.approved && <TakeDownAction serviceId={service.id} title={service.title} />}
            </li>
          );
        })}
      </Rows>
      <Rows title="Portfolio" none="No works yet.">
        {row.works.map((work) => (
          <li key={work.id} className="flex items-center gap-3">
            <Picture path={work.coverPath} alt={`Picture of ${work.title}`} className={cn("size-12", work.hidden && "opacity-40")} />
            <div className="min-w-0 flex-1">
              <NameLink name={work.title} />
              {work.link && (
                <a className="block truncate text-xs text-primary-ink hover:underline" dir="ltr" title={work.link} href={work.link} target="_blank" rel="noopener noreferrer nofollow">
                  {work.link}
                </a>
              )}
            </div>
            {work.hidden && <Pill>Hidden</Pill>}
            <WorkVisibility workId={work.id} hidden={work.hidden} />
          </li>
        ))}
      </Rows>
    </ReviewCard>
  );
}

function Rows({ title, none, children }: { title: string; none: string; children: ReactNode[] }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold text-muted-foreground">{title}</h3>
      {children.length > 0 ? <ul className="space-y-3 text-sm">{children}</ul> : <p className="text-sm text-muted-foreground">{none}</p>}
    </section>
  );
}

/* ── Ratings ───────────────────────────────────────────────────────────── */

const RATING_COLUMNS: AdminTableColumn[] = [
  { id: "rating", header: "Rating" },
  { id: "service", header: "Project or service" },
  { id: "from", header: "From" },
  { id: "date", header: "Date" },
  { id: "action", header: "Action" },
];

async function RatingsList({ stars, page }: { stars: (typeof STARS)[number] | null; page: number }) {
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  const data = await load("freelancer ratings", () => listFreelancerRatingsAdmin({ stars: stars ? Number(stars) : null, page }));
  if (!data) return <LoadError message="The ratings could not be loaded." />;
  if (data.rows.length === 0) return <Empty title={page > 1 ? "Nothing on this page." : stars ? "No rating has this many stars." : "No ratings yet."} />;
  return (
    <Panel>
      <PanelBody className="px-2 pt-2 sm:px-2">
        <AdminTable columns={RATING_COLUMNS} rows={data.rows.map((row) => ({ id: row.id, cells: ratingCells(row) }))} />
        <AdminPager page={page} pages={pageCount(data.total)} href={(to) => buildHref("/freelancers", { tab: "ratings", stars, page: to > 1 ? to : null })} />
      </PanelBody>
    </Panel>
  );
}

function ratingCells(row: AdminFreelancerRating) {
  const hidden = row.hiddenAt !== null;
  return {
    rating: (
      <div className="min-w-0 sm:max-w-[320px]">
        <div className="flex flex-wrap items-center gap-2 font-semibold">
          {row.stars === 1 ? "1 star" : `${row.stars} stars`}
          {hidden && <Pill>Hidden</Pill>}
          {row.report && <Pill tone="warning">Reported</Pill>}
        </div>
        {row.comment && <Text>{row.comment}</Text>}
        {row.reply && (
          <p className="text-xs text-muted-foreground">
            Reply: <bdi>{row.reply}</bdi>
          </p>
        )}
        {row.report && (
          <p className="text-xs text-muted-foreground">
            Reported because: <bdi>{row.report}</bdi>
          </p>
        )}
        {hidden && row.hiddenReason && (
          <p className="text-xs text-muted-foreground">
            Hidden because: <bdi>{row.hiddenReason}</bdi>
          </p>
        )}
      </div>
    ),
    service: (
      <div className="min-w-0 sm:max-w-[220px]">
        <NameLink name={row.about ?? "Deleted project"} />
        <NameLink name={row.freelancer.name} className="text-xs text-muted-foreground" />
      </div>
    ),
    from: (
      <div className="min-w-0 sm:max-w-[220px]">
        {row.seller ? <NameLink href={`/sellers/${row.seller.id}`} name={row.from ?? (row.seller.name || "Seller with no name")} /> : <span>{row.from ?? "Deleted account"}</span>}
        {row.seller && (
          <span className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
            Joined {date(row.seller.since)}, {number(row.seller.orders)} {row.seller.orders === 1 ? "order" : "orders"}
            {isNewAccount(row.seller.since) && <Pill tone="warning">New account</Pill>}
          </span>
        )}
      </div>
    ),
    date: <span className="whitespace-nowrap">{dateTime(row.createdAt)}</span>,
    action: <RatingVisibility ratingId={row.id} hidden={hidden} reported={row.report !== null} />,
  };
}

/* ── Reports ───────────────────────────────────────────────────────────── */

async function ReportsList({ view }: { view: (typeof REPORT_VIEWS)[number] }) {
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  const rows = await load("freelancer reports", () => listFreelancerReports(view));
  if (!rows) return <LoadError message="The reports could not be loaded." />;
  if (rows.length === 0) return <Empty title={view === "open" ? "No open reports." : "No report was resolved yet."} />;
  return (
    <ReviewGrid>
      {rows.map((row) => (
        <ReportCard key={row.id} row={row} />
      ))}
    </ReviewGrid>
  );
}

function ReportCard({ row }: { row: AdminFreelancerReport }) {
  const { freelancer } = row;
  const byAdmin = freelancer.pausedBy === "admin";
  return (
    <ReviewCard
      title={<NameLink name={freelancer.name} />}
      subtitle={row.resolvedAt ? `Resolved ${dateTime(row.resolvedAt)}` : `Reported ${dateTime(row.createdAt)}`}
      aside={freelancer.deleted ? <Pill>Deleted profile</Pill> : <StatusBadge kind="request" status={freelancer.status} />}
      facts={[
        ...(row.service ? [{ label: "Service", value: row.service.title }] : []),
        { label: "Reported by", value: <NameLink href={`/sellers/${row.seller.id}`} name={row.seller.name || "Seller with no name"} /> },
      ]}
      actions={
        row.resolvedAt ? undefined : (
          <>
            <ResolveReport reportId={row.id} />
            {!byAdmin && <PauseAction userId={freelancer.id} name={freelancer.name} label="Pause this freelancer" />}
          </>
        )
      }
    >
      <Text>{row.reason}</Text>
    </ReviewCard>
  );
}

async function ChatReports({ view }: { view: (typeof REPORT_VIEWS)[number] }) {
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  const rows = await load("reported chats", () => listTalentChatReports(view));
  if (!rows) return <LoadError message="The reported chats could not be loaded." />;
  return (
    <>
      <p className="max-w-prose text-sm text-muted-foreground">Conversations are private. You can open one only while a report about it is open, and each opening is written to the audit log.</p>
      {rows.length === 0 ? (
        <Empty title={view === "open" ? "No open reports." : "No report was resolved yet."} />
      ) : (
        <ReviewGrid>
          {rows.map((row) => (
            <ChatReport key={row.id} row={row} />
          ))}
        </ReviewGrid>
      )}
    </>
  );
}

function ChatReport({ row }: { row: AdminChatReport }) {
  return (
    <ReviewCard
      title={<NameLink name={row.about} />}
      subtitle={row.resolvedAt ? `Resolved ${dateTime(row.resolvedAt)}` : `Reported ${dateTime(row.createdAt)}`}
      aside={row.stopped ? <Pill tone="danger">Stopped</Pill> : <Pill>{row.freelancer ? "Freelancer" : "Client"}</Pill>}
      facts={[
        { label: "Reported by", value: <NameLink name={row.reporter} /> },
        { label: "Messages", value: number(row.messages) },
      ]}
      actions={row.resolvedAt ? undefined : <ReportedChat reportId={row.id} name={row.about} stopped={row.stopped} />}
    >
      <Text>{row.reason}</Text>
    </ReviewCard>
  );
}

/* ── Categories and settings (F-189b, 0227) ────────────────────────────── */

async function CategoryList() {
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  const categories = await load("talent categories", () => listTalentCategories());
  if (!categories) return <LoadError message="The categories could not be loaded." />;
  const main = categories.filter((category) => category.parentKey === null);
  return (
    <Panel>
      <PanelBody className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-prose text-sm text-muted-foreground">Freelancers pick one for each service. A category that is off can&apos;t be picked, but services that have it keep it. Its page address never changes.</p>
          <CategoryEditor category={null} parents={main} nextPosition={Math.max(0, ...categories.map((category) => category.position)) + 1} />
        </div>
        <ul className="divide-y">
          {categories.map((category) => (
            <li key={category.key} className={cn("flex items-center justify-between gap-3 py-3", category.parentKey && "ps-6")}>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 font-semibold">
                  {category.nameEn}
                  <bdi className="font-normal text-muted-foreground">{category.nameAr}</bdi>
                  {!category.isActive && <Pill>Off</Pill>}
                </div>
                <span className="text-xs text-muted-foreground">/categories/{category.slug}</span>
              </div>
              <CategoryEditor category={category} parents={main.filter((one) => one.key !== category.key)} nextPosition={category.position} />
            </li>
          ))}
        </ul>
      </PanelBody>
    </Panel>
  );
}

async function Settings() {
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  const settings = await load("talent settings", () => talentSettings());
  if (!settings) return <LoadError message="The settings could not be loaded." />;
  return (
    <Panel>
      <PanelBody>
        <SettingsForm key={JSON.stringify(settings)} limits={settings} blockedWords={settings.blockedWords.join("\n")} />
      </PanelBody>
    </Panel>
  );
}
