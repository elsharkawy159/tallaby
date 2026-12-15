import { renderToString } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { SectionInstance } from "@workspace/store-sections";
import { EditorAdapterProvider } from "../adapter.client";
import type { EditorAdapter } from "../adapter.types";
import { createEditorCommands } from "../lib/editor-commands.lib";
import { phoneBarInfo, runOnSection } from "../lib/phone-bar.lib";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { createEditorStore } from "../state/editor.store";
import { PhoneActionBar } from "./phone-action-bar.client";

const CAPABILITIES = {
  pages: true,
  templates: true,
  forms: true,
  explore: true,
  mediaLibrary: true,
  revisions: true,
  unpublish: true,
  preview: true,
  industrySwitcher: false,
  designSystem: true,
  publishLabel: "site",
} as const;
const withAgent = { capabilities: CAPABILITIES, agent: { turn: vi.fn() } } as unknown as EditorAdapter;
const withoutAgent = { capabilities: CAPABILITIES } as unknown as EditorAdapter;

type Tree = NonNullable<SectionInstance["componentTree"]>;
const n = (id: string, type: string, props: Record<string, unknown> = {}, children: Tree = []): Tree[number] => ({ id, type, props, children }) as Tree[number];
const section = (id: string): SectionInstance => ({
  id,
  sectionId: "custom-section",
  version: 1,
  props: {},
  componentTree: [n(`root-${id}`, "section", {}, [n(`text-${id}`, "text", { text: { en: "Hi", ar: "أهلًا" } })])],
});
const header: SectionInstance = { ...section("h"), id: "h" };

const editor = () =>
  createEditorStore({
    pages: [{ id: "p1", slug: "", isHome: true, name: { en: "Home" }, seo: {}, showInNav: true, content: { sections: [section("a"), section("b"), section("c")] }, version: 1 }],
    header,
    footer: null,
    designSystem: { colors: {}, typography: {}, spacing: {} },
    designVersion: 1,
    chromeVersion: 1,
    defaultLocale: "ar",
  });

function render(node: ReactNode, adapter: EditorAdapter = withAgent, locale: "en" | "ar" = "en"): string {
  return renderToString(
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : ar} timeZone="Africa/Cairo">
      <EditorAdapterProvider adapter={adapter}>{node}</EditorAdapterProvider>
    </NextIntlClientProvider>,
  ).replace(/<!-- -->/g, "");
}

describe("phoneBarInfo (F-147h)", () => {
  it("is null with nothing selected", () => {
    expect(phoneBarInfo(editor().getState(), "en")).toBeNull();
  });

  it("names the section first and the tapped element under it", () => {
    const store = editor();
    store.getState().select({ target: "page", sectionId: "b", nodeId: "text-b" });
    const info = phoneBarInfo(store.getState(), "en");
    expect(info?.title).toBe("Custom section");
    expect(info?.detail).not.toBe("");
    expect(info?.section).toEqual({ id: "b", index: 1, count: 3, hidden: false });
  });

  it("has no section actions for the header", () => {
    const store = editor();
    store.getState().select({ target: "header" });
    expect(phoneBarInfo(store.getState(), "en")).toMatchObject({ section: null });
  });

  it("moves the whole section when an element in it was tapped", () => {
    const store = editor();
    const commands = createEditorCommands(store);
    store.getState().select({ target: "page", sectionId: "b", nodeId: "text-b" });
    runOnSection(store, () => commands.move(-1));
    expect(store.getState().pages[0]!.content.sections.map((s) => s.id)).toEqual(["b", "a", "c"]);
    expect(store.getState().selection).toEqual({ target: "page", sectionId: "b" });
  });

  it("does nothing for the header", () => {
    const store = editor();
    const run = vi.fn();
    store.getState().select({ target: "header" });
    runOnSection(store, run);
    expect(run).not.toHaveBeenCalled();
  });

  it("reports a hidden section", () => {
    const store = editor();
    const commands = createEditorCommands(store);
    store.getState().select({ target: "page", sectionId: "a" });
    commands.toggleHidden();
    expect(phoneBarInfo(store.getState(), "en")?.section?.hidden).toBe(true);
  });
});

describe("phone action bar (F-147h)", () => {
  const bar = (store = editor(), readOnly = false, adapter?: EditorAdapter, locale: "en" | "ar" = "en") => {
    // Server rendering reads the initial state; this one starts from the selection set above.
    store.getInitialState = store.getState;
    return render(<PhoneActionBar store={store} commands={createEditorCommands(store)} uiLocale={locale} readOnly={readOnly} onEdit={() => {}} />, adapter, locale);
  };

  it("shows big labelled section buttons, Move up off for the first section", () => {
    const store = editor();
    store.getState().select({ target: "page", sectionId: "a", nodeId: "text-a" });
    const html = bar(store);
    for (const label of ["Edit", "Ask AI", "Up", "Down", "Hide", "Delete"]) expect(html).toContain(`>${label}</span>`);
    expect(html).toMatch(/aria-label="Move section up" disabled=""/);
    expect(html).not.toMatch(/aria-label="Move section down" disabled=""/);
  });

  it("is in Arabic for Arabic sellers", () => {
    const store = editor();
    store.getState().select({ target: "page", sectionId: "b" });
    const html = bar(store, false, withAgent, "ar");
    for (const label of ["تعديل", "لأعلى", "لأسفل", "إخفاء", "حذف"]) expect(html).toContain(`>${label}</span>`);
  });

  it("offers only Edit (and AI) for the header, and no AI without the host's agent", () => {
    const store = editor();
    store.getState().select({ target: "header" });
    const html = bar(store, false, withoutAgent);
    expect(html).toContain(">Edit</span>");
    expect(html).not.toContain("Ask AI");
    expect(html).not.toContain("Move section up");
  });

  it("keeps a read-only editor to Edit", () => {
    const store = editor();
    store.getState().select({ target: "page", sectionId: "b" });
    const html = bar(store, true);
    expect(html).toContain(">Edit</span>");
    expect(html).not.toContain("Delete section");
    expect(html).not.toContain("Ask AI");
  });
});
