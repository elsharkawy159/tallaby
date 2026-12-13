import type { SiteLocale } from "@workspace/store-sections";
import type { AgentIssue } from "@workspace/store-sections/agent";
import { lookChecks, type EditorAgentTurnRequest } from "@workspace/store-sections/agent-server";
import { renderAgentCodePreviews, type AgentRenderCache } from "./agent-previews.server";

/**
 * The look check of an AI turn (ROADMAP F-142h), shared by the three site
 * surfaces (Drag & Drop's agent, Edit with AI, the Code Editor's AI): the
 * engine calls it after attempt 1 with the code elements that answer wrote;
 * it draws them exactly as the canvas preview does (`renderAgentCodePreviews`,
 * every read scoped to the session's store again) and returns the pure
 * `lookChecks` issues, each named by its section, for the one retry. Server
 * only; the store must already be checked against the session seller. Never
 * throws: a render that fails counts as no issues (the engine also bounds the
 * time). Logs ids only.
 */

type StoreRow = Parameters<typeof renderAgentCodePreviews>[2];
type CheckRendered = NonNullable<EditorAgentTurnRequest["checkRendered"]>;

/** The store's own image host (Supabase storage): an absolute photo URL there came from the store. */
function storeImageHosts(): string[] {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    return url ? [new URL(url).hostname.toLowerCase()] : [];
  } catch {
    return [];
  }
}

export function agentLookCheck(sellerId: string, storeId: string, row: StoreRow, contentLocale: SiteLocale, defaultLocale: SiteLocale, cache?: AgentRenderCache): CheckRendered {
  return async (nodes) => {
    if (nodes.length === 0) return [];
    try {
      const previews = await renderAgentCodePreviews(sellerId, storeId, row, contentLocale, defaultLocale, nodes, cache);
      const imageHosts = storeImageHosts();
      const issues: AgentIssue[] = [];
      for (const node of nodes) {
        const preview = previews[node.nodeId];
        if (!preview) continue;
        const name = typeof node.props.name === "string" && node.props.name.trim() ? ` "${node.props.name.trim().slice(0, 60)}"` : "";
        for (const issue of lookChecks({ html: preview.html, css: preview.css, hasTree: Boolean(preview.tree), file: node.file, imageHosts })) {
          issues.push({ code: issue.code, message: `Section${name} (op ${node.opIndex + 1}): ${issue.message}` });
        }
      }
      return issues;
    } catch (error) {
      console.error("[agent-look] render failed", { storeId, nodes: nodes.map((n) => n.nodeId), kind: error instanceof Error ? error.name : "error" });
      return [];
    }
  };
}
