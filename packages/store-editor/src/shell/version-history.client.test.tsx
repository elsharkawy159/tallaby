import { renderToString } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@workspace/ui/components/tooltip";
import { EditorAdapterProvider } from "../adapter.client";
import type { EditorAdapter, EditorCapabilities } from "../adapter.types";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { createEditorStore } from "../state/editor.store";
import { versionHistory } from "./capabilities.lib";
import { EditorTopbar } from "./editor-topbar.client";

const SITE: EditorCapabilities = {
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
};

const revisions = { list: vi.fn(), restore: vi.fn(), discard: vi.fn() } as unknown as NonNullable<EditorAdapter["revisions"]>;

describe("versionHistory (F-147f)", () => {
  it("offers the host's versions for a whole site", () => {
    expect(versionHistory({ capabilities: SITE, revisions })).toBe(revisions);
  });

  it("is hidden when the host has no revisions methods", () => {
    expect(versionHistory({ capabilities: SITE })).toBeNull();
  });

  it("is hidden when the host turns the capability off", () => {
    expect(versionHistory({ capabilities: { ...SITE, revisions: false }, revisions })).toBeNull();
  });

  it("is hidden for template and section editing", () => {
    expect(versionHistory({ capabilities: { ...SITE, publishLabel: "templateVersion" }, revisions })).toBeNull();
    expect(versionHistory({ capabilities: { ...SITE, publishLabel: "section" }, revisions })).toBeNull();
  });
});

function renderTopbar(onShowHistory: (() => void) | undefined, locale: "ar" | "en" = "en"): string {
  const store = createEditorStore({
    pages: [{ id: "home", slug: "", isHome: true, name: { en: "Home" }, seo: {}, showInNav: true, content: { sections: [] }, version: 1 }],
    header: null,
    footer: null,
    designSystem: { colors: {}, typography: {}, spacing: {} },
    designVersion: 1,
    chromeVersion: 1,
    defaultLocale: "en",
    industry: undefined,
  });
  const adapter = { capabilities: SITE, revisions } as unknown as EditorAdapter;
  return renderToString(
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : ar} timeZone="Africa/Cairo">
      <EditorAdapterProvider adapter={adapter}>
        <TooltipProvider>
          <EditorTopbar
            store={store}
            storeId="00000000-0000-4000-8000-000000000001"
            storeUrl="https://demo.tallaby.com"
            locales={["ar", "en"]}
            uiLocale={locale}
            saveStatus="saved"
            onRetrySave={() => {}}
            previewEnabled={false}
            preview={{ open: () => {}, opening: false }}
            readOnly={false}
            publishing={false}
            isLive
            hasChanges={false}
            onPublish={() => {}}
            onShowShortcuts={() => {}}
            onShowHistory={onShowHistory}
          />
        </TooltipProvider>
      </EditorAdapterProvider>
    </NextIntlClientProvider>,
  );
}

describe("Top bar version history entry", () => {
  it("shows the button when the editor passes a handler", () => {
    expect(renderTopbar(() => {})).toContain(`aria-label="${en.storeEditor.history.action}"`);
    expect(renderTopbar(() => {}, "ar")).toContain(`aria-label="${ar.storeEditor.history.action}"`);
  });

  it("shows nothing without one (the host has no versions)", () => {
    expect(renderTopbar(undefined)).not.toContain(en.storeEditor.history.action);
  });
});
