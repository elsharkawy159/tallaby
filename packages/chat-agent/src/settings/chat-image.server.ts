import { randomUUID } from "node:crypto";
import { getServiceClient } from "@workspace/db/supabase/service";
import { sniffImage } from "@workspace/lib/agents/safe-fetch";
import type { ChatScope } from "../sites/chat-scope";
import { CHAT_IMAGE_MAX_BYTES } from "./settings.dto";

/** Public, like logos. Nobody but the server can write to it (0152). */
const BUCKET = "sellers";

export type SavedImage = { ok: true; path: string } | { ok: false; error: "too_big" | "not_an_image" };

/** The chat button's own image, under the site's id. Its kind is read from its bytes, never from its name. The caller has checked the site. */
export async function saveChatImage({ siteId }: ChatScope, bytes: Uint8Array): Promise<SavedImage> {
  if (bytes.length > CHAT_IMAGE_MAX_BYTES) return { ok: false, error: "too_big" };
  const kind = sniffImage(bytes);
  if (!kind) return { ok: false, error: "not_an_image" };
  const path = `chat/${siteId}/${randomUUID()}.${kind.ext}`;
  const { error } = await getServiceClient().storage.from(BUCKET).upload(path, bytes, { contentType: kind.mime, cacheControl: "31536000" });
  if (error) throw new Error(`store_chat: image not saved: ${error.message}`);
  return { ok: true, path };
}
