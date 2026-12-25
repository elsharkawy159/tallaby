/**
 * Photos the AI offers in the chat (F-142, owner 2026-12-25): the card a
 * finished reply carries, and what a tap does. The host makes the card (real
 * places of the site, real stock photos) and stores the chosen photo in the
 * store's media; a section's photo then goes onto the canvas as one undo
 * step, a category's photo is saved on the category by the host. Pure except
 * for the injected host; both chats (Drag & Drop and Edit with AI) use it.
 */
import { hasPhotoSlot, photoSlotOp, type AgentPhotoSlot } from "@workspace/store-sections/agent-photos";
import type { AgentTarget, SectionOp } from "@workspace/store-sections/agent";
import type { CodePreviewInput } from "../adapter.types";
import type { EditorStore } from "../state/editor.store";
import { STORE_DATA_CHANNEL } from "./editor-data.lib";

export type AiPhotoItem =
  | { kind: "stock"; id: string; thumbUrl: string; alt: string; photographer: string; pageUrl: string }
  /** A photo already in this store's media (attached in the chat). */
  | { kind: "media"; path: string; thumbUrl: string };

export type AiPhotoPlace = { slot: AgentPhotoSlot; label: string; photos: AiPhotoItem[] };

export type AiPhotoCard = {
  /** Where the section places are: a page's, or the shared header's or footer's. */
  part: "page" | "header" | "footer";
  pageId: string | null;
  places: AiPhotoPlace[];
};

/** What the seller chose for a place. */
export type AiPhotoChoice = { kind: "stock"; id: string } | { kind: "media"; path: string } | { kind: "file"; file: File };

export const AI_PHOTO_ERRORS = ["gone", "notFound", "readOnly", "rateLimited", "tooLarge", "type", "tooMany", "unavailable", "generic"] as const;
export type AiPhotoError = (typeof AI_PHOTO_ERRORS)[number];
export const aiPhotoError = (value: unknown): AiPhotoError => ((AI_PHOTO_ERRORS as readonly unknown[]).includes(value) ? (value as AiPhotoError) : "generic");

export type AiPhotoPlaceInput = { photo: { kind: "stock"; id: string } | { kind: "media"; path: string }; categoryId?: string };

/** The host's part (server actions). */
export type AiPhotoHost = {
  /** Uploads one photo into the store's media; its path. Throws on failure. */
  upload(file: File): Promise<string>;
  /** Stores a stock photo in the store's media (an uploaded one is there already), and saves it on the category when one is named. */
  place(input: AiPhotoPlaceInput): Promise<{ success: true; data: { src: string; alt: string } } | { success: false; error: string }>;
};

export const AI_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
/** The media library's own limit. */
export const AI_PHOTO_MAX_BYTES = 5 * 1024 * 1024;

export type AiPhotoDeps = {
  host: AiPhotoHost;
  /** Applies one op to the drafts as one undo step; false when its place is gone. */
  apply: (op: SectionOp) => boolean;
  /** Whether the place is still in the drafts. */
  exists: (slot: AgentPhotoSlot) => boolean;
  /** A category's photo changed: the canvas loads the store's categories again. */
  refreshCategories: () => void;
};

/** Puts the chosen photo in its place. Never throws. */
export async function placeAiPhotoChoice(slot: AgentPhotoSlot, choice: AiPhotoChoice, deps: AiPhotoDeps): Promise<{ ok: true } | { ok: false; error: AiPhotoError }> {
  try {
    if (!deps.exists(slot)) return { ok: false, error: "gone" };
    let photo: AiPhotoPlaceInput["photo"];
    if (choice.kind === "file") {
      if (!(AI_PHOTO_TYPES as readonly string[]).includes(choice.file.type)) return { ok: false, error: "type" };
      if (choice.file.size > AI_PHOTO_MAX_BYTES) return { ok: false, error: "tooLarge" };
      photo = { kind: "media", path: await deps.host.upload(choice.file) };
    } else photo = choice;
    const placed = await deps.host.place({ photo, ...(slot.kind === "category" && { categoryId: slot.categoryId }) });
    if (!placed.success) return { ok: false, error: aiPhotoError(placed.error) };
    const op = photoSlotOp(slot, placed.data.src, placed.data.alt);
    if (!op) {
      deps.refreshCategories();
      return { ok: true };
    }
    return deps.apply(op) ? { ok: true } : { ok: false, error: "gone" };
  } catch {
    return { ok: false, error: "generic" };
  }
}

