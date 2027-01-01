import { getPlanLimits, hasFeature } from "@workspace/lib/plans";
import { planActive } from "../quota/allowances.lib";
import type { ChatAccount } from "./chat-account.server";
import { CHAT_PLANS, CHAT_TRIAL } from "./chat-plans.lib";

/** What an account may do beside its replies, whichever kind it is. */
export function rightsOf(account: ChatAccount, now: Date): { answers: number; hideCredit: boolean } {
  if (account.kind === "seller") return { answers: getPlanLimits(account.plan).chatKnowledgeMax, hideCredit: hasFeature(account.plan, "removeTallabyBadge") };
  const { answers, hideCredit } = account.plan && planActive(account, now) ? CHAT_PLANS[account.plan] : CHAT_TRIAL;
  return { answers, hideCredit };
}
