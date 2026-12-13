import { describe, expect, it, vi } from "vitest";
import { parseBuilderState, type BuilderState } from "./builder.dto";

/**
 * The first builder's template list (`withShortlist`): it offers what the
 * builder can fill (`builderOffers`, plan task 7), checked with the niche the
 * build installs with (`state.nicheId`, read again by `installTarget`).
 */
const mocks = vi.hoisted(() => ({ builderOffers: vi.fn() }));
vi.mock("@workspace/lib/billing/server", () => ({ getBillingState: vi.fn() }));
vi.mock("@workspace/ai", () => ({ aiConfigured: () => true, aiErrorKind: () => "busy", generateStructured: vi.fn() }));
vi.mock("./builder.store.server", () => ({ checkModelCall: vi.fn(), claimFreeBuild: vi.fn(), saveBuild: vi.fn(), giveCreditBack: vi.fn() }));
vi.mock("@workspace/store-sections/templates", async (importOriginal) => ({ ...(await importOriginal<object>()), builderOffers: mocks.builderOffers }));

const { CODE_TEMPLATES } = await import("@workspace/store-sections/templates");
const { withShortlist } = await import("./builder-chat.server");

const atTemplate = (patch: Partial<BuilderState>): BuilderState => ({
  ...parseBuilderState({}),
  name: "Noor",
  about: "dresses",
  industryId: "fashion",
  contact: { phone: "01012345678", whatsapp: null, email: null },
  socialDone: true,
  briefConfirmed: true,
  logoDone: true,
  ...patch,
});

describe("withShortlist (first builder)", () => {
  it("offers only templates the builder can fill, for the niche it installs with", () => {
    const refused = CODE_TEMPLATES.filter((template) => template.category === "fashion").slice(0, 2).map((template) => template.key);
    mocks.builderOffers.mockImplementation((template: { key: string }) => !refused.includes(template.key));
    const state = withShortlist(atTemplate({ nicheId: "dresses" }), "seed");
    expect(state.shortlist).toHaveLength(3);
    for (const key of refused) expect(state.shortlist).not.toContain(key);
    expect(mocks.builderOffers).toHaveBeenCalledTimes(CODE_TEMPLATES.length);
    for (const [, niche] of mocks.builderOffers.mock.calls) expect(niche).toBe("dresses");
  });

  it("asks with no niche when the build has none (a first-builder build installs no edition)", () => {
    mocks.builderOffers.mockClear().mockReturnValue(true);
    withShortlist(atTemplate({}), "seed");
    for (const [, niche] of mocks.builderOffers.mock.calls) expect(niche).toBeNull();
  });
});
