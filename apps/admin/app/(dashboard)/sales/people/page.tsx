import { Suspense } from "react";
import Link from "next/link";
import { Button } from "@workspace/ui/components/button";
import type { SalesMemberStatus } from "@workspace/lib/sales/server";
import type { SalesRole } from "@workspace/lib/sales";
import {
  AdminPage,
  AdminTable,
  EmptyState,
  FilterBar,
  NameLink,
  PageSkeleton,
  Panel,
  PanelBody,
  Pill,
  StatusBadge,
  date,
  statusMeta,
  type AdminTableColumn,
} from "@/components/admin-ui";
import { AdminPager, buildHref } from "../../_components/admin-pager";
import { menuPage, pageMetadata } from "../../_components/layout/sidebar.config";
import { SalesAction, salesContent } from "../_components/sales-content";
import { loadPeople, type PeoplePage } from "../_lib/sales-pages.server";
import { COPY, ROLE_LABELS, TYPE_LABELS } from "../_lib/sales.copy";

export const metadata = pageMetadata("/sales/people");
export const instant = true;

const PATH = "/sales/people";
const text = COPY.people;
const STATUSES: SalesMemberStatus[] = ["invited", "active", "paused", "ended"];
const ROLES = Object.keys(ROLE_LABELS) as SalesRole[];

type Search = { search?: string; role?: string; status?: string; manager?: string; page?: string };

export default function SalesPeoplePage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <AdminPage
      title={menuPage("/sales/people").title}
      description={text.intro}
      actions={<SalesAction href="/sales/people/new" label={text.add} />}
    >
      <Suspense fallback={<PageSkeleton />}>
        <PeopleContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() || null;
const known = <T extends string>(value: string | null, all: readonly T[]) => all.find((item) => item === value) ?? null;

/** URL params: `search`, `role`, `status`, `manager` (an id or `none`), `page`. */
async function PeopleContent({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const filter = {
    q: one(params.search),
    role: known(one(params.role), ROLES),
    status: known(one(params.status), STATUSES),
    manager: one(params.manager),
    page: Math.max(1, Math.trunc(Number(one(params.page))) || 1),
  };
  return salesContent(
    "people",
    (actorId) => loadPeople(actorId, filter),
    (page) => (
      <>
        <FilterBar
          search={{ placeholder: text.search }}
          filters={[
            { type: "select", id: "role", title: text.columns.role, allLabel: text.allRoles, options: ROLES.map((value) => ({ value, label: ROLE_LABELS[value] })) },
            {
              type: "select",
              id: "status",
              title: text.columns.status,
              allLabel: text.allStatuses,
              options: STATUSES.map((value) => ({ value, label: statusMeta("salesMember", value).label })),
            },
            {
              type: "select",
              id: "manager",
              title: text.columns.manager,
              allLabel: text.allManagers,
              options: [{ value: "none", label: text.noManager }, ...page.managers.map((manager) => ({ value: manager.id, label: manager.name }))],
            },
          ]}
        />
        <Panel>
          <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
            <PeopleTable page={page} used={(["q", "role", "status", "manager"] as const).filter((key) => filter[key] !== null)} />
            <AdminPager
              page={page.page}
              pages={page.pages}
              href={(next) => buildHref(PATH, { search: filter.q, role: filter.role, status: filter.status, manager: filter.manager, page: next })}
            />
          </PanelBody>
        </Panel>
      </>
    ),
  );
}

const COLUMNS: AdminTableColumn[] = [
  { id: "person", header: text.columns.person },
  { id: "role", header: text.columns.role },
  { id: "status", header: text.columns.status },
  { id: "manager", header: text.columns.manager },
  { id: "work", header: text.columns.work },
  { id: "joined", header: text.columns.joined },
];

function PeopleTable({ page, used }: { page: PeoplePage; used: (keyof typeof text.filterNames)[] }) {
  if (page.people.length === 0) {
    return used.length > 0 ? (
      <EmptyState
        title={text.noMatch}
        hint={text.noMatchHint(used.map((key) => text.filterNames[key]))}
        action={
          <Button asChild size="sm" variant="outline">
            <Link href={PATH}>{text.clear}</Link>
          </Button>
        }
      />
    ) : (
      <EmptyState title={text.empty} hint={text.emptyHint} />
    );
  }
  return (
    <AdminTable
      columns={COLUMNS}
      rows={page.people.map((person) => ({
        id: person.id,
        cells: {
          person: (
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <NameLink href={`${PATH}/${person.id}`} name={person.name} />
                {person.isOwn && <Pill tone="primary">{text.you}</Pill>}
              </div>
              <bdi className="block text-xs font-normal text-muted-foreground">{person.email}</bdi>
            </div>
          ),
          role: ROLE_LABELS[person.role],
          status: (
            <div className="flex flex-wrap items-center gap-1">
              <StatusBadge kind="salesMember" status={person.status} />
              {person.loginDeleted && person.status !== "ended" && <Pill tone="danger">{text.loginDeleted}</Pill>}
              {!person.hasPlan && person.status !== "ended" && <Pill>{text.noPlan}</Pill>}
            </div>
          ),
          manager: person.managerName ? <bdi>{person.managerName}</bdi> : COPY.none,
          work: `${TYPE_LABELS[person.employmentType]}, ${text.hours(person.hoursPerDay)}`,
          joined: date(person.joinedOn),
        },
      }))}
    />
  );
}
