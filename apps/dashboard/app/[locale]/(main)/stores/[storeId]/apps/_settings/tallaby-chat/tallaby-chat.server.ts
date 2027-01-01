"use server";

import { getLocale } from "next-intl/server";
import { z } from "zod";
import {
  clearUnanswered,
  deleteKnowledge,
  listConversations,
  listUnanswered,
  readConversation,
  saveChatImage,
  saveChatSettings,
  saveKnowledge,
  setChatPaused,
  tallabyScope,
  type ChatScope,
  type Paged,
  type SellerConversation,
  type SellerMessage,
  type UnansweredQuestion,
} from "@workspace/chat-agent";
import { knowledgeInputSchema } from "@workspace/chat-agent/knowledge";
import { CHAT_IMAGE_MAX_BYTES, chatSettingsSchema, STORE_CHAT_APP } from "@workspace/chat-agent/settings";
import { logServerError } from "@workspace/db/log";
import { installStoreApp } from "@workspace/lib/billing/apps";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { isStoreChatOpen } from "../../app-center.data";
import { afterAppChange } from "../../apps-action.lib";
import { chatProductOptions } from "./chat-products.data";
import type { ChatErrorKey, ChatOption, ChatResult } from "./tallaby-chat.dto";

/**
 * Tallaby Chat's screens (ROADMAP.md F-206b). Every action checks the store
 * again: the owner, or staff with `integrations.manage`, and only a store on
 * the pilot list. Shoppers' chats also need `customers.view`.
 */

const saveLimiter = createRateLimiter({ limit: 60, windowMs: 10 * 60_000 });
const uuid = z.uuid();

class Refused extends Error {
  constructor(readonly key: ChatErrorKey) {
    super(key);
  }
}

type Need = { write?: boolean; customers?: boolean };

/** Checks the caller and the store, runs the work, and turns a refusal into a message. */
async function forChat<T>(storeId: string, need: Need, work: (scope: ChatScope, userId: string) => Promise<T>): Promise<ChatResult<T>> {
  try {
    const { actor, seller, store } = await requireStoreOrStaff(String(storeId), "integrations.manage", { forWrite: need.write === true });
    const scope = tallabyScope(seller.sellerId, store.id);
    if (need.customers && !actor.permissions.includes("customers.view")) throw new Refused("notFound");
    if (!(await isStoreChatOpen(scope.accountId, scope.siteId))) throw new Refused("notFound");
    if (need.write && !saveLimiter.check(`store-chat:${scope.accountId}`)) throw new Refused("rateLimited");
    return { success: true, data: await work(scope, seller.userId) };
  } catch (error) {
    if (error instanceof Refused) return { success: false, error: error.key };
    if (isAccessError(error)) return { success: false, error: error.code === "store_read_only" ? "readOnly" : "notFound" };
    logServerError("integration", "tallaby chat action failed", { storeId: String(storeId) }, error);
    return { success: false, error: "generic" };
  }
}

function valid<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new Refused("invalid");
  return parsed.data;
}

/** The store's site reads the app, the settings and the answers under its integrations tag. */
const changed = ({ accountId, siteId }: ChatScope) => afterAppChange(accountId, siteId, STORE_CHAT_APP);

/** The one switch: on installs the app when it isn't yet; off pauses it and keeps everything. */
export async function setTallabyChatOn(storeId: string, on: boolean): Promise<ChatResult> {
  return forChat(storeId, { write: true }, async (scope, userId) => {
    if (on === true) {
      const installed = await installStoreApp({ sellerId: scope.accountId, storeId: scope.siteId, appKey: STORE_CHAT_APP, actorId: userId });
      if (!installed.success && installed.error !== "already_installed") throw new Refused("generic");
    }
    if (!(await setChatPaused(scope, on !== true))) throw new Refused("notFound");
    await changed(scope);
    return null;
  });
}

export async function saveTallabyChatSettings(storeId: string, input: unknown): Promise<ChatResult> {
  return forChat(storeId, { write: true }, async (scope) => {
    if (!(await saveChatSettings(scope, valid(chatSettingsSchema, input)))) throw new Refused("notFound");
    await changed(scope);
    return null;
  });
}

/** The chat button's own image. It shows on the store once the settings are saved with it. */
export async function uploadChatImage(storeId: string, form: FormData): Promise<ChatResult<string>> {
  return forChat(storeId, { write: true }, async (scope) => {
    const file = form instanceof FormData ? form.get("image") : null;
    if (!(file instanceof File) || file.size > CHAT_IMAGE_MAX_BYTES) throw new Refused("image");
    const saved = await saveChatImage(scope, new Uint8Array(await file.arrayBuffer()));
    if (!saved.ok) throw new Refused("image");
    return saved.path;
  });
}

const KNOWLEDGE_ERRORS = { not_found: "notFound", limit: "limit", too_many_buttons: "tooManyButtons" } as const;

/** Adds an answer, or changes the one with `id`. */
export async function saveChatAnswer(storeId: string, input: unknown, id: string | null): Promise<ChatResult<string>> {
  return forChat(storeId, { write: true }, async (scope) => {
    const saved = await saveKnowledge(scope, valid(knowledgeInputSchema, input), id === null ? null : valid(uuid, id));
    if (!saved.ok) throw new Refused(KNOWLEDGE_ERRORS[saved.error]);
    await changed(scope);
    return saved.id;
  });
}

export async function deleteChatAnswer(storeId: string, id: string): Promise<ChatResult> {
  return forChat(storeId, { write: true }, async (scope) => {
    // Already gone (another tab) is what the seller wanted.
    await deleteKnowledge(scope, valid(uuid, id));
    await changed(scope);
    return null;
  });
}

const cursor = z.string().max(100).nullable();

export async function loadChatConversations(storeId: string, after: string | null): Promise<ChatResult<Paged<SellerConversation>>> {
  return forChat(storeId, { customers: true }, (scope) => listConversations(scope, valid(cursor, after)));
}

export async function loadChatUnanswered(storeId: string, after: string | null): Promise<ChatResult<Paged<UnansweredQuestion>>> {
  return forChat(storeId, { customers: true }, (scope) => listUnanswered(scope, valid(cursor, after)));
}

export async function loadChatConversation(storeId: string, id: string): Promise<ChatResult<SellerMessage[]>> {
  return forChat(storeId, { customers: true }, async (scope) => {
    const messages = await readConversation(scope, valid(uuid, id), await getLocale());
    if (!messages) throw new Refused("notFound");
    return messages;
  });
}

/** Takes a question off the unanswered list: it was answered, or needs no answer. */
export async function clearChatUnanswered(storeId: string, turnId: string): Promise<ChatResult> {
  return forChat(storeId, { write: true, customers: true }, async (scope) => {
    await clearUnanswered(scope, valid(uuid, turnId));
    return null;
  });
}

export async function findChatProducts(storeId: string, input: { query: string }): Promise<ChatOption[]> {
  const found = await forChat(storeId, {}, async (scope) => chatProductOptions(scope, await getLocale(), valid(z.object({ query: z.string().max(100) }), input)));
  return found.success ? found.data : [];
}