/** The turn target a section place is applied with. */
export function photoTarget(card: Pick<AiPhotoCard, "part">, slot: AgentPhotoSlot): AgentTarget {
  if (card.part !== "page") return { kind: card.part };
  return { kind: "page", ...(slot.kind !== "category" && { sectionId: slot.sectionId }) };
}

/** Whether the editor's drafts still have the place. */
export function draftHasPhotoSlot(editor: EditorStore, card: AiPhotoCard, slot: AgentPhotoSlot): boolean {
  const s = editor.getState();
  const chrome = card.part === "page" ? null : s[card.part];
  const sections = card.part === "page" ? (s.pages.find((p) => p.id === card.pageId)?.content.sections ?? []) : chrome ? [chrome] : [];
  return hasPhotoSlot(slot, sections);
}

/** A code element that shows the store's categories: its drawing changes with a category's photo, not with its own values. */
export const drawsCategories = (input: Pick<CodePreviewInput, "file">) => /"type"\s*:\s*"collection(?:_list)?"/.test(input.file);

/** Tells this browser's open editors to load the store's data again. */
export function announceStoreData(): void {
  try {
    const channel = new BroadcastChannel(STORE_DATA_CHANNEL);
    channel.postMessage("changed");
    channel.close();
  } catch {
    // No BroadcastChannel: coming back to the tab refreshes it.
  }
}

// ---------------------------------------------------------------------------
// Reading a card back (a stored chat is untrusted data)
// ---------------------------------------------------------------------------

const ID = /^[A-Za-z0-9_:-]{1,64}$/;
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const PATH = /^[A-Za-z0-9/_.-]{1,200}$/;
const MAX_PLACES = 6;
const MAX_PHOTOS = 12;
const isRecord = (value: unknown): value is Record<string, unknown> => value != null && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");
const isId = (value: unknown): value is string => typeof value === "string" && ID.test(value);

function cleanSlot(value: unknown): AgentPhotoSlot | null {
  if (!isRecord(value)) return null;
  const { kind, sectionId, nodeId, settingId, blockId, categoryId } = value;
  if (kind === "category") return typeof categoryId === "string" && UUID.test(categoryId) ? { kind, categoryId } : null;
  if (!isId(sectionId)) return null;
  if (kind === "node") return isId(nodeId) ? { kind, sectionId, nodeId } : null;
  if (kind === "setting") return isId(settingId) ? { kind, sectionId, settingId } : null;
  if (kind === "block") return isId(settingId) && isId(blockId) ? { kind, sectionId, blockId, settingId } : null;
  return null;
}

const onHost = (value: unknown, prefix: string): value is string => typeof value === "string" && value.length < 2048 && value.startsWith(prefix) && !/[\s"'<>\\]/.test(value);

function cleanItem(value: unknown, mediaPrefix: string | null): AiPhotoItem | null {
  if (!isRecord(value)) return null;
  if (value.kind === "stock") {
    if (typeof value.id !== "string" || !/^\d{1,12}$/.test(value.id) || !onHost(value.thumbUrl, "https://images.pexels.com/")) return null;
    return {
      kind: "stock",
      id: value.id,
      thumbUrl: value.thumbUrl,
      alt: text(value.alt, 200),
      photographer: text(value.photographer, 100),
      pageUrl: onHost(value.pageUrl, "https://www.pexels.com/") ? value.pageUrl : "https://www.pexels.com/",
    };
  }
  if (value.kind !== "media" || typeof value.path !== "string" || !PATH.test(value.path) || value.path.includes("..")) return null;
  return mediaPrefix && value.thumbUrl === `${mediaPrefix}${value.path}` ? { kind: "media", path: value.path, thumbUrl: value.thumbUrl } : null;
}

/** The card, with known places and photos only (Pexels' image host and this project's store media); null when nothing is left. */
export function cleanPhotoCard(value: unknown, supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL): AiPhotoCard | null {
  if (!isRecord(value) || !Array.isArray(value.places)) return null;
  const part = value.part === "header" || value.part === "footer" ? value.part : "page";
  const pageId = typeof value.pageId === "string" && UUID.test(value.pageId) ? value.pageId : null;
  const mediaPrefix = supabaseUrl ? `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/store-media/` : null;
  const places = value.places.slice(0, MAX_PLACES).flatMap((p): AiPhotoPlace[] => {
    const slot = isRecord(p) ? cleanSlot(p.slot) : null;
    if (!slot || !isRecord(p)) return [];
    const photos = (Array.isArray(p.photos) ? p.photos : []).slice(0, MAX_PHOTOS).flatMap((item) => cleanItem(item, mediaPrefix) ?? []);
    return [{ slot, label: text(p.label, 160), photos }];
  });
  return places.length ? { part, pageId, places } : null;
}
