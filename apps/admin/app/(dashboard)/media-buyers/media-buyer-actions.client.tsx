"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { Textarea } from "@workspace/ui/components/textarea";
import { MEDIA_BUYER_REASON_MAX, type MediaBuyerStatus } from "@workspace/lib/media-buyers";
import { resolveMediaBuyerReportAction, setMediaBuyerStatusAction } from "./media-buyers.server";

/** Approve, Reject (reason required) and Pause for one profile. */
export function MediaBuyerActions({ userId, status }: { userId: string; status: MediaBuyerStatus }) {
  const router = useRouter();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, startTransition] = useTransition();

  const run = (next: "approved" | "rejected" | "paused", why?: string) =>
    startTransition(async () => {
      const result = await setMediaBuyerStatusAction({ userId, status: next, reason: why ?? null });
      if (result.success) {
        toast.success(result.message);
        setRejecting(false);
        setReason("");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {status !== "approved" ? (
          <Button size="sm" disabled={pending} onClick={() => run("approved")}>
            Approve
          </Button>
        ) : null}
        {status !== "rejected" ? (
          <Button size="sm" variant="outline" disabled={pending} onClick={() => setRejecting((value) => !value)}>
            Reject
          </Button>
        ) : null}
        {status === "approved" ? (
          <Button size="sm" variant="outline" disabled={pending} onClick={() => run("paused")}>
            Pause
          </Button>
        ) : null}
      </div>
      {rejecting ? (
        <div className="space-y-2">
          <Textarea
            rows={3}
            dir="auto"
            maxLength={MEDIA_BUYER_REASON_MAX}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Reason (the buyer gets it by email)"
            aria-label="Reason for rejecting"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              {reason.length}/{MEDIA_BUYER_REASON_MAX}
            </span>
            <Button size="sm" variant="destructive" disabled={pending || reason.trim().length === 0} onClick={() => run("rejected", reason.trim())}>
              {pending ? "Saving…" : "Reject and email"}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Resolve a report, and pause its buyer from the same row. */
export function MediaBuyerReportActions({
  reportId,
  buyerUserId,
  buyerStatus,
  open,
}: {
  reportId: string;
  buyerUserId: string;
  buyerStatus: MediaBuyerStatus;
  open: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const pause = () =>
    startTransition(async () => {
      const result = await setMediaBuyerStatusAction({ userId: buyerUserId, status: "paused" });
      if (result.success) {
        toast.success(result.message);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });

  const resolve = () =>
    startTransition(async () => {
      const result = await resolveMediaBuyerReportAction({ reportId });
      if (result.success) {
        toast.success(result.message);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });

  return (
    <div className="flex flex-wrap gap-2">
      {open ? (
        <Button size="sm" disabled={pending} onClick={resolve}>
          Resolve
        </Button>
      ) : null}
      {buyerStatus === "approved" ? (
        <Button size="sm" variant="outline" disabled={pending} onClick={pause}>
          Pause this buyer
        </Button>
      ) : null}
    </div>
  );
}
