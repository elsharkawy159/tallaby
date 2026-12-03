import type { AgentContext } from "@workspace/agent/skills";
import type { AgentActor } from "@workspace/lib/agents";
import type { StoreApiContext } from "@workspace/lib/store-api/server";

/**
 * The seller and the person always come from the verified token. `storeId` is
 * the tool's input, already checked against the grant (tool.ts); the services
 * and skills check in SQL that it is the seller's. Names that exist in two
 * languages come in Arabic, the sellers' language.
 */
export const storeContext = (actor: AgentActor, storeId: string): StoreApiContext => ({
  sellerId: actor.sellerId,
  storeId,
  userId: actor.userId,
  scopes: actor.scopes,
  locale: "ar",
  source: "mcp",
  grantId: actor.grantId,
});

export const skillContext = (actor: AgentActor, storeId: string): AgentContext => ({
  sellerId: actor.sellerId,
  storeId,
  userId: actor.userId,
  locale: "ar",
  source: "mcp",
  grantId: actor.grantId,
});
