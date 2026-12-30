"use server";

import type { InterviewInput } from "@workspace/lib/careers";
import * as careers from "@workspace/lib/careers/server";
import { teamAction, type TeamResult } from "@/lib/team-action.server";

/* Interviews, for the team. Every rule is in packages/lib/src/careers; these only say who asks. */

export const scheduleInterview = async (applicationId: string, input: InterviewInput): Promise<TeamResult> => teamAction("interview", (access) => careers.scheduleInterview(access, applicationId, input));
export const changeInterview = async (id: string, sequence: number, input: InterviewInput): Promise<TeamResult> => teamAction("interview change", (access) => careers.changeInterview(access, id, sequence, input));
export const cancelInterview = async (id: string, sequence: number): Promise<TeamResult> => teamAction("interview cancellation", (access) => careers.cancelInterview(access, id, sequence));
export const finishInterview = async (id: string, outcome: "done" | "no_show"): Promise<TeamResult> => teamAction("interview outcome", (access) => careers.finishInterview(access, id, outcome));
