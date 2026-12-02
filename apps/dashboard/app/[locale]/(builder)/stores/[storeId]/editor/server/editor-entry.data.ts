import { aiConfigured } from "@workspace/ai";
import { readRenderSwitch as isSwitchOn } from "@/lib/stores/platform-switches.server";

/**
 * Whether the website can also be edited with UI Blocks and the Code Editor
 * (ROADMAP F-119): the `code_blocks` platform switch, which needs
 * `code_sections` on too. Read once per request; a failed read is off.
 */
export async function codeBlocksEnabled(): Promise<boolean> {
  const [codeSections, codeBlocks] = await Promise.all([isSwitchOn("code_sections"), isSwitchOn("code_blocks")]).catch(() => [false, false]);
  return Boolean(codeSections && codeBlocks);
}

/**
 * Whether the website editor offers editing with AI: the `editor_agent`
 * platform switch (F-83c) is on and an AI provider is configured. Off, the
 * editor opens with no choice, as before. The switch is read once per request.
 */
export async function editorAiEnabled(): Promise<boolean> {
  if (!aiConfigured()) return false;
  return isSwitchOn("editor_agent").catch(() => false);
}
