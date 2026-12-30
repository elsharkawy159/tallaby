"use server";

import * as careers from "@workspace/lib/careers/server";
import { teamAction, type TeamResult } from "@/lib/team-action.server";

/* What the team does with applications. Every rule is in packages/lib/src/careers; these only say who asks. */

export const moveApplications = async (ids: string[], stageId: string): Promise<TeamResult> => teamAction("stage change", (access) => careers.moveApplications(access, ids, stageId));
export const assignRecruiter = async (ids: string[], recruiterId: string | null): Promise<TeamResult> => teamAction("recruiter change", (access) => careers.assignRecruiter(access, ids, recruiterId));
export const tagApplications = async (ids: string[], tag: string, add: boolean): Promise<TeamResult> => teamAction("tag change", (access) => careers.tagApplications(access, ids, tag, add));
export const addNote = async (id: string, body: string): Promise<TeamResult> => teamAction("note", (access) => careers.addNote(access, id, body));
export const setReviewers = async (id: string, userIds: string[]): Promise<TeamResult> => teamAction("reviewers", (access) => careers.setReviewers(access, id, userIds));
export const saveReview = async (id: string, input: { ratings: Record<string, { rating: number | null; note: string }>; notes: string; send: boolean }): Promise<TeamResult> => teamAction("review", (access) => careers.saveReview(access, id, input));
export const eraseCandidate = async (candidateId: string): Promise<TeamResult> => teamAction("erasing a candidate", (access) => careers.eraseCandidate(access, candidateId));
export const saveView = async (name: string, query: string): Promise<TeamResult> => teamAction("saved view", (access) => careers.saveView(access, name, query));
export const deleteView = async (id: string): Promise<TeamResult> => teamAction("saved view", (access) => careers.deleteView(access, id));
