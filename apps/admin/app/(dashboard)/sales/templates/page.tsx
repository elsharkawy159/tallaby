import { Suspense } from "react";
import Link from "next/link";
import { Button } from "@workspace/ui/components/button";
import { AdminPage, AdminTable, EmptyState, NameLink, PageSkeleton, Panel, PanelBody, Pill, type AdminTableColumn } from "@/components/admin-ui";
import { menuPage, pageMetadata } from "../../_components/layout/sidebar.config";
import { SalesAction, salesContent } from "../_components/sales-content";
import { loadTemplates, type TemplatesPage } from "../_lib/sales-pages.server";
import { egp } from "../_lib/sales-form.lib";
import { COPY, ROLE_LABELS, TYPE_LABELS } from "../_lib/sales.copy";

export const metadata = pageMetadata("/sales/templates");
export const instant = true;

const PATH = "/sales/templates";
const text = COPY.templates;

export default function SalesTemplatesPage({ searchParams }: { searchParams: Promise<{ archived?: string }> }) {
  return (
    <AdminPage
      title={menuPage("/sales/templates").title}
      description={text.intro}
      actions={<SalesAction href={`${PATH}/new`} label={text.add} />}
    >
      <Suspense fallback={<PageSkeleton />}>
        <TemplatesContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

/** `?archived=1` adds the ones put away. */
async function TemplatesContent({ searchParams }: { searchParams: Promise<{ archived?: string }> }) {
  const archived = (await searchParams).archived === "1";
  return salesContent(
    "templates",
    (actorId) => loadTemplates(actorId, archived),
    (page) => (
      <>
        <Panel>
          <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
            <TemplatesTable page={page} />
          </PanelBody>
        </Panel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button asChild size="sm" variant="outline">
            <Link href={archived ? PATH : `${PATH}?archived=1`}>{archived ? text.hideArchived : text.showArchived}</Link>
          </Button>
          {!page.pay && <p className="text-[13px] text-muted-foreground">{COPY.payHidden}</p>}
        </div>
      </>
    ),
  );
}

function TemplatesTable({ page }: { page: TemplatesPage }) {
  if (page.templates.length === 0) return <EmptyState title={text.empty} hint={text.emptyHint} />;
  const columns: AdminTableColumn[] = [
    { id: "name", header: text.columns.name },
    { id: "work", header: text.columns.work },
    { id: "targets", header: text.columns.targets },
    { id: "bonus", header: text.columns.bonus, align: "end" },
    ...(page.pay ? [{ id: "salary", header: text.columns.salary, align: "end" as const }] : []),
  ];
  return (
    <AdminTable
      columns={columns}
      rows={page.templates.map((template) => ({
        id: template.id,
        cells: {
          name: (
            <span className="flex flex-wrap items-center gap-1.5">
              <NameLink href={`${PATH}/${template.id}`} name={template.name} />
              {template.archived && <Pill>{text.archived}</Pill>}
            </span>
          ),
          work: `${ROLE_LABELS[template.role]}, ${TYPE_LABELS[template.employmentType].toLowerCase()}, ${COPY.people.hours(template.hoursPerDay)}`,
          targets: template.rules.kpis.map((kpi) => COPY.plan.summary(kpi.target, kpi.key)).join(", "),
          bonus: COPY.plan.bonusOf(egp(template.rules.maxBonus)),
          ...(page.pay && { salary: template.pay?.salary == null ? COPY.notSet : egp(template.pay.salary) }),
        },
      }))}
    />
  );
}
