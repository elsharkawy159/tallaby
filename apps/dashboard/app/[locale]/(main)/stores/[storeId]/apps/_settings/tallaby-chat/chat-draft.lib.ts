import { chatSettingsSchema, type ChatSettings } from "@workspace/chat-agent/settings";

/** The form's state: the two numbers stay text while they are typed. */
export type ChatDraft = Omit<ChatSettings, "dailyCap" | "perVisitorDaily"> & { dailyCap: string; perVisitorDaily: string };

export const toChatDraft = (settings: ChatSettings, hiddenProductIds: string[] = settings.hiddenProductIds): ChatDraft => ({
  ...settings,
  hiddenProductIds,
  dailyCap: settings.dailyCap === null ? "" : String(settings.dailyCap),
  perVisitorDaily: String(settings.perVisitorDaily),
});

/** What a save sends, or null when a field isn't right yet. An empty daily limit means the usual one. */
export function toChatSettings(draft: ChatDraft): ChatSettings | null {
  const parsed = chatSettingsSchema.safeParse({ ...draft, dailyCap: draft.dailyCap.trim() === "" ? null : Number(draft.dailyCap), perVisitorDaily: Number(draft.perVisitorDaily) });
  return parsed.success ? parsed.data : null;
}

export const changedChatSettings = (draft: ChatDraft, saved: ChatDraft): boolean => JSON.stringify(draft) !== JSON.stringify(saved);
