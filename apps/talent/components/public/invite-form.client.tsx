"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { inviteToJob } from "@/actions/jobs";
import { ActionErrorNote } from "@/components/action-error.client";
import { Button, SelectInput } from "@/components/ui";
import { useServerAction } from "@/lib/use-server-action.client";

export function InviteForm({ freelancerId, name, jobs }: { freelancerId: string; name: string; jobs: { id: string; title: string; invited: boolean }[] }) {
  const t = useTranslations("public.invite");
  const [picked, setPicked] = useState((jobs.find((job) => !job.invited) ?? jobs[0])!.id);
  const { pending, result, run } = useServerAction(inviteToJob, { error: "generic" }, (answer) => {
    if (!answer.error) toast.success(t("done", { name }));
  });
  const invited = jobs.find((job) => job.id === picked)?.invited ?? false;
  return (
    <div className="flex flex-col gap-2.5">
      <SelectInput aria-label={t("job")} value={picked} onChange={(event) => setPicked(event.target.value)}>
        {jobs.map((job) => (
          <option key={job.id} value={job.id}>
            {job.title}
          </option>
        ))}
      </SelectInput>
      <Button variant="solid" disabled={pending || invited} aria-busy={pending} onClick={() => run(picked, freelancerId)}>
        {t(invited ? "invited" : "submit")}
      </Button>
      <ActionErrorNote result={result} client />
    </div>
  );
}
