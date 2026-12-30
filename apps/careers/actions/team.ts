"use server";

import * as careers from "@workspace/lib/careers/server";
import { teamAction, type TeamResult } from "@/lib/team-action.server";

export const saveMember = async (input: { email: string; name: string; roles: string[] }): Promise<TeamResult> => teamAction("team member", (access) => careers.saveMember(access, input));
export const removeMember = async (userId: string): Promise<TeamResult> => teamAction("team member", (access) => careers.removeMember(access, userId));
export const saveDepartment = async (input: { id: string | null; parentId: string | null; name: { ar: string; en: string } }): Promise<TeamResult> => teamAction("department", (access) => careers.saveDepartment(access, input));
export const archiveDepartment = async (id: string): Promise<TeamResult> => teamAction("department", (access) => careers.archiveDepartment(access, id));
