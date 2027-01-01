/** In every request of our frame: the shopper's token, or "new". */
export const VISITOR_HEADER = "x-chat-visitor";

/** As long as the cookie on Tallaby stores: longer than the 24 hours a conversation stays open. */
const KEEP_MS = 2 * 86_400_000;

type Store = Pick<Storage, "getItem" | "setItem">;

/**
 * `fetch` with the shopper's token, kept in the frame's own storage. Where the
 * browser blocks that, the token lives as long as the page.
 */
export function visitorFetch(key: string, { storage, send = (...args) => fetch(...args), now = Date.now }: { storage?: () => Store; send?: typeof fetch; now?: () => number } = {}): typeof fetch {
  const name = `tallaby-chat:${key}`;
  let token: string | null = null;
  try {
    const [at, saved] = (storage ?? (() => window.localStorage))().getItem(name)?.split("|") ?? [];
    if (saved && now() - Number(at) < KEEP_MS) token = saved;
  } catch {
    // Blocked: this chat starts fresh.
  }
  return async (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set(VISITOR_HEADER, token ?? "new");
    const response = await send(input, { ...init, headers, credentials: "omit" });
    const given = response.headers.get(VISITOR_HEADER);
    if (given) {
      token = given;
      try {
        (storage ?? (() => window.localStorage))().setItem(name, `${now()}|${given}`);
      } catch {
        // Kept in memory only.
      }
    }
    return response;
  };
}
