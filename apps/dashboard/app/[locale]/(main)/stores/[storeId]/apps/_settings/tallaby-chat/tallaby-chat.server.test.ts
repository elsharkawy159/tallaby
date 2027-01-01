import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_CHAT_SETTINGS } from "@workspace/chat-agent/settings";

const mocks = vi.hoisted(() => ({
  permissions: ["integrations.manage", "customers.view"] as string[],
  access: vi.fn(),
  open: vi.fn(async () => true),
  changed: vi.fn(async () => {}),
  install: vi.fn(async () => ({ success: true })),
  chat: Object.fromEntries(
    ["clearUnanswered", "deleteKnowledge", "listConversations", "listUnanswered", "readConversation", "saveChatSettings", "saveKnowledge", "setChatPaused"].map((name) => [name, vi.fn(async (): Promise<unknown> => true)]),
  ) as Record<string, ReturnType<typeof vi.fn>>,
}));

vi.mock("@workspace/chat-agent", () => ({ ...mocks.chat, tallabyScope: (accountId: string, siteId: string) => ({ accountId, siteId }) }));
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));
vi.mock("@workspace/lib/billing/apps", () => ({ installStoreApp: mocks.install }));
vi.mock("@/lib/auth/require-seller.server", () => ({ isAccessError: (error: { code?: string }) => Boolean(error.code) }));
vi.mock("@/lib/auth/store-or-staff.server", () => ({ requireStoreOrStaff: mocks.access }));
vi.mock("../../app-center.data", () => ({ isStoreChatOpen: mocks.open }));
vi.mock("../../apps-action.lib", () => ({ afterAppChange: mocks.changed }));
vi.mock("./chat-products.data", () => ({ chatProductOptions: vi.fn(async () => [{ id: "p", title: "Candle" }]) }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "ar" }));

import * as actions from "./tallaby-chat.server";

// What the page sends is never the scope: the checked store is.
const SENT = "store-from-the-page";
const SCOPE = { accountId: "owner", siteId: "checked-store" };
const ID = "3f0e2c1a-8a0f-4b53-9c1e-2a7d5b8f6e10";
const ENTRY = { question: "س", answer: "ج", isButton: false };

const all: [string, () => Promise<unknown>][] = [
  ["switch", () => actions.setTallabyChatOn(SENT, true)],
  ["settings", () => actions.saveTallabyChatSettings(SENT, DEFAULT_CHAT_SETTINGS)],
  ["answer", () => actions.saveChatAnswer(SENT, ENTRY, null)],
  ["delete", () => actions.deleteChatAnswer(SENT, ID)],
  ["chats", () => actions.loadChatConversations(SENT, null)],
  ["unanswered", () => actions.loadChatUnanswered(SENT, null)],
  ["chat", () => actions.loadChatConversation(SENT, ID)],
  ["clear", () => actions.clearChatUnanswered(SENT, ID)],
];
const work = () => [...Object.values(mocks.chat), mocks.install, mocks.changed];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.permissions = ["integrations.manage", "customers.view"];
  mocks.open.mockResolvedValue(true);
  mocks.access.mockImplementation(async () => ({ actor: { permissions: mocks.permissions }, seller: { sellerId: "owner", userId: "actor" }, store: { id: "checked-store" } }));
  mocks.chat.saveKnowledge!.mockResolvedValue({ ok: true, id: ID });
});

describe("Tallaby Chat's actions (F-206b)", () => {
  it("do nothing for a store the person can't manage, or that isn't in the pilot", async () => {
    for (const refuse of [() => mocks.access.mockRejectedValue(Object.assign(new Error(), { code: "not_found" })), () => (mocks.access.mockResolvedValue({ actor: { permissions: mocks.permissions }, seller: { sellerId: "owner", userId: "actor" }, store: { id: "x" } }), mocks.open.mockResolvedValue(false))]) {
      refuse();
      for (const [name, run] of all) expect(await run(), name).toEqual({ success: false, error: "notFound" });
      expect(await actions.findChatProducts(SENT, { query: "" })).toEqual([]);
    }
    for (const call of work()) expect(call).not.toHaveBeenCalled();
  });

  it("show shoppers' chats only to someone who may see customers", async () => {
    mocks.permissions = ["integrations.manage"];
    for (const [name, run] of all) expect(await run(), name).toMatchObject({ success: !["chats", "unanswered", "chat", "clear"].includes(name) });
    for (const read of ["listConversations", "listUnanswered", "readConversation", "clearUnanswered"]) expect(mocks.chat[read]).not.toHaveBeenCalled();
  });

  it("use the checked store, and ask for a store that can be changed before every write", async () => {
    for (const [, run] of all) expect(await run()).toMatchObject({ success: true });
    for (const call of Object.values(mocks.chat)) expect(call.mock.calls[0]![0]).toEqual(SCOPE);
    expect(mocks.install).toHaveBeenCalledWith({ sellerId: "owner", storeId: "checked-store", appKey: "tallaby_chat", actorId: "actor" });
    expect(mocks.access.mock.calls.map(([, permission, options]) => [permission, options.forWrite])).toEqual([true, true, true, true, false, false, false, true].map((write) => ["integrations.manage", write]));
  });

  it("pause without removing the app, and refuse what isn't a setting or an answer", async () => {
    await actions.setTallabyChatOn(SENT, false);
    expect(mocks.install).not.toHaveBeenCalled();
    expect(mocks.chat.setChatPaused).toHaveBeenCalledWith(SCOPE, true);
    expect(await actions.saveTallabyChatSettings(SENT, { ...DEFAULT_CHAT_SETTINGS, perVisitorDaily: 5000 })).toEqual({ success: false, error: "invalid" });
    expect(await actions.saveChatAnswer(SENT, { ...ENTRY, answer: "" }, null)).toEqual({ success: false, error: "invalid" });
    expect(await actions.saveChatAnswer(SENT, ENTRY, "not-an-id")).toEqual({ success: false, error: "invalid" });
    mocks.chat.saveKnowledge!.mockResolvedValue({ ok: false, error: "limit" });
    expect(await actions.saveChatAnswer(SENT, ENTRY, null)).toEqual({ success: false, error: "limit" });
  });
});
