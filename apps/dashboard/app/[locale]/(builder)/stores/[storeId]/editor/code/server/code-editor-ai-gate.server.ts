import { aiConfigured } from "@workspace/ai";
import { storeBuilderEnabled } from "@/components/dashboard/sidebar.config";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import { CODE_EDITOR_AI_AVAILABLE } from "../../editor-entry.lib";

/**
 * Whether the Code Editor's AI (ROADMAP F-142p) is on for this seller: in code,
 * the website builder for the seller, and the `editor_agent` kill switch plus
 * the Code Editor page's own `code_sections` and `code_blocks` switches (a
 * missing row or a failed read is off). Off, the AI turn answers `notFound`.
 */
export async function codeEditorAiSwitchedOn(sellerId: string): Promise<boolean> {
  if (!CODE_EDITOR_AI_AVAILABLE || !storeBuilderEnabled(sellerId)) return false;
  const read = (key: Parameters<typeof isSwitchOn>[0]) => isSwitchOn(key).catch(() => false);
  const [agent, codeSections, codeBlocks] = await Promise.all([read("editor_agent"), read("code_sections"), read("code_blocks")]);
  return agent && codeSections && codeBlocks;
}

/** The page shows the AI panel only when a turn could run: switched on and an AI provider configured (else `aiUnavailable`). */
export async function codeEditorAiEnabled(sellerId: string): Promise<boolean> {
  return aiConfigured() && (await codeEditorAiSwitchedOn(sellerId));
}
