/**
 * Whose chat it is. Both ids were checked by the caller: the session's account
 * and its site, or the site of the request's own host. Every query filters by both.
 */
export type ChatScope = { accountId: string; siteId: string };

/** A store on Tallaby: its chat account and site carry the seller's and the store's own ids. */
export const tallabyScope = (sellerId: string, storeId: string): ChatScope => ({ accountId: sellerId, siteId: storeId });
