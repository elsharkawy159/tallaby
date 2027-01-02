"use server";

import { z } from "zod";
import { acceptSuggestion, clearUnanswered, deleteDocument, deleteKnowledge, deleteOutsideAccount, dropSuggestion, readChatSettings, removeOutsideSite, saveChatImage, saveChatSettings, saveDocument, saveKnowledge, setChatPaused, setProductHidden, type SaveDocumentResult } from "@workspace/chat-agent";
import { knowledgeInputSchema, type KnowledgeInput } from "@workspace/chat-agent/knowledge";
import { CHAT_IMAGE_MAX_BYTES, chatSettingsSchema } from "@workspace/chat-agent/settings";
import { createSharedRateLimiter } from "@workspace/redis";
import { go, onOwnSite, TEN_MINUTES, type Failed } from "@/lib/own-site-action.server";

/** What the dashboard of one website does. Each action finds the website among the person's own first. */

type Done<E = never> = { ok: true } | Failed<E>;
const done = { ok: true } as const;
const found = (is: boolean): Done => (is ? done : { ok: false, error: "not_found" });

/** One AI call each, also when it is deleted and added again. */
const documents = createSharedRateLimiter({ name: "chat-document", limit: 30, windowMs: 24 * 6 * TEN_MINUTES });

type AnswerError = "invalid_fields" | "answers_full" | "too_many_buttons";
const ANSWER_ERRORS = { limit: "answers_full", too_many_buttons: "too_many_buttons", not_found: "not_found" } as const;

/** `turnId`: the shopper's question this answers, which then leaves the list. */
export async function saveAnswer(siteId: string, input: KnowledgeInput, id: string | null, turnId: string | null): Promise<Done<AnswerError>> {
  return onOwnSite("saving an answer", siteId, async (scope): Promise<Done<AnswerError>> => {
    const answer = knowledgeInputSchema.safeParse(input);
    if (!answer.success) return { ok: false, error: "invalid_fields" };
    const saved = await saveKnowledge(scope, answer.data, id);
    if (!saved.ok) return { ok: false, error: ANSWER_ERRORS[saved.error] };
    if (turnId) await clearUnanswered(scope, turnId);
    return done;
  });
}

export async function removeAnswer(siteId: string, id: string): Promise<Done> {
  return onOwnSite("deleting an answer", siteId, async (scope) => found(await deleteKnowledge(scope, id)));
}

export async function skipQuestion(siteId: string, turnId: string): Promise<Done> {
  return onOwnSite("leaving a question", siteId, async (scope) => found(await clearUnanswered(scope, turnId)));
}

export async function decideSuggestion(siteId: string, id: string, take: boolean): Promise<Done<AnswerError>> {
  return onOwnSite("a suggestion", siteId, async (scope): Promise<Done<AnswerError>> => {
    if (!take) {
      await dropSuggestion(scope, id);
      return done;
    }
    const saved = await acceptSuggestion(scope, id);
    return saved.ok ? done : { ok: false, error: ANSWER_ERRORS[saved.error] };
  });
}

type DocumentError = "documents_full" | "invalid_fields";

export async function addDocument(siteId: string, input: unknown): Promise<Extract<SaveDocumentResult, { ok: true }> | Failed<DocumentError>> {
  return onOwnSite(
    "adding a document",
    siteId,
    async (scope): Promise<Extract<SaveDocumentResult, { ok: true }> | Failed<DocumentError>> => {
      const saved = await saveDocument(scope, input);
      return saved.ok ? saved : { ok: false, error: ({ invalid: "invalid_fields", limit: "documents_full", not_found: "not_found" } as const)[saved.error] };
    },
    documents,
  );
}

export async function removeDocument(siteId: string, id: string): Promise<Done> {
  return onOwnSite("deleting a document", siteId, async (scope) => found(await deleteDocument(scope, id)));
}

export async function hideProduct(siteId: string, id: string, hidden: boolean): Promise<Done> {
  return onOwnSite("hiding a product", siteId, async (scope) => found(await setProductHidden(scope, id, hidden === true)));
}

export async function pauseChat(siteId: string, paused: boolean): Promise<Done> {
  return onOwnSite("pausing the chat", siteId, async (scope) => found(await setChatPaused(scope, paused === true)));
}

const optionsSchema = chatSettingsSchema.pick({ tone: true, dailyCap: true, perVisitorDaily: true, whatsapp: true, hiddenPaths: true, lift: true, can: true, showCredit: true }).partial();
export type OptionsInput = z.infer<typeof optionsSchema>;

/** Any of the settings, over what is saved. */
export async function saveOptions(siteId: string, input: OptionsInput): Promise<Done<"invalid_fields">> {
  return onOwnSite("saving the settings", siteId, async (scope): Promise<Done<"invalid_fields">> => {
    const options = optionsSchema.safeParse(input);
    if (!options.success) return { ok: false, error: "invalid_fields" };
    const { settings } = await readChatSettings(scope);
    return found(Boolean(await saveChatSettings(scope, { ...settings, ...options.data })));
  });
}

type ImageError = "image_too_big" | "not_an_image";

/** The button's own image, or none. Its place is ours to name, so it never comes from the page. */
export async function saveButtonImage(siteId: string, form: FormData | null): Promise<Done<ImageError>> {
  return onOwnSite("the button's image", siteId, async (scope): Promise<Done<ImageError>> => {
    const file = form?.get("image");
    let image: string | null = null;
    if (form) {
      if (!(file instanceof File)) return { ok: false, error: "not_an_image" };
      if (file.size > CHAT_IMAGE_MAX_BYTES) return { ok: false, error: "image_too_big" };
      const saved = await saveChatImage(scope, new Uint8Array(await file.arrayBuffer()));
      if (!saved.ok) return { ok: false, error: saved.error === "too_big" ? "image_too_big" : "not_an_image" };
      image = saved.path;
    }
    const { settings } = await readChatSettings(scope);
    return found(Boolean(await saveChatSettings(scope, { ...settings, image })));
  });
}

/** Everything of the website, or of the whole chat account. They typed the website's name, so a slip of a finger isn't enough. */
export async function deleteForGood(siteId: string, what: "site" | "account", typed: string): Promise<Failed<"name_differs">> {
  return onOwnSite("deleting for good", siteId, async (scope, { host }): Promise<Failed<"name_differs">> => {
    if (String(typed).trim().toLowerCase() !== host) return { ok: false, error: "name_differs" };
    const gone = what === "account" ? await deleteOutsideAccount(scope.accountId) : await removeOutsideSite(scope);
    return gone ? go("/start/new") : { ok: false, error: "not_found" };
  });
}
