import { and, asc, chatSiteReads, chatTexts, db, eq, isNotNull, sql } from "@workspace/db";
import type { KnowledgeEntry } from "../../knowledge/knowledge.dto";
import { readKnowledge } from "../../knowledge/knowledge.server";
import { knowledgeFor } from "../../knowledge/match-knowledge.lib";
import type { ChatScope } from "../../sites/chat-scope";
import { siteReader } from "../../sites/site-reader.server";
import type { StoreConnector } from "../store-connector.types";
import { findSiteProducts, readSiteProducts, type PageDeps } from "./external-products.server";
import { documentRoots, matchTexts, type SiteText } from "./match-texts.lib";

/** Enough to find the three that fit best. */
const DOCUMENT_PIECES = 30;

export type ExternalOptions = {
  /** The store's name, as the shopper knows it. */
  name: string;
  /** The store has a WhatsApp number the chat may offer. */
  hasWhatsapp?: boolean;
  knowledge?: () => Promise<KnowledgeEntry[]>;
  pages?: PageDeps;
};

/** Documents are many and long, so only the pieces that share a word with the question leave the database. */
async function readDocuments({ accountId, siteId }: ChatScope, text: string): Promise<SiteText[]> {
  const asked = documentRoots(text);
  if (!asked.length) return [];
  const words = sql`ARRAY[${sql.join(asked.map((word) => sql`${word}`), sql`, `)}]::text[]`;
  return db
    .select({ id: chatTexts.id, title: chatTexts.title, body: chatTexts.body, roots: chatTexts.roots })
    .from(chatTexts)
    .where(and(eq(chatTexts.siteId, siteId), eq(chatTexts.accountId, accountId), isNotNull(chatTexts.documentId), sql`${chatTexts.roots} && ${words}`))
    .orderBy(sql`(SELECT count(*) FROM unnest(${chatTexts.roots}) AS root WHERE root = ANY(${words})) DESC`, asc(chatTexts.id))
    .limit(DOCUMENT_PIECES);
}

const readTexts = ({ accountId, siteId }: ChatScope): Promise<SiteText[]> =>
  db
    .select({ id: chatTexts.id, title: chatTexts.title, body: chatTexts.body })
    .from(chatTexts)
    .innerJoin(chatSiteReads, and(eq(chatSiteReads.siteId, chatTexts.siteId), eq(chatSiteReads.accountId, chatTexts.accountId), eq(chatSiteReads.liveRun, chatTexts.run)))
    .where(and(eq(chatTexts.siteId, siteId), eq(chatTexts.accountId, accountId)))
    .orderBy(asc(chatTexts.url), asc(chatTexts.piece));

/** A store on another platform, from what the last good reading of its website found. */
export function createExternalConnector(scope: ChatScope, options: ExternalOptions): StoreConnector {
  const { name, hasWhatsapp = false, knowledge = () => readKnowledge(scope), pages = siteReader } = options;
  return {
    findProducts: (query) => findSiteProducts(scope, query, pages),
    productsByIds: (ids) => readSiteProducts(scope, ids, pages),
    info: async () => ({ name, about: null, currency: "", returnPolicy: null, shippingPolicy: null, payment: { methods: [], cashMaxOrder: null, depositRequired: false }, hasWhatsapp, rulesInAnswers: true }),
    delivery: async () => null,
    knowledge: async (text) => {
      const [own, siteTexts, documents] = await Promise.all([knowledge(), readTexts(scope), readDocuments(scope, text)]);
      // The seller's own answers first: they may correct an old page.
      return [...knowledgeFor(own, text), ...matchTexts([...documents, ...siteTexts], text).map(({ id, title, body }) => ({ id, question: title, answer: body }))];
    },
  };
}
