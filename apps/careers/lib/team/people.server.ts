import type { Access } from "@workspace/lib/careers";
import { listColleagues } from "@workspace/lib/careers/server";

export type Person = { id: string; label: string };

/** Who an application can be given to. Whether they may have this one is checked when it is given. */
export async function recruitersFor(access: Access): Promise<Person[]> {
  return (await listColleagues(access)).filter(({ roles }) => roles.includes("recruiter") || roles.includes("hr_manager")).map(({ userId, name }) => ({ id: userId, label: name }));
}

/** Who can be asked for a review: anyone on the hiring team. An administrator only sets it up. */
export async function listReviewers(access: Access): Promise<Person[]> {
  return (await listColleagues(access)).filter(({ roles }) => roles.some((role) => role !== "admin")).map(({ userId, name }) => ({ id: userId, label: name }));
}
