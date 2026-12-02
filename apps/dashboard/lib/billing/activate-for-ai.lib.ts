/**
 * Asks a seller who isn't activated to top up once, when their small AI
 * allowance is used (owner, 2026-12-02; docs/seller-top-up-rules.md §3). The
 * pop-up (`ActivateForAiDialog`, in both dashboard layouts) listens for the event.
 */
export const ACTIVATE_FOR_AI_EVENT = "tallaby:activate-for-ai";

/**
 * Call it when an AI action answers "no credits", or used the last one. True
 * when the pop-up opened, so the caller shows no message of its own; false for
 * an activated seller (they buy credits instead), or when the check fails.
 */
export async function askToActivateForAi(): Promise<boolean> {
  try {
    const response = await fetch("/api/ai/credits", { cache: "no-store" });
    if (!response.ok) return false;
    const credits = (await response.json()) as { notActivated?: boolean };
    if (!credits.notActivated) return false;
    // The pop-up cancels the event when it opens; nobody listening means nothing was shown.
    return !window.dispatchEvent(new Event(ACTIVATE_FOR_AI_EVENT, { cancelable: true }));
  } catch {
    return false;
  }
}
