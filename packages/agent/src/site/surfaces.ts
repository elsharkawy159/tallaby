import type { SectionOpName } from "@workspace/store-sections/agent";

/**
 * The AI surfaces of the site editor, declared once (ROADMAP F-142w): the
 * credit feature, the env var of the daily model-call limit, the ops a surface
 * may apply and whether it streams. A contract test checks them against the
 * credit table.
 */

export type SiteSurfaceId = "sidebar" | "chat" | "code_editor";

export type SiteSurface = {
  id: SiteSurfaceId;
  feature: string;
  dailyLimitEnv: string;
  allowedOps?: readonly SectionOpName[];
  streams: boolean;
};

const ENV_PATTERN = /^AI_[A-Z_]+_DAILY_LIMIT$/;

export function defineSurface(s: SiteSurface): SiteSurface {
  if (!ENV_PATTERN.test(s.dailyLimitEnv)) throw new Error(`Surface ${s.id}: bad daily limit env name`);
  if (!s.feature) throw new Error(`Surface ${s.id}: feature is required`);
  return Object.freeze({ ...s, ...(s.allowedOps ? { allowedOps: Object.freeze([...s.allowedOps]) } : {}) });
}

export const SITE_SURFACES: Readonly<Record<SiteSurfaceId, SiteSurface>> = Object.freeze({
  sidebar: defineSurface({ id: "sidebar", feature: "editor_agent", dailyLimitEnv: "AI_EDITOR_AGENT_DAILY_LIMIT", streams: true }),
  chat: defineSurface({ id: "chat", feature: "edit_with_ai", dailyLimitEnv: "AI_EDIT_WITH_AI_DAILY_LIMIT", streams: true }),
  code_editor: defineSurface({
    id: "code_editor",
    feature: "code_editor_ai",
    dailyLimitEnv: "AI_CODE_EDITOR_DAILY_LIMIT",
    allowedOps: ["update_code_section", "patch_code_section"],
    streams: true,
  }),
});
