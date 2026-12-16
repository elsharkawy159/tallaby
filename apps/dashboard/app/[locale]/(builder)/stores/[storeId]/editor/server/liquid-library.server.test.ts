import { beforeEach, describe, expect, it, vi } from "vitest";
import { LIQUID_LIBRARY, parseLiquidSource } from "@workspace/store-sections/liquid-library";
import type { ComponentNode, SectionInstance } from "@workspace/store-sections";

const calls: string[] = [];
const mocks = vi.hoisted(() => ({
  requireStore: vi.fn(),
  isSwitchOn: vi.fn(),
  loadLibraryStore: vi.fn(),
  findStoreFormIds: vi.fn(),
  libraryEntryInstance: vi.fn(),
}));

class FakeAccessError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

vi.mock("@/lib/auth/require-seller.server", () => ({ requireStore: mocks.requireStore, resolveStaffStore: async () => null, isAccessError: (error: unknown) => error instanceof FakeAccessError }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: mocks.isSwitchOn }));
vi.mock("./liquid-library.data", () => ({ loadLibraryStore: mocks.loadLibraryStore, findStoreFormIds: mocks.findStoreFormIds }));
vi.mock("@workspace/store-sections/liquid-library", async (original) => {
  const actual = await original<typeof import("@workspace/store-sections/liquid-library")>();
  mocks.libraryEntryInstance.mockImplementation(actual.libraryEntryInstance);
  return { ...actual, libraryEntryInstance: mocks.libraryEntryInstance };
});

const { buildLibrarySection } = await import("./liquid-library.server");

const STORE = "11111111-1111-4111-8111-111111111111";
const ALL_ON = ["code_sections", "code_blocks", "liquid_library"];
const on = (keys: string[]) =>
  mocks.isSwitchOn.mockImplementation(async (key: string) => {
    calls.push(key);
    return keys.includes(key);
  });

const ENTRY = LIQUID_LIBRARY[0]!.id;
const codeNode = (section: SectionInstance): ComponentNode => section.componentTree![0]!.children[0]!;

beforeEach(() => {
  vi.clearAllMocks();
  calls.length = 0;
  const sellerId = crypto.randomUUID();
  mocks.requireStore.mockImplementation(async () => {
    calls.push("requireStore");
    return { seller: { sellerId }, store: { id: STORE } };
  });
  on(ALL_ON);
  // An English-default store with no products, no category and no forms.
  mocks.loadLibraryStore.mockResolvedValue({ defaultLocale: "en", storeCategory: null, storeCategoryAr: null });
  mocks.findStoreFormIds.mockResolvedValue({});
});

describe("buildLibrarySection", () => {
  it("builds the entry as one code section with its source tag, for an English-default store with no products", async () => {
    const result = await buildLibrarySection(STORE, { entryId: ENTRY });
    if (!result.success) throw new Error(JSON.stringify(result));
    const { section } = result.data;
    expect(section.sectionId).toBe("custom-section");
    expect(parseLiquidSource(section.source)?.entryId).toBe(ENTRY);
    expect(codeNode(section).type).toBe("code");
    expect(String(codeNode(section).props.source)).not.toMatch(/<script/i);
    expect(mocks.libraryEntryInstance.mock.calls[0]?.[1]).toMatchObject({ defaultLocale: "en" });
  });

  it("checks the store, then the three switches, before reading the input", async () => {
    await buildLibrarySection(STORE, { entryId: ENTRY });
    expect(mocks.requireStore).toHaveBeenCalledWith(STORE, { forWrite: true });
    expect(calls.slice(0, 4)).toEqual(["requireStore", "code_sections", "code_blocks", "liquid_library"]);
  });

  it("refuses another seller's store and a read-only one", async () => {
    mocks.requireStore.mockRejectedValueOnce(new FakeAccessError("not_found"));
    expect(await buildLibrarySection(STORE, { entryId: ENTRY })).toEqual({ success: false, error: "notFound" });
    mocks.requireStore.mockRejectedValueOnce(new FakeAccessError("store_read_only"));
    expect(await buildLibrarySection(STORE, { entryId: ENTRY })).toEqual({ success: false, error: "readOnly" });
    expect(mocks.isSwitchOn).not.toHaveBeenCalled();
    expect(mocks.loadLibraryStore).not.toHaveBeenCalled();
  });

  it.each([["liquid_library"], ["code_sections"], ["code_blocks"]])("refuses while %s is off", async (off) => {
    on(ALL_ON.filter((key) => key !== off));
    expect(await buildLibrarySection(STORE, { entryId: ENTRY })).toEqual({ success: false, error: "notFound" });
    expect(mocks.loadLibraryStore).not.toHaveBeenCalled();
    expect(mocks.libraryEntryInstance).not.toHaveBeenCalled();
  });

  it("refuses an unknown entry and a bad input", async () => {
    expect(await buildLibrarySection(STORE, { entryId: "no-such-entry" })).toEqual({ success: false, error: "notFound" });
    expect(await buildLibrarySection(STORE, { entryId: 42 } as never)).toEqual({ success: false, error: "invalidInput" });
    expect(await buildLibrarySection(STORE, null as never)).toEqual({ success: false, error: "invalidInput" });
    expect(mocks.libraryEntryInstance).not.toHaveBeenCalled();
  });

  it("uses the store's default locale and industry from the store row, never the client's", async () => {
    mocks.loadLibraryStore.mockResolvedValue({ defaultLocale: "ar", storeCategory: "Fashion", storeCategoryAr: null });
    const result = await buildLibrarySection(STORE, { entryId: ENTRY, defaultLocale: "en", industry: "food" } as never);
    expect(result.success).toBe(true);
    expect(mocks.loadLibraryStore).toHaveBeenCalledWith(expect.any(String), STORE);
    const opts = mocks.libraryEntryInstance.mock.calls[0]?.[1] as { defaultLocale: string; industry?: string };
    expect(opts.defaultLocale).toBe("ar");
    expect(opts.industry).toBe("fashion");
  });

  it("gives every build a new section id", async () => {
    const a = await buildLibrarySection(STORE, { entryId: ENTRY });
    const b = await buildLibrarySection(STORE, { entryId: ENTRY });
    if (!a.success || !b.success) throw new Error("build failed");
    expect(a.data.section.id).not.toBe(b.data.section.id);
  });

  it("binds a newsletter entry to the store's newsletter form when it has one", async () => {
    mocks.findStoreFormIds.mockResolvedValue({ newsletter: "form-1" });
    const result = await buildLibrarySection(STORE, { entryId: "newsletter-classic" });
    if (!result.success) throw new Error(JSON.stringify(result));
    expect((codeNode(result.data.section).props.settings as Record<string, unknown>).form).toBe("form-1");
    expect(mocks.findStoreFormIds).toHaveBeenCalledWith(STORE, ["newsletter"]);
  });

  it("leaves a newsletter entry as it is when the store has no newsletter form", async () => {
    const result = await buildLibrarySection(STORE, { entryId: "newsletter-classic" });
    if (!result.success) throw new Error(JSON.stringify(result));
    expect((codeNode(result.data.section).props.settings as Record<string, unknown>).form ?? "").toBe("");
  });

  it("never looks for forms for an entry without a form setting", async () => {
    await buildLibrarySection(STORE, { entryId: ENTRY });
    expect(mocks.findStoreFormIds).not.toHaveBeenCalled();
  });
});
