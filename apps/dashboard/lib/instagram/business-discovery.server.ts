import { fetchPublicImage } from "@workspace/lib/agents/server";

/**
 * A seller's Instagram page, read the way Meta allows (ROADMAP.md F-160a):
 * Business Discovery, where Tallaby's own Instagram account asks the Graph API
 * about another business or creator account by its username. The seller connects
 * nothing. Personal and age-gated accounts are not returned. instagram.com
 * itself is never opened: its robots.txt forbids automated collection.
 *
 * Off until both are set on the dashboard: `INSTAGRAM_BUSINESS_ACCOUNT_ID`
 * (Tallaby's Instagram account) and `INSTAGRAM_GRAPH_TOKEN` (a token with
 * instagram_basic, instagram_manage_insights and pages_read_engagement).
 */

const DEFAULT_VERSION = "v27.0";
const TIMEOUT_MS = 8_000;
const POSTS = 12;
const CAPTION_CHARS = 200;
const MAX_LOGO_BYTES = 1024 * 1024;

type Env = Record<string, string | undefined>;

export const instagramConfigured = (env: Env = process.env) => Boolean(/^\d{5,25}$/.test(env.INSTAGRAM_BUSINESS_ACCOUNT_ID?.trim() ?? "") && env.INSTAGRAM_GRAPH_TOKEN?.trim());

const PATHS = new Set(["p", "reel", "reels", "stories", "explore", "tv", "accounts", "direct"]);

/** The username in an Instagram profile link, or null: a post, another site or a bad name. */
export function instagramUsername(link: string): string | null {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(link.trim()) ? link.trim() : `https://${link.trim()}`);
  } catch {
    return null;
  }
  if (!/^(www\.|m\.)?(instagram\.com|instagr\.am)$/i.test(url.hostname)) return null;
  const name = url.pathname.split("/").filter(Boolean)[0]?.replace(/^@/, "").toLowerCase() ?? "";
  // Also what keeps the name safe inside the Graph API's field syntax.
  return /^[a-z0-9._]{1,30}$/.test(name) && !PATHS.has(name) ? name : null;
}

export type InstagramPage = {
  username: string;
  name: string | null;
  bio: string | null;
  /** The last posts' words, newest first: what the store sells and how it talks. */
  captions: string[];
  logo: { bytes: Uint8Array; mime: string } | null;
};
export type InstagramResult = { ok: true; page: InstagramPage } | { ok: false; error: "unavailable" | "notFound" | "failed" };

const clean = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max).trim() || null : null);

/** The picture, only from Meta's own image hosts. */
async function readLogo(raw: unknown): Promise<InstagramPage["logo"]> {
  if (typeof raw !== "string") return null;
  try {
    if (!/(^|\.)(cdninstagram\.com|fbcdn\.net)$/i.test(new URL(raw).hostname)) return null;
    const { bytes, mime } = await fetchPublicImage(raw, { maxBytes: MAX_LOGO_BYTES, timeoutMs: TIMEOUT_MS });
    return { bytes, mime };
  } catch {
    return null;
  }
}

export async function readInstagramPage(username: string, env: Env = process.env): Promise<InstagramResult> {
  if (!instagramConfigured(env)) return { ok: false, error: "unavailable" };
  const version = /^v\d{1,2}\.\d$/.test(env.INSTAGRAM_GRAPH_VERSION ?? "") ? env.INSTAGRAM_GRAPH_VERSION : DEFAULT_VERSION;
  const ask = async (profile: string) => {
    const url = new URL(`https://graph.facebook.com/${version}/${env.INSTAGRAM_BUSINESS_ACCOUNT_ID!.trim()}`);
    url.searchParams.set("fields", `business_discovery.username(${username}){username,biography,${profile}media.limit(${POSTS}){caption}}`);
    // In a header, so the token is in no URL and no log of one.
    const response = await fetch(url, { headers: { authorization: `Bearer ${env.INSTAGRAM_GRAPH_TOKEN!.trim()}` }, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
    return { ok: response.ok, body: (await response.json().catch(() => null)) as { business_discovery?: Record<string, unknown>; error?: { code?: number; error_subcode?: number } } | null };
  };
  try {
    // Meta's reference doesn't promise the name and picture of another account: without them if it refuses.
    let { ok, body } = await ask("name,profile_picture_url,");
    const missing = () => body?.error?.error_subcode === 2207013;
    if (!ok && body?.error?.code === 100 && !missing()) ({ ok, body } = await ask(""));
    if (missing()) return { ok: false, error: "notFound" };
    const found = body?.business_discovery;
    if (!ok || !found) {
      console.error("[instagram] business discovery failed", body?.error?.code ?? "no body", body?.error?.error_subcode ?? "");
      return { ok: false, error: "failed" };
    }
    const media = (found.media as { data?: { caption?: unknown }[] } | undefined)?.data;
    return {
      ok: true,
      page: {
        username,
        name: clean(found.name, 80),
        bio: clean(found.biography, 400),
        captions: (Array.isArray(media) ? media : []).flatMap((post) => clean(post?.caption, CAPTION_CHARS) ?? []).slice(0, POSTS),
        logo: await readLogo(found.profile_picture_url),
      },
    };
  } catch (error) {
    console.error("[instagram] business discovery failed", error instanceof Error ? error.name : "unknown");
    return { ok: false, error: "failed" };
  }
}
