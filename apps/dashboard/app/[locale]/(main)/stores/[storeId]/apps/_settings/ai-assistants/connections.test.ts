import { beforeEach, describe, expect, it, vi } from "vitest";
import { AGENT_SCOPES } from "@workspace/lib/agents/scopes";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import { ACTIVITY_TONES, activityReasonKey, NAMED_TOOLS, toolLabelKey } from "./connections.lib";

const SELLER = "11111111-1111-4111-8111-111111111111";
const GRANT = "66666666-6666-4666-8666-666666666666";

const mocks = vi.hoisted(() => ({ revokeAgentGrant: vi.fn(), requireSeller: vi.fn(), log: vi.fn() }));
class FakeAccessError extends Error {}

vi.mock("@workspace/db/log", () => ({ logServerError: mocks.log }));
vi.mock("@workspace/lib/agents/server", () => ({ revokeAgentGrant: mocks.revokeAgentGrant }));
vi.mock("@/lib/auth/require-seller.server", () => ({
  requireSeller: mocks.requireSeller,
  isAccessError: (error: unknown) => error instanceof FakeAccessError,
}));

const { disconnectAssistant } = await import("./connections.server");

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireSeller.mockResolvedValue({ sellerId: SELLER });
  mocks.revokeAgentGrant.mockResolvedValue(true);
});

describe("disconnectAssistant", () => {
  it("disconnects only as the session's seller", async () => {
    expect(await disconnectAssistant(GRANT)).toEqual({ success: true });
    expect(mocks.revokeAgentGrant).toHaveBeenCalledWith(SELLER, GRANT);
  });

  it("says not found for another seller's connection, a bad id and no session", async () => {
    mocks.revokeAgentGrant.mockResolvedValue(false);
    expect(await disconnectAssistant(GRANT)).toEqual({ success: false, error: "notFound" });
    mocks.revokeAgentGrant.mockClear();
    expect(await disconnectAssistant("nope")).toEqual({ success: false, error: "notFound" });
    mocks.requireSeller.mockRejectedValue(new FakeAccessError());
    expect(await disconnectAssistant(GRANT)).toEqual({ success: false, error: "notFound" });
    expect(mocks.revokeAgentGrant).not.toHaveBeenCalled();
  });

  it("logs a failure and answers with a plain error", async () => {
    mocks.revokeAgentGrant.mockRejectedValue(new Error("db down"));
    expect(await disconnectAssistant(GRANT)).toEqual({ success: false, error: "generic" });
    expect(mocks.log).toHaveBeenCalledOnce();
  });
});

describe("assistant activity words", () => {
  it("names the tools it knows and groups the rest by what they do", () => {
    expect(toolLabelKey("create_product")).toEqual({ key: "create_product", named: true });
    expect(toolLabelKey("get_weather")).toEqual({ key: "otherRead", named: false });
    expect(toolLabelKey("launch_rocket")).toEqual({ key: "otherChange", named: false });
  });

  it("explains only refusals the seller can fix", () => {
    expect(activityReasonKey("scope_missing")).toBe("scope_missing");
    expect(activityReasonKey("internal_error")).toBeNull();
    expect(activityReasonKey(null)).toBeNull();
  });

  it("has words for every tool, permission and result", () => {
    for (const { agentConnections: m } of [ar, en]) {
      expect(Object.keys(m.tools).sort()).toEqual([...NAMED_TOOLS, "otherRead", "otherChange"].sort());
      expect(Object.keys(m.permissions).sort()).toEqual(AGENT_SCOPES.map((scope) => scope.replace(".", "_")).sort());
      expect(Object.keys(m.results).sort()).toEqual(Object.keys(ACTIVITY_TONES).sort());
    }
  });
});
