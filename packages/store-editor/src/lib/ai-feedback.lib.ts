/**
 * When an AI reply asks "Did this help?" (ROADMAP F-187): on some replies
 * only, at most once a day in this browser across every AI tool, and never
 * twice for the same reply. The answer goes to the host's `/api/ai/feedback`,
 * which keeps the first one.
 */

export type AiFeedbackValue = 1 | -1;

/** About one reply in three asks, once the day's gap has passed. */
export const AI_FEEDBACK_CHANCE = 1 / 3;
export const AI_FEEDBACK_GAP_MS = 24 * 60 * 60 * 1000;
export const AI_FEEDBACK_KEY = "tallaby:ai-feedback:asked-at";

type Deps = { storage: Pick<Storage, "getItem" | "setItem"> | null; random: () => number; now: () => number };

const browserStorage = (): Deps["storage"] => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};

/** Also kept in memory, for a browser that blocks storage. */
let askedAt = 0;
/** Replies already rated in this tab, so a chat closed and opened again doesn't ask twice. */
const rated = new Set<string>();

export const markAiReplyRated = (messageId: string) => void rated.add(messageId);
export const isAiReplyRated = (messageId: string) => rated.has(messageId);

/** Decides once, when a reply arrives. True uses up the day's question. */
export function claimAiFeedback(messageId: string | null | undefined, overrides: Partial<Deps> = {}): messageId is string {
  if (!messageId) return false;
  const { storage, random, now } = { storage: browserStorage(), random: Math.random, now: Date.now, ...overrides };
  const time = now();
  let last = askedAt;
  try {
    const saved = Number(storage?.getItem(AI_FEEDBACK_KEY));
    // A time in the future (the clock was changed) would silence it for good.
    if (Number.isFinite(saved) && saved <= time) last = Math.max(last, saved);
  } catch {
    // Blocked storage: the in-memory time is enough.
  }
  if (last > 0 && last <= time && time - last < AI_FEEDBACK_GAP_MS) return false;
  if (random() >= AI_FEEDBACK_CHANCE) return false;
  askedAt = time;
  try {
    storage?.setItem(AI_FEEDBACK_KEY, String(time));
  } catch {
    // As above.
  }
  return true;
}

/** True when the rating was saved. */
export async function sendAiFeedback(messageId: string, value: AiFeedbackValue): Promise<boolean> {
  try {
    const response = await fetch("/api/ai/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId, value }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
