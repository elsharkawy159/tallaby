import { getPlanLimits, hasFeature } from "@workspace/lib/plans";
import { planActive } from "../quota/allowances.lib";
import type { ChatAccount } from "./chat-account.server";
import { CHAT_PLANS, CHAT_TRIAL } from "./chat-plans.lib";

/** What an account may do beside its replies, whichever kind it is. Documents are for outside websites only. */
export function rightsOf(account: ChatAccount, now: Date): { answers: number; documents: number; hideCredit: boolean } {
  if (account.kind === "seller") return { answers: getPlanLimits(account.plan).chatKnowledgeMax, documents: 0, hideCredit: hasFeature(account.plan, "removeTallabyBadge") };
  const { answers, documents, hideCredit } = account.plan && planActive(account, now) ? CHAT_PLANS[account.plan] : CHAT_TRIAL;
  return { answers, documents, hideCredit };
}
