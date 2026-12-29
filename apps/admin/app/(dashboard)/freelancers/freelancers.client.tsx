"use client";

import { useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { FREELANCER_REASON_MAX, FREELANCER_REASON_MIN } from "@workspace/lib/freelancers";
import { FormAction, type FormActionField } from "@/components/admin-ui";
import { decideServiceAction, decideTalentReviewAction, keepRatingAction, liftPauseAction, removeJobAction, resolveReportAction, setPausedAction, setRatingHiddenAction, setWorkHiddenAction, takeDownServiceAction } from "./freelancers.server";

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
            ? "People keep seeing the current version. The freelancer gets your reason by email and can send the edit again."
            : "It won't show. The freelancer gets your reason by email and can send it again."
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
      description="People stop seeing it at once. The freelancer gets your reason by email and can fix it and send it again."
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
      description="People stop seeing the profile and all its services until you resume it. The freelancer sees your reason on their pages; no email is sent."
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

export function RatingVisibility({ ratingId, hidden, reported }: { ratingId: string; hidden: boolean; reported: boolean }) {
  if (hidden) return <RunButton run={() => setRatingHiddenAction({ ratingId, hidden: false })}>Show</RunButton>;
  const hide = (
    <FormAction
      label="Hide"
      title="Hide this rating?"
      description="People and the freelancer stop seeing it, and it no longer counts in the score. You can show it again."
      fields={reasonField("Reason (only admins see it)", "Why it can't be trusted")}
      confirmLabel="Hide rating"
      destructive
      run={({ reason }) => setRatingHiddenAction({ ratingId, hidden: true, reason })}
    />
  );
  return reported ? (
    <div className="flex flex-wrap gap-2">
      <RunButton run={() => keepRatingAction({ ratingId })}>Keep</RunButton>
      {hide}
    </div>
  ) : (
    hide
  );
}

/** A refused job or proposal its author asked us to look at (F-189d). */
export function TalentReviewActions({ reviewId, about, title }: { reviewId: string; about: "job" | "proposal"; title: string }) {
  return (
    <>
      <RunButton variant="default" run={() => decideTalentReviewAction({ reviewId, allow: true })}>
        {about === "job" ? "Allow and post" : "Allow and send"}
      </RunButton>
      <FormAction
        label="Refuse"
        title={named(about === "job" ? "Refuse" : "Refuse the proposal for", title)}
        description="Nobody else sees it. The author gets your reason by email, and can change the text and send it again."
        fields={reasonField("Reason", "What to change before sending it again")}
        confirmLabel="Refuse and email"
        destructive
        run={({ reason }) => decideTalentReviewAction({ reviewId, allow: false, reason })}
      />
    </>
  );
}

export function LiftPause({ userId }: { userId: string }) {
  return <RunButton run={() => liftPauseAction({ userId })}>End the pause</RunButton>;
}

export function RemoveJob({ jobId, title }: { jobId: string; title: string }) {
  return (
    <FormAction
      label="Remove"
      title={named("Remove", title)}
      description="It leaves the site at once and the proposals waiting for an answer end. This can't be undone. The client gets your reason by email."
      fields={reasonField("Reason", "What is wrong with it")}
      confirmLabel="Remove and email"
      destructive
      run={({ reason = "" }) => removeJobAction({ jobId, reason })}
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
