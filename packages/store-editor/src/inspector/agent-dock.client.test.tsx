import { renderToString } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { SECTION_OP_REJECT_CODES } from "@workspace/store-sections/agent";
import { EditorAdapterProvider } from "../adapter.client";
import type { EditorAdapter, EditorAgentTurnView } from "../adapter.types";
import { agentChatOf, type AgentSidebarView } from "../lib/editor-agent-chat.lib";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { createEditorStore } from "../state/editor.store";
import { AgentDock, AgentReplyExtra, AgentSuggestions, agentErrorKey, agentRejectKey } from "./agent-dock.client";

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

function render(node: ReactNode, adapter: EditorAdapter = withAgent, locale: "en" | "ar" = "en"): string {
  return renderToString(
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : ar} timeZone="Africa/Cairo">
      <EditorAdapterProvider adapter={adapter}>{node}</EditorAdapterProvider>
    </NextIntlClientProvider>,
  );
}

const editor = () =>
  createEditorStore({
    pages: [{ id: "p1", slug: "", isHome: true, name: { en: "Home" }, seo: {}, showInNav: true, content: { sections: [] }, version: 1 }],
    header: null,
    footer: null,
    designSystem: { colors: {}, typography: {}, spacing: {} },
    designVersion: 1,
    chromeVersion: 1,
    defaultLocale: "ar",
  });

const text = (html: string) => html.replace(/<!-- -->/g, "");

const turnView = (extra: Partial<EditorAgentTurnView> = {}): EditorAgentTurnView => ({ reply: "Done", ops: [], applied: [], rejected: [], previews: {}, creditsUsed: 0, ...extra });
const sidebarView = (turn: Partial<EditorAgentTurnView>, outcome?: AgentSidebarView["outcome"]): AgentSidebarView => ({
  turn: turnView(turn),
  request: { pageId: "p1", target: { kind: "page" }, contentLocale: "ar" },
  ...(outcome && { outcome }),
});

describe("agent dock", () => {
  it("is hidden without the host's agent, and for a read-only editor", () => {
    expect(render(<AgentDock store={editor()} uiLocale="en" storeId="s1" />, withoutAgent)).toBe("");
    expect(render(<AgentDock store={editor()} uiLocale="en" storeId="s1" readOnly />)).toBe("");
    expect(render(<AgentDock store={editor()} uiLocale="en" storeId="s1" />)).toContain(en.storeEditor.agent.title);
  });

  it("starts folded, has no 'soon' badge, and one chat per editor", () => {
    const store = editor();
    const html = text(render(<AgentDock store={store} uiLocale="en" storeId="s1" />));
    expect(html).not.toMatch(/>Soon</);
    expect(html).toContain('aria-expanded="false"');
    expect(agentChatOf(store)).toBe(agentChatOf(store));
    expect(agentChatOf(store)).not.toBe(agentChatOf(editor()));
  });

  it("opens on the shared chat with the page's suggestions", () => {
    const store = editor();
    const dock = agentChatOf(store);
    dock.setOpen(true);
    // SSR reads the initial state.
    dock.ui.getInitialState = dock.ui.getState;
    const html = text(render(<AgentDock store={store} uiLocale="en" storeId="s1" />));
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain("Add an FAQ section");
    expect(html).toContain(en.storeEditor.agent.hint);
  });

  it("suggests by context: the selected section, or new sections for the page", () => {
    const mention = { key: "page:s1", ref: { target: "page" as const, sectionId: "s1" }, label: "Hero", context: "Home", kind: "tree" as const };
    const section = text(render(<AgentSuggestions mention={mention} contentLocale="ar" onPick={() => {}} />));
    expect(section).toContain("Make the title bigger");
    expect(section).toContain("Turn this into a code section");
    expect(section).toContain("Translate this section to English");
    const page = text(render(<AgentSuggestions mention={null} contentLocale="ar" onPick={() => {}} />));
    expect(page).toContain("Add an FAQ section");
    expect(page).toContain("Add a size guide");
    expect(page).toContain("Add a comparison table");
  });

  it("has a text in both languages for every host error, and the generic one for others", () => {
    for (const error of ["aiNoCredits", "aiDailyLimit", "rateLimited", "aiUnavailable", "aiFailed", "readOnly", "invalidInput", "invalidContent", "notFound", "generic"]) {
      expect(agentErrorKey(error)).toBe(error);
      expect((en.storeEditor.agent.errors as Record<string, string>)[error]).toBeTruthy();
      expect((ar.storeEditor.agent.errors as Record<string, string>)[error]).toBeTruthy();
    }
    expect(agentErrorKey("versionConflict")).toBe("generic");
  });

  it("has a friendly text for every reject code", () => {
    for (const code of SECTION_OP_REJECT_CODES) {
      expect(agentRejectKey(code)).toBe(code);
      expect((en.storeEditor.agent.rejects as Record<string, string>)[code]).toBeTruthy();
      expect((ar.storeEditor.agent.rejects as Record<string, string>)[code]).toBeTruthy();
    }
    expect(agentRejectKey("something_new")).toBe("other");
  });

  it("shows a reply's checklist and skipped items", () => {
    const html = text(render(<AgentReplyExtra view={sidebarView({ rejected: [{ index: 1, code: "bound_node" }] }, { applied: ["Changed a text"], stale: false })} />));
    expect(html).toContain("Changed a text");
    expect(html).toContain("Skipped: this text comes from your products, so change it there");
    expect(html).not.toContain("couldn&#x27;t make that change");
  });

  it("says so politely when nothing was applied, and when the page changed meanwhile", () => {
    const nothing = text(render(<AgentReplyExtra view={sidebarView({ rejected: [{ index: 0, code: "node_not_found" }] }, { applied: [], stale: false })} />));
    expect(nothing).toContain("couldn&#x27;t make that change");
    const stale = text(render(<AgentReplyExtra view={sidebarView({}, { applied: [], stale: true })} />));
    expect(stale).toContain("The page changed while I was working");
    expect(render(<AgentReplyExtra view={sidebarView({}, { applied: [], stale: false })} />)).toBe("");
  });
});
