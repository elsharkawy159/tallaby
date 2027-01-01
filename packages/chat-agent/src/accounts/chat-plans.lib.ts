/**
 * What an outside account gets (F-206f; owner, 2027-01-01). Money is in
 * piastres. Changing a price or a limit here needs the owner's approval.
 */

export const CHAT_PLAN_IDS = ["start", "grow", "scale"] as const;
export type ChatPlanId = (typeof CHAT_PLAN_IDS)[number];

export type ChatLimits = { replies: number; sites: number; products: number; documents: number; answers: number; hideCredit: boolean };

export const CHAT_PLANS: Record<ChatPlanId, ChatLimits & { pricePiastres: number }> = {
  start: { pricePiastres: 299_00, replies: 1_000, sites: 1, products: 1_000, documents: 20, answers: 100, hideCredit: false },
  grow: { pricePiastres: 699_00, replies: 3_000, sites: 2, products: 3_000, documents: 50, answers: 300, hideCredit: true },
  scale: { pricePiastres: 1_499_00, replies: 8_000, sites: 5, products: 10_000, documents: 100, answers: 500, hideCredit: true },
};

/** Also what an account may keep before its trial starts and after everything ended. */
export const CHAT_TRIAL: ChatLimits & { days: number; unverifiedReplies: number; allTrialsDaily: number } = {
  days: 7,
  replies: 100,
  /** Until our code is found on the website, so nobody can use up another store's trial. */
  unverifiedReplies: 20,
  /** All trials together in one Cairo day. */
  allTrialsDaily: 3_000,
  sites: 1,
  products: 300,
  documents: 5,
  answers: 50,
  hideCredit: false,
};

/** After the paid months: the replies that are left still work. */
export const GRACE_DAYS = 3;
