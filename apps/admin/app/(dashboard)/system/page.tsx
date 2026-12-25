import { Suspense } from "react";
import Link from "next/link";
import { Badge } from "@workspace/ui/components/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@workspace/ui/components/table";
import { cn } from "@workspace/ui/lib/utils";
import { TableSkeleton } from "../_components/skeletons/page-skeletons";
import { cairoTime, num } from "../whatsapp/whatsapp.lib";
import { OutboxSwitchButton, RetryJobButton } from "./system.client";
import { loadJobs } from "./system.data";
import { JOB_LABELS, jobsState, type JobsState } from "./system.lib";
import { pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/system");
export const instant = true;

const TONE_CLASS: Record<JobsState["tone"], string> = {
  neutral: "bg-muted text-foreground",
  success: "bg-success-soft text-success",
  warning: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  danger: "bg-destructive/10 text-destructive",
};

/** Admin › System (docs/ops/jobs-runbook.md): what happens after an order, and what went wrong. Never cached. */
export default function SystemPage() {
  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Health</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          The work that follows an order: emails, WhatsApp messages, download links and Bosta shipments. Every change here is logged.
        </p>
      </div>
      <Suspense fallback={<TableSkeleton />}>
        <JobsContent />
      </Suspense>
    </div>
  );
}

async function JobsContent() {
  const { data, error } = await loadJobs();
  if (error !== null) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-destructive">
          {error === "forbidden" ? "You don't have permission to see this page." : "This page could not be loaded. Try again."}
        </CardContent>
      </Card>
    );
  }
  const { health, failed } = data;
  const state = jobsState(health);
  const numbers = [
    { label: "Waiting", value: health.waiting },
    { label: "In progress", value: health.working },
    { label: "Done in the last 24 hours", value: health.doneLastDay },
    { label: "Failed", value: health.failed },
  ];
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <CardTitle className="flex items-center gap-2 text-base">
              After-order work
              <Badge className={cn("font-medium", TONE_CLASS[state.tone])}>{state.title}</Badge>
            </CardTitle>
            <p className="max-w-2xl text-sm text-muted-foreground">{state.detail}</p>
          </div>
          {health.available && <OutboxSwitchButton on={health.on} />}
        </CardHeader>
        {health.available && (
          <CardContent>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {numbers.map((item) => (
                <div key={item.label}>
                  <dt className="text-xs text-muted-foreground">{item.label}</dt>
                  <dd className="text-xl font-semibold tabular-nums">{num(item.value)}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        )}
      </Card>

      {failed.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-base font-semibold">Failed work</h2>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Work</TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead>Store</TableHead>
                  <TableHead>Error</TableHead>
                  <TableHead>Tries</TableHead>
                  <TableHead>Failed</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {failed.map((job) => (
                  <TableRow key={job.id}>
                    <TableCell className="whitespace-nowrap">{JOB_LABELS[job.kind] ?? job.kind}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {job.orderNumber ? (
                        <Link href={`/orders/${job.orderId}`} className="hover:underline">
                          {job.orderNumber}
                        </Link>
                      ) : (
                        "Deleted"
                      )}
                    </TableCell>
                    <TableCell className="max-w-48 truncate">{job.storeName ?? "—"}</TableCell>
                    <TableCell className="max-w-80 text-xs text-muted-foreground">{job.error ?? "—"}</TableCell>
                    <TableCell className="tabular-nums">{num(job.attempts)}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs">{cairoTime(job.failedAt)}</TableCell>
                    <TableCell className="text-right">
                      <RetryJobButton id={job.id} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );
}
