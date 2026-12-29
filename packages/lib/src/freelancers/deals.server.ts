import { and, db, desc, eq, freelancers, freelancerServices, inArray, sql, talentClients, talentMessages, talentProjects, talentQuotes, talentServiceRequests } from "@workspace/db";
import { ringTalentBell } from "./bell.server";
import { lockTalentUser } from "./blocked.server";
import { deliverMessage, isStoppedPair, senderProblem, type ChatSide } from "./chat.server";
import { talentQuoteSchema, talentRequestSchema, type QuoteStatus, type RequestStatus } from "./deals.lib";
import { isUuid, type FreelancerCurrency } from "./freelancers.lib";
import { talentToday } from "./jobs.lib";
import type { Tx } from "./lock.server";
import { fail, type OwnResult } from "./own.server";
import { createProject } from "./projects.server";

/**
 * Service requests and quotes on talent.tallaby.com (ROADMAP.md F-189f, 0231).
 * Server-only. `userId` always comes from the SESSION. Each one is the card of a
 * chat message, so the same check, limits, files and unread email apply. Only an
 * accepted quote makes a project from a request: both sides have then agreed on
 * a price and a time. A request is locked before the quotes that answer it.
 */

const now = () => new Date().toISOString();
type Sent = OwnResult<{ conversationId: string; otherId: string }>;
type Changed = OwnResult<{ otherId: string }>;

/* ── Sending ───────────────────────────────────────────────────────────── */

/** One open request for a service at a time. */
export async function requestTalentService(clientId: string, input: unknown): Promise<Sent> {
  const parsed = talentRequestSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input");
  const { id, serviceId, details, budget, currency, fileIds } = parsed.data;
  return deliverMessage(clientId, { id, conversationId: null, about: { kind: "service", id: serviceId }, body: details, fileIds }, {
    side: "hire",
    prepare: async (tx, { otherId }) => {
      const [open] = await tx
        .select({ id: talentServiceRequests.id })
        .from(talentServiceRequests)
        .where(and(eq(talentServiceRequests.clientId, clientId), eq(talentServiceRequests.serviceId, serviceId), eq(talentServiceRequests.status, "open")));
      if (open) return "already_requested";
      return async () => {
        const [made] = await tx.insert(talentServiceRequests).values({ messageId: id, clientId, freelancerId: otherId, serviceId, budget, currency }).returning({ id: talentServiceRequests.id });
        const [about] = await tx
          .select({ title: freelancerServices.title, name: talentClients.displayName })
          .from(freelancerServices)
          .innerJoin(talentClients, eq(talentClients.userId, clientId))
          .where(eq(freelancerServices.id, serviceId));
        const [message] = await tx.select({ chat: talentMessages.conversationId }).from(talentMessages).where(eq(talentMessages.id, id));
        await ringTalentBell(tx, otherId, "request_received", made!.id, { title: about!.title, name: about!.name, ref: message!.chat });
      };
    },
  });
}

/** From the freelancer of the conversation, or from whoever was asked for a service in it. */
export async function sendTalentQuote(freelancerId: string, input: unknown): Promise<Sent> {
  const parsed = talentQuoteSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input");
  const { id, conversationId, requestId, details, fileIds, ...offer } = parsed.data;
  if (offer.validUntil && offer.validUntil < talentToday()) return fail("invalid_input");
  return deliverMessage(freelancerId, { id, conversationId, about: null, body: details, fileIds }, {
    side: "work",
    title: offer.title,
    prepare: async (tx, { otherId, side }) => {
      if (requestId) {
        const [request] = await tx
          .select({ id: talentServiceRequests.id })
          .from(talentServiceRequests)
          .where(and(eq(talentServiceRequests.id, requestId), eq(talentServiceRequests.freelancerId, freelancerId), eq(talentServiceRequests.clientId, otherId), eq(talentServiceRequests.status, "open")))
          .for("update");
        if (!request) return "deal_changed";
      } else if (side !== "work") return "not_found";
      return async () => {
        if (requestId) await withdrawAnswers(tx, requestId);
        const [made] = await tx.insert(talentQuotes).values({ messageId: id, freelancerId, clientId: otherId, requestId, ...offer }).returning({ id: talentQuotes.id });
        await ringTalentBell(tx, otherId, "quote_received", made!.id, { title: offer.title, name: await freelancerName(tx, freelancerId), ref: conversationId });
      };
    },
  });
}

