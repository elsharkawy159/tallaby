"use client";

import { useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { FREELANCER_REASON_MAX, FREELANCER_REASON_MIN } from "@workspace/lib/freelancers";
import { FormAction, type FormActionField } from "@/components/admin-ui";
import { decideServiceAction, resolveReportAction, setPausedAction, setRatingHiddenAction, setWorkHiddenAction, takeDownServiceAction } from "./freelancers.server";

const reasonField = (label: string, placeholder: string): FormActionField[] => [
  { name: "reason", label, multiline: true, min: FREELANCER_REASON_MIN, max: FREELANCER_REASON_MAX, placeholder },
];

const named = (verb: string, name: string): ReactNode => (
  <>
    {verb} <bdi>{name}</bdi>?
  </>
);

/** A button that runs at once: nothing to type, and easy to undo. */
function RunButton({ run, variant = "outline", children }: { run: () => ReturnType<typeof resolveReportAction>; variant?: "default" | "outline"; children: ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="sm"
      variant={variant}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await run();
          if (!result.success) {
            toast.error(result.error);
            return;
          }
          toast.success(result.message);
          router.refresh();
        })
      }
    >
      {children}
    </Button>
  );
}

/** `version` is the one on this screen: a service edited since is not decided by mistake. */
export function ReviewActions({ serviceId, version, title, edit }: { serviceId: string; version: number; title: string; edit: boolean }) {
  return (
    <>
      <RunButton variant="default" run={() => decideServiceAction({ serviceId, version, approve: true })}>
        {edit ? "Approve edit" : "Approve"}
      </RunButton>
      <FormAction
        label="Reject"
        title={named("Reject", title)}
        description={
          edit
            ? "Sellers keep seeing the current version. The freelancer gets your reason by email and can send the edit again."
            : "Sellers won't see it. The freelancer gets your reason by email and can send it again."
        }
        fields={reasonField("Reason", "What to fix before sending it again")}
        confirmLabel="Reject and email"
        destructive
        run={({ reason }) => decideServiceAction({ serviceId, version, approve: false, reason })}
      />
    </>
  );
}

export function TakeDownAction({ serviceId, title }: { serviceId: string; title: string }) {
  return (
    <FormAction
      label="Take down"
      title={named("Take down", title)}
      description="Sellers stop seeing it at once. The freelancer gets your reason by email and can fix it and send it again."
      fields={reasonField("Reason", "What is wrong with it")}
      confirmLabel="Take down and email"
      destructive
      run={({ reason = "" }) => takeDownServiceAction({ serviceId, reason })}
    />
  );
}

export function PauseAction({ userId, name, label = "Pause" }: { userId: string; name: string; label?: string }) {
  return (
    <FormAction
      label={label}
      title={named("Pause", name)}
      description="Sellers stop seeing the profile and all its services until you resume it. The freelancer sees your reason on their pages; no email is sent."
      fields={reasonField("Reason", "Why the profile is paused")}
      confirmLabel="Pause"
      destructive
      run={({ reason }) => setPausedAction({ userId, paused: true, reason })}
    />
  );
}

export function ResumeAction({ userId }: { userId: string }) {
  return <RunButton run={() => setPausedAction({ userId, paused: false })}>Resume</RunButton>;
}

export function WorkVisibility({ workId, hidden }: { workId: string; hidden: boolean }) {
  return <RunButton run={() => setWorkHiddenAction({ workId, hidden: !hidden })}>{hidden ? "Show" : "Hide"}</RunButton>;
}

export function RatingVisibility({ ratingId, hidden }: { ratingId: string; hidden: boolean }) {
  if (hidden) return <RunButton run={() => setRatingHiddenAction({ ratingId, hidden: false })}>Show</RunButton>;
  return (
    <FormAction
      label="Hide"
      title="Hide this rating?"
      description="Sellers and the freelancer stop seeing it, and it no longer counts in the score. You can show it again."
      fields={reasonField("Reason (only admins see it)", "Why it can't be trusted")}
      confirmLabel="Hide rating"
      destructive
      run={({ reason }) => setRatingHiddenAction({ ratingId, hidden: true, reason })}
    />
  );
}

export function ResolveReport({ reportId }: { reportId: string }) {
  return (
    <RunButton variant="default" run={() => resolveReportAction({ reportId })}>
      Resolve
    </RunButton>
  );
}
