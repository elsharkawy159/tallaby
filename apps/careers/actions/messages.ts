"use server";

import type { MessageInput, TemplateInput } from "@workspace/lib/careers";
import * as careers from "@workspace/lib/careers/server";
import type { TemplateVersion } from "@workspace/lib/careers/server";
import { teamAction, type TeamResult } from "@/lib/team-action.server";

/* Messages to applicants and their templates. Every rule is in packages/lib/src/careers; these only say who asks. */

export const sendMessage = async (applicationId: string, input: MessageInput): Promise<TeamResult> => teamAction("message", (access) => careers.sendMessage(access, applicationId, input));
export const saveTemplate = async (current: { id: string; version: number } | null, input: TemplateInput): Promise<TeamResult> => teamAction("template", (access) => careers.saveTemplate(access, current, input));
export const archiveTemplate = async (id: string): Promise<TeamResult> => teamAction("template removal", (access) => careers.archiveTemplate(access, id));
export const listTemplateVersions = async (id: string): Promise<TeamResult<{ versions: TemplateVersion[] }>> => teamAction("template versions", (access) => careers.listTemplateVersions(access, id));
