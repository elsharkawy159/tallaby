/**
 * The "setup changed" nudge. The guided setup prompts (ROADMAP.md F-44) are
 * gone (F-145h); what stays is the event a setup change fires so the header's
 * next-step button (header-next-step.client.tsx) looks again at once.
 */

export const SETUP_PROMPT_CHECK_EVENT = "tallaby:setup-prompt-check";

/** Asks the next-step button to look again now, for a change that doesn't move to another page. */
export function requestSetupPromptCheck(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(SETUP_PROMPT_CHECK_EVENT));
}
