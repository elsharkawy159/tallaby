import { NextResponse, type NextRequest } from "next/server";
import { allowsMessage, answerShopper, createReplyQuota, makeVisitorToken, openOutsideChat, readChat, readKnowledge, readVisitorToken, shopperMessageSchema, visitorHash, type ChatReply, type ChatScope, type ChatSettings, type OutsideChat } from "@workspace/chat-agent";
import { logServerError } from "@workspace/db/log";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { whatsAppButtonDigits, whatsAppButtonHref } from "@workspace/lib/stores/whatsapp-button";
import type { ChatContact, ChatOpening } from "@workspace/store-chat-ui";
import { messagesOf, toLocale } from "@/lib/messages";
import { VISITOR_HEADER } from "@/lib/visitor.lib";

/**
 * The chat on another website: only our own frame may ask. Its header
 * proves that: a page elsewhere can't add one without our leave, and iPhones
 * before iOS 16.4 don't say where a request comes from. The website comes
 * from its public key, the shopper from a token we signed for it, and the
 * history from the database. No cookie is read, so a signed-in seller is a
 * shopper here like everyone else.
 */

export const maxDuration = 30;

type Context = { params: Promise<{ key: string }> };

const MAX_BODY_BYTES = 8 * 1024;
const answer = (body: unknown, status = 200, token?: string) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...(token ? { [VISITOR_HEADER]: token } : {}) } });
const none = (status: number) => new NextResponse(null, { status, headers: { "Cache-Control": "no-store" } });

function secret(): string {
  const value = process.env.CHAT_VISITOR_SECRET;
  if (!value) throw new Error("CHAT_VISITOR_SECRET is not set");
  return value;
}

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

function contactOf({ can, whatsapp }: ChatSettings): ChatContact | null {
  const digits = can.shareContact && whatsapp ? whatsAppButtonDigits({ phone: null }, { whatsapp, phone: null }) : null;
  return digits ? { whatsapp: whatsAppButtonHref(digits, ""), phone: null, address: null } : null;
}

const outsideOf = ({ settings, host }: OutsideChat) => ({ name: settings.name || host });

export async function GET(request: NextRequest, { params }: Context) {
  try {
    if (!request.headers.has(VISITOR_HEADER)) return none(403);
    const chat = await openOutsideChat((await params).key);
    if (!chat) return none(404);
    const { scope, settings, credit } = chat;
    const locale = toLocale(request.nextUrl.searchParams.get("locale"));
    const visitor = readVisitorToken(secret(), scope.siteId, request.headers.get(VISITOR_HEADER));
    const knowledge = readKnowledge(scope);
    const [entries, turns, status] = await Promise.all([
      knowledge,
      visitor ? readChat({ ...scope, visitorHash: visitorHash(visitor), settings, locale, outside: outsideOf(chat), knowledge: () => knowledge }) : [],
      createReplyQuota({ ...scope, dailyCap: settings.dailyCap }).status(),
    ]);
    return answer({
      name: settings.name,
      welcome: settings.welcome[locale],
      buttons: entries.filter((entry) => entry.isButton).map(({ id, question }) => ({ id, question })),
      contact: contactOf(settings),
      turns,
      closed: status.closed !== null,
      credit,
      texts: messagesOf(locale).chat,
    } satisfies ChatOpening);
  } catch (error) {
    logServerError("store-chat", "outside chat not opened", {}, error);
    return none(500);
  }
}

export async function POST(request: NextRequest, { params }: Context) {
  let scope: ChatScope | undefined;
  try {
    if (!request.headers.has(VISITOR_HEADER)) return none(403);
    const message = shopperMessageSchema.safeParse(await readBody(request));
    if (!message.success) return none(400);
    const chat = await openOutsideChat((await params).key);
    if (!chat) return none(404);
    const { settings } = chat;
    scope = chat.scope;

    const sent = request.headers.get(VISITOR_HEADER);
    const known = readVisitorToken(secret(), scope.siteId, sent);
    const { id, token } = known && sent ? { id: known, token: sent } : makeVisitorToken(secret(), scope.siteId);
    const hash = visitorHash(id);
    const allowed = await allowsMessage({ siteId: scope.siteId, visitorHash: hash, ip: getClientIp(request.headers) ?? "unknown", perVisitorDaily: settings.perVisitorDaily });
    if (!allowed) return answer({ kind: "later" } satisfies ChatReply, 429, token);

    return answer(await answerShopper({ ...scope, visitorHash: hash, settings, locale: message.data.locale, outside: outsideOf(chat) }, message.data, request.signal), 200, token);
  } catch (error) {
    // Ids only: never the shopper's words.
    logServerError("store-chat", "outside message not answered", { ...scope }, error);
    return answer({ kind: "failed" } satisfies ChatReply, 500);
  }
}
