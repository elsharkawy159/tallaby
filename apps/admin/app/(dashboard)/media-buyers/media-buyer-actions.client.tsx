"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { MEDIA_BUYER_REASON_MAX, type MediaBuyerStatus } from "@workspace/lib/media-buyers";
import { FormAction } from "@/components/admin-ui";
import { resolveMediaBuyerReportAction, setMediaBuyerStatusAction } from "./media-buyers.server";

function useRun() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const run = (action: () => ReturnType<typeof setMediaBuyerStatusAction>) =>
    startTransition(async () => {
      const result = await action();
      if (result.success) {
        toast.success(result.message);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  return { pending, run };
}

/** Takes an approved profile off the directory; the buyer is not emailed. */
function PauseAction({ userId, name, label }: { userId: string; name: string; label: string }) {
  return (
    <FormAction
      label={label}
      title={
        <>
          Pause <bdi>{name}</bdi>?
        </>
      }
      description="The profile leaves the directory on tallaby.com until you approve it again. The buyer isn't emailed."
      confirmLabel="Pause"
      destructive
      run={() => setMediaBuyerStatusAction({ userId, status: "paused" })}
    />
  );
}

/** Approve, Reject (the buyer gets the reason by email) and Pause for one profile. */
export function MediaBuyerActions({ userId, name, status }: { userId: string; name: string; status: MediaBuyerStatus }) {
  const { pending, run } = useRun();
  return (
    <>
      {status !== "approved" && (
        <Button size="sm" disabled={pending} onClick={() => run(() => setMediaBuyerStatusAction({ userId, status: "approved" }))}>
          Approve
        </Button>
      )}
      {status !== "rejected" && (
        <FormAction
          label="Reject"
          title={
            <>
              Reject <bdi>{name}</bdi>?
            </>
          }
          description="The profile isn't shown on tallaby.com. The buyer gets your reason by email and can send the profile again."
          fields={[{ name: "reason", label: "Reason", multiline: true, min: 1, max: MEDIA_BUYER_REASON_MAX, placeholder: "What to fix before sending it again" }]}
          confirmLabel="Reject and email"
          destructive
          run={(values) => setMediaBuyerStatusAction({ userId, status: "rejected", reason: values.reason })}
        />
      )}
      {status === "approved" && <PauseAction userId={userId} name={name} label="Pause" />}
    </>
  );
}

/** Resolve a report, and pause its buyer from the same card. */
export function MediaBuyerReportActions({
  reportId,
  buyerUserId,
  buyerName,
  buyerStatus,
}: {
  reportId: string;
  buyerUserId: string;
  buyerName: string;
  buyerStatus: MediaBuyerStatus;
}) {
  const { pending, run } = useRun();
  return (
    <>
      <Button size="sm" disabled={pending} onClick={() => run(() => resolveMediaBuyerReportAction({ reportId }))}>
        Resolve
      </Button>
      {buyerStatus === "approved" && <PauseAction userId={buyerUserId} name={buyerName} label="Pause this buyer" />}
    </>
  );
}
