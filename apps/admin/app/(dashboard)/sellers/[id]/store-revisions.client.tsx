"use client";

import { History } from "lucide-react";
import type { AdminStoreRow } from "@workspace/lib/admin/server";
import { Button } from "@workspace/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@workspace/ui/components/dialog";
import { Pill, dateTime, number } from "@/components/admin-ui";

/** How many times a store was published; opens its last versions (view only). */
export function StoreRevisionsButton({ storeName, total, revisions }: { storeName: string; total: number; revisions: AdminStoreRow["revisions"] }) {
  if (total === 0) return "0";
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="soft" size="sm" className="-ms-3 text-foreground tabular-nums max-sm:-me-3 max-sm:ms-0" aria-label={`${number(total)} revisions of ${storeName}`}>
          <History aria-hidden />
          {number(total)}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Published versions</DialogTitle>
          <DialogDescription>
            <bdi>{storeName}</bdi>: the last {number(revisions.length)} of {number(total)}. To restore one, open the store&apos;s Website tab.
          </DialogDescription>
        </DialogHeader>
        <ul className="max-h-[50vh] divide-y overflow-y-auto text-sm">
          {revisions.map((revision) => (
            <li key={revision.id} className="flex items-center justify-between gap-3 py-2">
              <span className="tabular-nums">
                #{revision.revisionNumber} · {dateTime(revision.createdAt)}
                {revision.publishedBy && <span className="text-muted-foreground"> · by {revision.publishedBy.slice(0, 8)}</span>}
              </span>
              {revision.isLive && <Pill tone="success">Live</Pill>}
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