const withdrawAnswers = (tx: Tx, requestId: string) =>
  tx
    .update(talentQuotes)
    .set({ status: "withdrawn", decidedAt: now() })
    .where(and(eq(talentQuotes.requestId, requestId), eq(talentQuotes.status, "sent")));

async function freelancerName(tx: Tx, id: string): Promise<string | undefined> {
  const [row] = await tx.select({ name: freelancers.displayName }).from(freelancers).where(eq(freelancers.userId, id));
  return row?.name || undefined;
}

/* ── Answering ─────────────────────────────────────────────────────────── */

/** The freelancer declines a request, or the client takes it back. A quote that answers it ends too. */
export async function endTalentRequest(userId: string, id: string): Promise<Changed> {
  if (!isUuid(id)) return fail("not_found");
  return db.transaction(async (tx): Promise<Changed> => {
    const [request] = await tx.select().from(talentServiceRequests).where(eq(talentServiceRequests.id, id)).for("update");
    if (!request || (request.clientId !== userId && request.freelancerId !== userId)) return fail("not_found");
    if (request.status !== "open") return fail("deal_changed");
    const declined = request.freelancerId === userId;
    await tx.update(talentServiceRequests).set({ status: declined ? "declined" : "cancelled", decidedAt: now() }).where(eq(talentServiceRequests.id, id));
    await withdrawAnswers(tx, id);
    if (declined) {
      const [about] = await tx
        .select({ title: freelancerServices.title, chat: talentMessages.conversationId })
        .from(freelancerServices)
        .innerJoin(talentMessages, eq(talentMessages.id, request.messageId))
        .where(eq(freelancerServices.id, request.serviceId));
      await ringTalentBell(tx, request.clientId, "request_declined", id, { title: about!.title, name: await freelancerName(tx, userId), ref: about!.chat });
    }
    return { success: true, otherId: declined ? request.clientId : request.freelancerId };
  });
}

/** Holds a quote and the request it answers, in that order: the request first. */
async function holdQuote(tx: Tx, id: string) {
  const [found] = await tx.select({ requestId: talentQuotes.requestId }).from(talentQuotes).where(eq(talentQuotes.id, id));
  if (!found) return null;
  if (found.requestId) await tx.select({ id: talentServiceRequests.id }).from(talentServiceRequests).where(eq(talentServiceRequests.id, found.requestId)).for("update");
  const [quote] = await tx.select().from(talentQuotes).where(eq(talentQuotes.id, id)).for("update");
  return quote ?? null;
}

export async function withdrawTalentQuote(freelancerId: string, id: string): Promise<Changed> {
  if (!isUuid(id)) return fail("not_found");
  return db.transaction(async (tx): Promise<Changed> => {
    const quote = await holdQuote(tx, id);
    if (!quote || quote.freelancerId !== freelancerId) return fail("not_found");
    if (quote.status !== "sent") return fail("deal_changed");
    await tx.update(talentQuotes).set({ status: "withdrawn", decidedAt: now() }).where(eq(talentQuotes.id, id));
    return { success: true, otherId: quote.clientId };
  });
}

