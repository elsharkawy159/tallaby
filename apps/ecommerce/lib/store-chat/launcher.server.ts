import { cacheProfiles, createCachedQuery, storeTags } from "@workspace/cache";
import { tallabyScope } from "@workspace/chat-agent";
import type { ChatSettings } from "@workspace/chat-agent/settings";
import { logServerError } from "@workspace/db/log";
import { readRenderSwitch } from "@/lib/platform-switches.server";
import { readOpenChat } from "./store-chat.server";

export type LauncherSettings = Pick<ChatSettings, "color" | "side" | "pages" | "icon" | "image" | "buttonText" | "shape" | "theme">;

/**
 * What the chat button needs, or null for no button. Cached per store and purged
 * with its integrations tag, like the other apps' install reads, so a store page
 * makes no database read for it.
 */
const cachedLauncher = createCachedQuery({
  name: "storefront:chat-launcher:v2",
  ttl: cacheProfiles.listing,
  tags: (sellerId: string, storeId: string) => [storeTags.integrations(sellerId, storeId)],
  query: async (sellerId: string, storeId: string): Promise<LauncherSettings | null> => {
    const chat = await readOpenChat(tallabyScope(sellerId, storeId));
    if (!chat) return null;
    const { color, side, pages, icon, image, buttonText, shape, theme } = chat.settings;
    return { color, side, pages, icon, image, buttonText, shape, theme };
  },
});

/** Null when the read fails: a widget never breaks a page. */
export async function readChatLauncher(sellerId: string, storeId: string): Promise<LauncherSettings | null> {
  try {
    return (await readRenderSwitch("tallaby_chat")) ? await cachedLauncher(sellerId, storeId) : null;
  } catch (error) {
    logServerError("store-chat", "launcher read failed", { sellerId, storeId }, error);
    return null;
  }
}
