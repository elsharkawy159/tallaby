import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ available: true, builder: true, configured: true, switches: {} as Record<string, boolean | Error> }));

vi.mock("@workspace/ai", () => ({ aiConfigured: () => mocks.configured }));
vi.mock("@/components/dashboard/sidebar.config", () => ({ storeBuilderEnabled: () => mocks.builder }));
vi.mock("@/lib/stores/platform-switches.server", () => ({
  isSwitchOn: async (key: string) => {
    const value = mocks.switches[key] ?? false;
    if (value instanceof Error) throw value;
    return value;
  },
}));
vi.mock("../../editor-entry.lib", () => ({
  get CODE_EDITOR_AI_AVAILABLE() {
    return mocks.available;
  },
}));

const { codeEditorAiEnabled, codeEditorAiSwitchedOn } = await import("./code-editor-ai-gate.server");

describe("the Code Editor AI gate (the page's panel and the turn share it)", () => {
  beforeEach(() => {
    Object.assign(mocks, { available: true, builder: true, configured: true, switches: { editor_agent: true, code_sections: true, code_blocks: true } });
  });

  it("is on only with everything on", async () => {
    expect(await codeEditorAiEnabled("s1")).toBe(true);
    expect(await codeEditorAiSwitchedOn("s1")).toBe(true);
  });

  it.each([
    ["off in code", () => (mocks.available = false)],
    ["no website builder for the seller", () => (mocks.builder = false)],
    ["editor_agent off", () => (mocks.switches.editor_agent = false)],
    ["code_sections off", () => (mocks.switches.code_sections = false)],
    ["code_blocks failed to read", () => (mocks.switches.code_blocks = new Error("db"))],
  ])("is off when %s", async (_name, change) => {
    change();
    expect(await codeEditorAiSwitchedOn("s1")).toBe(false);
    expect(await codeEditorAiEnabled("s1")).toBe(false);
  });

  it("hides the panel without an AI provider (the turn answers aiUnavailable)", async () => {
    mocks.configured = false;
    expect(await codeEditorAiSwitchedOn("s1")).toBe(true);
    expect(await codeEditorAiEnabled("s1")).toBe(false);
  });
});
