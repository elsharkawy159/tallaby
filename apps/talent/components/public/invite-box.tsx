import { getTranslations } from "next-intl/server";
import { getTalentClient, listJobsToInvite } from "@workspace/lib/freelancers/server";
import { sessionUserId } from "@/lib/auth/session.server";
import { InviteForm } from "./invite-form.client";

/** For someone who hires and has an open job: ask this freelancer to look at it. Nothing for everyone else. */
export async function InviteBox({ freelancerId, name }: { freelancerId: string; name: string }) {
  const userId = await sessionUserId();
  if (!userId || userId === freelancerId || !(await getTalentClient(userId))) return null;
  const jobs = await listJobsToInvite(userId, freelancerId);
  if (jobs.length === 0) return null;
  const t = await getTranslations("public.invite");
  return (
    <div className="border-t border-(--s-line-soft) pt-4">
      <h2 className="mb-2 text-sm font-bold text-(--s-ink)">{t("title")}</h2>
      <InviteForm freelancerId={freelancerId} name={name} jobs={jobs} />
    </div>
  );
}
