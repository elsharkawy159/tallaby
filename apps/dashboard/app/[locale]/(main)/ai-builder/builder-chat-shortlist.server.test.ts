import { describe, expect, it, vi } from "vitest";
import { parseBuilderState, type BuilderState } from "./builder.dto";

/**
 * The first builder's template list (`withShortlist`): it offers what the
 * builder can install (`builderChoices`, plan task 7 and ROADMAP F-143m),
 * checked with the niche the build installs with (`state.nicheId`, read again
 * by `installTarget`).
 */
const mocks = vi.hoisted(() => ({ builderChoices: vi.fn() }));
vi.mock("@workspace/lib/billing/server", () => ({ getBillingState: vi.fn() }));
vi.mock("@workspace/ai", () => ({ aiConfigured: () => true, aiErrorKind: () => "busy", generateStructured: vi.fn() }));
vi.mock("./builder.store.server", () => ({ checkModelCall: vi.fn(), claimFreeBuild: vi.fn(), saveBuild: vi.fn(), giveCreditBack: vi.fn() }));
vi.mock("@workspace/store-sections/templates", async (importOriginal) => ({ ...(await importOriginal<object>()), builderChoices: mocks.builderChoices }));

const templates = await vi.importActual<typeof import("@workspace/store-sections/templates")>("@workspace/store-sections/templates");
const { CODE_TEMPLATES } = templates;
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
  it("offers only templates the builder can install, for the niche it installs with", () => {
    const refused = CODE_TEMPLATES.filter((template) => template.category === "fashion").slice(0, 2).map((template) => template.key);
    mocks.builderChoices.mockImplementation((all: typeof CODE_TEMPLATES) => all.filter((template) => !refused.includes(template.key)));
    const state = withShortlist(atTemplate({ nicheId: "dresses" }), "seed");
    expect(state.shortlist).toHaveLength(3);
    for (const key of refused) expect(state.shortlist).not.toContain(key);
    expect(mocks.builderChoices).toHaveBeenCalledTimes(1);
    expect(mocks.builderChoices).toHaveBeenLastCalledWith(CODE_TEMPLATES, "dresses");
  });

  it("asks with no niche when the build has none (a first-builder build installs no edition)", () => {
    mocks.builderChoices.mockClear().mockImplementation((all: typeof CODE_TEMPLATES) => all);
    withShortlist(atTemplate({}), "seed");
    expect(mocks.builderChoices).toHaveBeenLastCalledWith(CODE_TEMPLATES, null);
  });

  it("with no niche, still suggests the industry's Liquid themes, each installed with its own demo content (F-143m)", () => {
    mocks.builderChoices.mockClear().mockImplementation(templates.builderChoices);
    const state = withShortlist(atTemplate({ nicheId: null }), "seed");
    expect(state.shortlist).toHaveLength(3);
    // Fashion's templates are Liquid themes (F-146h): before F-143m a store with no niche got none of them.
    const themes = state.shortlist.filter((key) => templates.isLiquidTemplate(key));
    expect(themes.length).toBeGreaterThan(0);
    for (const key of themes) expect(templates.editionOnLook(key, null), key).toBeUndefined();
  });
});
