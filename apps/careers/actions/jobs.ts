"use server";

import { randomUUID } from "node:crypto";
import { getLocale } from "next-intl/server";
import type { FormDefinition } from "@workspace/lib/careers";
import * as careers from "@workspace/lib/careers/server";
import { JOB_TEMPLATES, jobFromTemplate } from "@/lib/team/job-templates";
import { teamAction, type TeamResult } from "@/lib/team-action.server";

/* Jobs. Every rule is in packages/lib/src/careers; these only say who asks. */

export const createJob = async (title: { ar: string; en: string }): Promise<TeamResult<{ id: string }>> => teamAction("new job", (access) => careers.createJob(access, title));
export const createJobFrom = async (template: string): Promise<TeamResult<{ id: string }>> =>
  teamAction("new job from a template", async (access) => {
    const found = JOB_TEMPLATES.get(template);
    if (!found) return { ok: false, error: "not_found" };
    const start = jobFromTemplate(found, await getLocale(), randomUUID);
    return careers.createJob(access, start.title, start);
  });
export const duplicateJob = async (id: string): Promise<TeamResult<{ id: string }>> => teamAction("job copy", (access) => careers.duplicateJob(access, id));
export const saveJob = async (id: string, revision: number, input: careers.JobInput): Promise<TeamResult<{ revision: number }>> => teamAction("job save", (access) => careers.saveJob(access, id, revision, input));
export const moveJob = async (id: string, revision: number, to: string): Promise<TeamResult<{ revision: number }>> => teamAction("job status", (access) => careers.moveJob(access, id, revision, to));

export const copyForm = async (fromJobId: string): Promise<TeamResult<{ form: FormDefinition }>> =>
  teamAction("form copy", async (access) => {
    const form = await careers.copyForm(access, fromJobId);
    return form ? { ok: true, form } : { ok: false, error: "not_found" };
  });