/** Accepting makes the project, once: the quote's row is held. */
export async function decideTalentQuote(clientId: string, id: string, accept: boolean): Promise<OwnResult<{ otherId: string; projectId: string | null }>> {
  if (!isUuid(id)) return fail("not_found");
  return db.transaction(async (tx): Promise<OwnResult<{ otherId: string; projectId: string | null }>> => {
    await lockTalentUser(tx, clientId);
    const quote = await holdQuote(tx, id);
    if (!quote || quote.clientId !== clientId) return fail("not_found");
    if (quote.status !== "sent") return fail("deal_changed");
    const { freelancerId, requestId, title } = quote;
    const [message] = await tx.select({ chat: talentMessages.conversationId, body: talentMessages.body }).from(talentMessages).where(eq(talentMessages.id, quote.messageId));
    if (accept) {
      if (quote.validUntil && quote.validUntil < talentToday()) return fail("offer_ended");
      if (await isStoppedPair(tx, clientId, freelancerId)) return fail("chat_blocked");
      const refused = await senderProblem(tx, clientId, "hire");
      if (refused) return fail(refused);
      if (await senderProblem(tx, freelancerId, "work")) return fail("not_found");
    }
    await tx.update(talentQuotes).set({ status: accept ? "accepted" : "declined", decidedAt: now() }).where(eq(talentQuotes.id, id));
    let projectId: string | null = null;
    if (accept) {
      const [request] = requestId ? await tx.update(talentServiceRequests).set({ status: "accepted", decidedAt: now() }).where(eq(talentServiceRequests.id, requestId)).returning({ serviceId: talentServiceRequests.serviceId }) : [];
      const { price, currency, deliveryDays } = quote;
      projectId = await createProject(tx, { clientId, freelancerId, quoteId: id, serviceId: request?.serviceId ?? null, title, description: message!.body, price, currency, deliveryDays });
    }
    const [client] = await tx.select({ name: talentClients.displayName }).from(talentClients).where(eq(talentClients.userId, clientId));
    await ringTalentBell(tx, freelancerId, accept ? "quote_accepted" : "quote_declined", id, { title, name: client?.name, ref: projectId ?? message!.chat });
    return { success: true, otherId: freelancerId, projectId };
  });
}

/** Someone leaves their side: nothing of theirs waits for an answer any more. */
export async function endWaitingDeals(tx: Tx, userId: string, side: ChatSide): Promise<void> {
  const [requests, quotes] = side === "work" ? [talentServiceRequests.freelancerId, talentQuotes.freelancerId] : [talentServiceRequests.clientId, talentQuotes.clientId];
  await tx.update(talentServiceRequests).set({ status: side === "work" ? "declined" : "cancelled", decidedAt: now() }).where(and(eq(requests, userId), eq(talentServiceRequests.status, "open")));
  await tx.update(talentQuotes).set({ status: side === "work" ? "withdrawn" : "declined", decidedAt: now() }).where(and(eq(quotes, userId), eq(talentQuotes.status, "sent")));
}

/* ── Reading ───────────────────────────────────────────────────────────── */

export type WaitingDeal = {
  kind: "request" | "quote";
  id: string;
  conversationId: string;
  title: string;
  /** The other person. */
  person: string | null;
  /** The reader is the one to answer. */
  mine: boolean;
  at: string;
};

