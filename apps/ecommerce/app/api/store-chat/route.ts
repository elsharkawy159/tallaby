import { NextResponse, type NextRequest } from "next/server";
import { answerShopper, createReplyQuota, readChat, shopperMessageSchema, visitorHash, visitorId, type ChatReply } from "@workspace/chat-agent";
import { logServerError } from "@workspace/db/log";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { isSameOriginRequest } from "@workspace/lib/http/same-origin";
import { allowsMessage } from "@/lib/store-chat/chat-limits.server";
import { loadBaseMessages } from "@/i18n/messages";
import type { ChatOpening, ChatTexts } from "@/lib/store-chat/chat-opening.types";
import { toPageReply } from "@/lib/store-chat/chat-images.lib";
import { cachedChatKnowledge, chatContact, openRequestChat } from "@/lib/store-chat/store-chat.server";

/**
 * Tallaby Chat's only address on a store's website (ROADMAP.md F-206b).
 * GET: what the chat shows when it opens. POST: one message, one whole answer.
 * The store comes from the host, the shopper from an httpOnly cookie, and the
 * history from the database; the body holds only the message.
 */

export const maxDuration = 30;

const COOKIE = "tallaby_chat";
/** Longer than the 24 hours a conversation stays open. */
const COOKIE_SECONDS = 2 * 86_400;
/** 1,000 characters as 6-byte escapes, and the ids. */
const MAX_BODY_BYTES = 8 * 1024;
const NO_STORE = { "Cache-Control": "no-store" };

const answer = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });
const none = (status: number) => new NextResponse(null, { status, headers: NO_STORE });

async function readBody(request: NextRequest): Promise<unknown> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return null;
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  try {
    if (!isSameOriginRequest(request)) return none(403);
    const chat = await openRequestChat();
    if (!chat) return none(404);
    const { store, scope, settings, credit } = chat;
    // The page can be in any store language; the AI and the products know Arabic and English.
    const pageLocale = request.nextUrl.searchParams.get("locale") ?? "en";
    const locale = pageLocale === "ar" ? "ar" : "en";
    const cookie = request.cookies.get(COOKIE)?.value;
    const knowledge = () => cachedChatKnowledge(scope.sellerId, scope.storeId);
    const [entries, turns, status, messages] = await Promise.all([
      knowledge(),
      cookie ? readChat({ ...scope, visitorHash: visitorHash(visitorId(cookie)), settings, locale, knowledge }) : [],
      createReplyQuota({ ...scope, dailyCap: settings.dailyCap }).status(),
      loadBaseMessages(pageLocale),
    ]);
    return answer({
      name: settings.name,
      welcome: settings.welcome[locale],
      buttons: entries.filter((entry) => entry.isButton).map(({ id, question }) => ({ id, question })),
      contact: chatContact(store, settings, locale),
      turns: turns.map((turn) => ({ ...turn, reply: toPageReply(turn.reply) })),
      closed: status.closed !== null,
      credit,
      texts: messages.storeChat as unknown as ChatTexts,
    } satisfies ChatOpening);
  } catch (error) {
    logServerError("store-chat", "chat not opened", {}, error);
    return none(500);
  }
}

export async function POST(request: NextRequest) {
  let scope: { sellerId: string; storeId: string } | undefined;
  try {
    if (!isSameOriginRequest(request)) return none(403);
    const message = shopperMessageSchema.safeParse(await readBody(request));
    if (!message.success) return none(400);
    const chat = await openRequestChat();
    if (!chat) return none(404);
    const { settings } = chat;
    scope = chat.scope;

    const visitor = visitorId(request.cookies.get(COOKIE)?.value);
    const hash = visitorHash(visitor);
    const allowed = await allowsMessage({ storeId: scope.storeId, visitorHash: hash, ip: getClientIp(request.headers) ?? "unknown", perVisitorDaily: settings.perVisitorDaily });
    if (!allowed) return answer({ kind: "later" } satisfies ChatReply, 429);

    const { sellerId, storeId } = scope;
    const context = { sellerId, storeId, visitorHash: hash, settings, locale: message.data.locale, knowledge: () => cachedChatKnowledge(sellerId, storeId) };
    const response = answer(toPageReply(await answerShopper(context, message.data, request.signal)));
    response.cookies.set(COOKIE, visitor, { maxAge: COOKIE_SECONDS, path: "/api/store-chat", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
    return response;
  } catch (error) {
    // Ids only: never the shopper's words.
    logServerError("store-chat", "message not answered", { ...scope }, error);
    return answer({ kind: "failed" } satisfies ChatReply, 500);
  }
}
