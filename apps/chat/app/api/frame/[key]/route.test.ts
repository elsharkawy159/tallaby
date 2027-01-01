import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const SITE = "site-a";
let open = true;
let allowed = true;
const answerShopper = vi.fn(async (..._args: unknown[]) => ({ kind: "saved", text: "أيوه" }));

vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));
vi.mock("@workspace/chat-agent", async () => {
  const { shopperMessageSchema } = await import("../../../../../../packages/chat-agent/src/dto/message.dto");
  const { visitorHash } = await import("../../../../../../packages/chat-agent/src/conversations/visitor.server");
  const tokens = await import("../../../../../../packages/chat-agent/src/conversations/visitor-token.server");
  const { DEFAULT_CHAT_SETTINGS } = await import("../../../../../../packages/chat-agent/src/settings/settings.dto");
  return {
    ...tokens, shopperMessageSchema, visitorHash, answerShopper,
    allowsMessage: async () => allowed,
    openOutsideChat: async () => (open ? { scope: { accountId: "a", siteId: SITE }, host: "a.com", settings: { ...DEFAULT_CHAT_SETTINGS, whatsapp: "+201000000000" }, credit: true } : null),
    readChat: async () => [],
    readKnowledge: async () => [{ id: "k", question: "س", answer: "ج", isButton: true }, { id: "s", question: "سر", answer: "ج", isButton: false }],
    createReplyQuota: () => ({ status: async () => ({ closed: null }) }),
  };
});

const { GET, POST } = await import("./route");
const context = { params: Promise.resolve({ key: "k" }) };
const url = "https://chat.tallaby.com/api/frame/k?locale=ar";
const message = { turnId: "3f0c1b1e-8a52-4c39-9d0e-6a2f0f5b7c11", locale: "ar", text: "بتغلفوا؟" };
const post = (headers: Record<string, string>, body: unknown = message) => POST(new NextRequest(url, { method: "POST", headers, body: JSON.stringify(body) }), context);

describe("the chat's address for other websites", () => {
  beforeEach(() => {
    process.env.CHAT_VISITOR_SECRET = "test";
    open = allowed = true;
    answerShopper.mockClear();
  });

  it("answers only our own frame, while the chat is open", async () => {
    expect((await GET(new NextRequest(url), context)).status).toBe(403);
    expect((await post({})).status).toBe(403);
    expect((await post({ "x-chat-visitor": "new" }, { text: "x" })).status).toBe(400);
    open = false;
    expect((await GET(new NextRequest(url, { headers: { "x-chat-visitor": "new" } }), context)).status).toBe(404);
    expect((await post({ "x-chat-visitor": "new" })).status).toBe(404);
    expect(answerShopper).not.toHaveBeenCalled();
  });

  it("opens with the buttons and contact, and none of the other answers", async () => {
    const response = await GET(new NextRequest(url, { headers: { "x-chat-visitor": "new", cookie: "sb-session=seller" } }), context);
    const opening = await response.json();
    expect(opening.buttons).toEqual([{ id: "k", question: "س" }]);
    expect(opening.contact.whatsapp).toContain("201000000000");
    expect(JSON.stringify(opening)).not.toContain("سر\"");
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("gives a new shopper a token, keeps a good one and replaces a made-up one", async () => {
    const token = (await post({ "x-chat-visitor": "new" })).headers.get("x-chat-visitor")!;
    expect((await post({ "x-chat-visitor": token })).headers.get("x-chat-visitor")).toBe(token);
    const hashes = answerShopper.mock.calls.map(([shopper]) => (shopper as { visitorHash: string }).visitorHash);
    expect(hashes[0]).toBe(hashes[1]);
    expect((await post({ "x-chat-visitor": `${token}x` })).headers.get("x-chat-visitor")).not.toContain(token);
    allowed = false;
    expect((await post({ "x-chat-visitor": token })).status).toBe(429);
    delete process.env.CHAT_VISITOR_SECRET;
    expect((await post({ "x-chat-visitor": token })).status).toBe(500);
  });
});