/** Requests nobody answered and quotes without a decision, the newest first. A request with a quote is only its quote. */
export async function listWaitingDeals(userId: string): Promise<WaitingDeal[]> {
  const theirs = (client: typeof talentQuotes.clientId | typeof talentServiceRequests.clientId, freelancer: typeof talentQuotes.freelancerId | typeof talentServiceRequests.freelancerId) => sql`(${client} = ${userId} OR ${freelancer} = ${userId})`;
  const [requests, quotes] = await Promise.all([
    db
      .select({ id: talentServiceRequests.id, conversationId: talentMessages.conversationId, title: freelancerServices.title, clientId: talentServiceRequests.clientId, client: talentClients.displayName, freelancer: freelancers.displayName, at: talentServiceRequests.createdAt })
      .from(talentServiceRequests)
      .innerJoin(talentMessages, eq(talentMessages.id, talentServiceRequests.messageId))
      .innerJoin(freelancerServices, eq(freelancerServices.id, talentServiceRequests.serviceId))
      .innerJoin(freelancers, eq(freelancers.userId, talentServiceRequests.freelancerId))
      .leftJoin(talentClients, eq(talentClients.userId, talentServiceRequests.clientId))
      .where(and(eq(talentServiceRequests.status, "open"), theirs(talentServiceRequests.clientId, talentServiceRequests.freelancerId), sql`NOT EXISTS (SELECT 1 FROM talent_quotes tq WHERE tq.request_id = ${talentServiceRequests.id} AND tq.status = 'sent')`))
      .orderBy(desc(talentServiceRequests.createdAt))
      .limit(50),
    db
      .select({ id: talentQuotes.id, conversationId: talentMessages.conversationId, title: talentQuotes.title, clientId: talentQuotes.clientId, client: talentClients.displayName, freelancer: freelancers.displayName, at: talentQuotes.createdAt })
      .from(talentQuotes)
      .innerJoin(talentMessages, eq(talentMessages.id, talentQuotes.messageId))
      .innerJoin(freelancers, eq(freelancers.userId, talentQuotes.freelancerId))
      .leftJoin(talentClients, eq(talentClients.userId, talentQuotes.clientId))
      .where(and(eq(talentQuotes.status, "sent"), theirs(talentQuotes.clientId, talentQuotes.freelancerId), sql`(${talentQuotes.validUntil} IS NULL OR ${talentQuotes.validUntil} >= ${talentToday()})`))
      .orderBy(desc(talentQuotes.createdAt))
      .limit(50),
  ]);
  const row = (kind: WaitingDeal["kind"], answers: "client" | "freelancer") => ({ clientId, client, freelancer, ...deal }: (typeof requests)[number]): WaitingDeal => {
    const me = clientId === userId ? "client" : "freelancer";
    return { kind, ...deal, person: (me === "client" ? freelancer : client) || null, mine: me === answers };
  };
  return [...requests.map(row("request", "freelancer")), ...quotes.map(row("quote", "client"))].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

type CardBase = { id: string; messageId: string; /** The reader sent it. */ mine: boolean };
/** What a chat message carries besides its text. */
export type ChatCard =
  | (CardBase & { kind: "request"; title: string; budget: string | null; currency: FreelancerCurrency; status: RequestStatus; /** A quote for it waits for the client. */ quoted: boolean })
  | (CardBase & { kind: "quote"; title: string; price: string; currency: FreelancerCurrency; deliveryDays: number; validUntil: string | null; /** Too late to accept. */ late: boolean; status: QuoteStatus; projectId: string | null });

const CARDS_MAX = 100;

/** The newest cards of a conversation. The caller has checked that it is the reader's. */
export async function cardsIn(userId: string, conversationId: string): Promise<ChatCard[]> {
  const inChat = db.select({ id: talentMessages.id }).from(talentMessages).where(eq(talentMessages.conversationId, conversationId));
  const [requests, quotes] = await Promise.all([
    db
      .select({ request: talentServiceRequests, title: freelancerServices.title })
      .from(talentServiceRequests)
      .innerJoin(freelancerServices, eq(freelancerServices.id, talentServiceRequests.serviceId))
      .where(inArray(talentServiceRequests.messageId, inChat))
      .orderBy(desc(talentServiceRequests.createdAt))
      .limit(CARDS_MAX),
    db
      .select({ quote: talentQuotes, projectId: talentProjects.id })
      .from(talentQuotes)
      .leftJoin(talentProjects, eq(talentProjects.quoteId, talentQuotes.id))
      .where(inArray(talentQuotes.messageId, inChat))
      .orderBy(desc(talentQuotes.createdAt))
      .limit(CARDS_MAX),
  ]);
  const today = talentToday();
  return [
    ...requests.map(({ request: { id, messageId, clientId, budget, currency, status }, title }): ChatCard => ({ kind: "request", id, messageId, mine: clientId === userId, title, budget, currency: currency as FreelancerCurrency, status: status as RequestStatus, quoted: quotes.some(({ quote }) => quote.requestId === id && quote.status === "sent") })),
    ...quotes.map(({ quote: { id, messageId, freelancerId, title, price, currency, deliveryDays, validUntil, status }, projectId }): ChatCard => ({
      kind: "quote", id, messageId, mine: freelancerId === userId, title, price, currency: currency as FreelancerCurrency, deliveryDays, validUntil, late: validUntil !== null && validUntil < today, status: status as QuoteStatus, projectId,
    })),
  ];
}
