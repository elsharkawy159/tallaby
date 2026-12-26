import { Suspense } from "react";
import {
  AdminPage,
  AdminTable,
  EmptyState,
  LastChange,
  LoadError,
  NameLink,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  StatCard,
  StatGrid,
  dateTime,
  number,
  type AdminTableColumn,
} from "@/components/admin-ui";
import { lastSettingChange } from "../_lib/last-change.server";
import { orderHref } from "../_components/entity/entity-href.lib";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { OutboxSwitchButton, RetryJobButton } from "./system.client";
import { loadJobs } from "./system.data";
import { JOB_LABELS, jobsState } from "./system.lib";

export const metadata = pageMetadata("/system");
export const instant = true;

/** Admin › Health (docs/ops/jobs-runbook.md): what happens after an order, and what went wrong. Never cached. */
export default function SystemPage() {
  return (
    <AdminPage title={menuPage("/system").title} description="Whether the work that follows each order gets done, and what failed. Every change here is logged.">
      <Suspense fallback={<PageSkeleton kind="form" />}>
        <JobsContent />
      </Suspense>
    </AdminPage>
  );
}

const FAILED_COLUMNS: AdminTableColumn[] = [
  { id: "work", header: "Work", sortable: true },
  { id: "order", header: "Order", sortable: true },
  { id: "store", header: "Store", sortable: true },
  { id: "error", header: "Error" },
  { id: "tries", header: "Tries", sortable: true, descFirst: true, align: "end" },
  { id: "failed", header: "Failed", sortable: true, descFirst: true },
  { id: "retry", header: "", align: "end" },
];

async function JobsContent() {
  const { data, error } = await loadJobs();
  if (error === "forbidden") {
    return (
      <Panel>
        <EmptyState title="You don't have permission to see this page." />
      </Panel>
    );
  }
  if (error !== null) return <LoadError message="This page could not be loaded." />;
  const { health, failed } = data;
  const state = jobsState(health);
  const lastChange = health.available ? await lastSettingChange("set_job_outbox") : undefined;
  return (
    <>
      <Panel>
        <PanelHeader
          title={
            <span className="flex flex-wrap items-center gap-2">
              After-order work <Pill tone={state.tone}>{state.title}</Pill>
            </span>
          }
          description="Everything Tallaby does right after an order: its emails, WhatsApp message, download links and Bosta shipment."
          action={health.available && <OutboxSwitchButton on={health.on} />}
        />
        <PanelBody className="gap-3">
          <p className="text-sm">{state.detail}</p>
          <ul className="space-y-1.5 text-[13px] text-muted-foreground">
            <li>
              <b className="font-semibold text-foreground">On:</b> the work is saved with the order and tried again when it fails.
            </li>
            <li>
              <b className="font-semibold text-foreground">Off:</b> it is tried once, right after the order. What fails is not sent.
            </li>
          </ul>
          <LastChange change={lastChange} />
        </PanelBody>
      </Panel>

      {health.available && (
        <>
          <StatGrid>
            <StatCard label="Waiting" value={health.waiting} />
            <StatCard label="In progress" value={health.working} />
            <StatCard label="Done in the last 24 hours" value={health.doneLastDay} />
            <StatCard label="Failed" value={health.failed} />
          </StatGrid>

          <Panel>
            <PanelHeader title="Failed work" description="Fix the cause, then press Retry. Shows the newest 100." />
            <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
              <AdminTable
                columns={FAILED_COLUMNS}
                defaultSort={{ id: "failed", desc: true }}
                emptyMessage="Nothing has failed."
                rows={failed.map((job) => {
                  const work = JOB_LABELS[job.kind] ?? job.kind;
                  return {
                    id: job.id,
                    sortValues: { work, order: job.orderNumber, store: job.storeName, tries: job.attempts, failed: job.failedAt },
                    cells: {
                      work: <span className="font-medium">{work}</span>,
                      order: job.orderNumber ? <NameLink href={orderHref(job.orderId)} name={job.orderNumber} /> : "Deleted",
                      store: job.storeName ? <NameLink name={job.storeName} className="max-w-48" /> : "—",
                      error: (
                        <span className="block max-w-80 text-xs whitespace-normal text-muted-foreground [overflow-wrap:anywhere]">{job.error ?? "—"}</span>
                      ),
                      tries: number(job.attempts),
                      failed: <span className="whitespace-nowrap text-muted-foreground">{dateTime(job.failedAt)}</span>,
                      retry: <RetryJobButton id={job.id} />,
                    },
                  };
                })}
              />
            </PanelBody>
          </Panel>
        </>
      )}
    </>
  );
}
