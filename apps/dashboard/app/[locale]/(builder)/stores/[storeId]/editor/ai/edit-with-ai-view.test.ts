import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import editorAr from "@workspace/store-editor/messages/ar.json";
import editorEn from "@workspace/store-editor/messages/en.json";
import type { EditorAssistantApi } from "@workspace/store-editor/editor.client";
import dashboardAr from "@/messages/ar.json";
import dashboardEn from "@/messages/en.json";
import type { EditWithAiError } from "./server/edit-with-ai.dto";
import { createEditWithAiChat, type ChatActions, type EditWithAiView, type ProposalView } from "./edit-with-ai-chat.lib";

// As the app serves them: the editor package's strings merged into the dashboard's (i18n/request.tsx).
const ar = { ...dashboardAr, ...editorAr };
const en = { ...dashboardEn, ...editorEn };

// No server, browser client or app router in a unit test.
vi.mock("@/supabase/client", () => ({ createClient: () => ({}), supabase: {} }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => createElement("a", { href, ...rest }, children),
  useRouter: () => ({ push: vi.fn() }),
  getPathname: ({ href, locale }: { href: string; locale: string }) => (locale === "ar" ? href : `/${locale}${href}`),
}));

const { ConfirmCard, ErrorText, ImportCard, ReplyExtra } = await import("./edit-with-ai-messages.client");
const { CreditsChip, EditWithAiPanel } = await import("./edit-with-ai-panel.client");

const render = (node: ReactNode, locale: "ar" | "en" = "en") =>
  renderToStaticMarkup(createElement(NextIntlClientProvider, { locale, timeZone: "Africa/Cairo", messages: locale === "ar" ? ar : en } as never, node));

const noop = () => {};

const ERRORS: EditWithAiError[] = [
  "notFound",
  "readOnly",
  "aiUnavailable",
  "rateLimited",
  "invalidInput",
  "attachmentInvalid",
  "aiDailyLimit",
  "aiNoCredits",
  "aiFailed",
  "draftChanged",
  "actionExpired",
  "actionRunning",
  "actionFailed",
  "uploadUnavailable",
  "generic",
];

describe("error texts", () => {
  it.each(["ar", "en"] as const)("every server error code has its own text in %s", (locale) => {
    const texts = ERRORS.map((error) => render(createElement(ErrorText, { error }), locale));
    for (const html of texts) {
      expect(html).not.toMatch(/editWithAi\.errors/);
      expect(html.length).toBeGreaterThan(10);
    }
    expect(new Set(texts).size).toBe(ERRORS.length);
  });

  it("no credits links to the plan page; the unsaved-changes text says to reload the page", () => {
    expect(render(createElement(ErrorText, { error: "aiNoCredits" }))).toContain('href="/settings/plan"');
    expect(render(createElement(ErrorText, { error: "draftChanged" }))).toContain("your message wasn&#x27;t sent. Reload the page");
  });

  it("an unknown code is the generic text", () => {
    expect(render(createElement(ErrorText, { error: "somethingNew" as EditWithAiError }))).toBe("Something went wrong. Try again.");
  });
});

const card = (patch: Partial<ProposalView> = {}): ProposalView => ({
  actionId: "act_aaaaaaaaaaaaaaaaaaaaaa",
  tool: "save_shipping_zone",
  skill: "shipping",
  card: {
    title: "agent.card.shipping.editZone.title",
    params: { name: "Cairo" },
    lines: [
      { key: "agent.card.shipping.price", params: { price: "50.00" } },
      { key: "agent.card.shipping.days", params: { min: 1, max: 3 } },
    ],
    risk: "high",
  },
  credits: 1,
  expiresAt: "2026-11-26T12:00:00Z",
  status: "pending",
  ...patch,
});

describe("confirm cards", () => {
  it("shows the title and lines from agent.card.*, the risk note, Confirm and Cancel", () => {
    const html = render(createElement(ConfirmCard, { proposal: card(), storeId: "s1", onConfirm: noop, onCancel: noop }));
    expect(html).toContain("Change the delivery zone &quot;Cairo&quot;");
    expect(html).toContain("Delivery price: EGP 50.00");
    expect(html).toContain("Delivery time: 1 to 3 days");
    expect(html).toContain("Check carefully");
    expect(html).toContain(">Confirm<");
    expect(html).toContain(">Cancel<");
    expect(html).toContain("1 AI credit when you confirm");
  });

  it("names a social platform and renders Arabic", () => {
    const html = render(
      createElement(ConfirmCard, {
        proposal: card({ card: { title: "agent.card.settings.social.title", params: { platform: "instagram" }, lines: [], risk: "low" } }),
        storeId: "s1",
        onConfirm: noop,
        onCancel: noop,
      }),
      "ar",
    );
    expect(html).toContain("ضبط رابط إنستجرام");
    expect(html).not.toContain("راجع جيدًا");
  });

  it("after Confirm: the product made as a draft, with a link to it", () => {
    const html = render(createElement(ConfirmCard, { proposal: card({ status: "done", product: { id: "p1", live: false }, creditsUsed: 1 }), storeId: "s1", onConfirm: noop, onCancel: noop }));
    expect(html).toContain("Product created as a draft.");
    expect(html).toContain('href="/stores/s1/products/p1"');
    expect(html).not.toContain(">Confirm<");
  });

  it("a cancelled card has no buttons", () => {
    const html = render(createElement(ConfirmCard, { proposal: card({ status: "cancelled" }), storeId: "s1", onConfirm: noop, onCancel: noop }));
    expect(html).toContain("Cancelled. Nothing was changed.");
    expect(html).not.toContain(">Confirm<");
  });
});

describe("the import card", () => {
  it("links to the from-file import with the attached file, in the same tab", () => {
    const href = "/stores/s1/products/add/from-file?aiFile=seller%2Fstore%2Fa.csv";
    const html = render(createElement(ImportCard, { card: { kind: "import_products", fileRef: "seller/store/a.csv", fileName: "a.csv", href } }));
    expect(html).toContain(`href="${href.replace(/&/g, "&amp;")}"`);
    expect(html).not.toContain('target="_blank"');
    expect(html).toContain("This chat stays here");
  });
});

describe("a reply's extras", () => {
  const extras = (patch: Partial<EditWithAiView> = {}): EditWithAiView => ({
    siteChanges: { lines: ["Changed the hero photo"] },
    proposals: [],
    cards: [],
    rejected: 2,
    links: [],
    ...patch,
  });
  const extra = (patch: Partial<EditWithAiView> = {}, locale: "ar" | "en" = "en") => render(createElement(ReplyExtra, { view: extras(patch), storeId: "s1", onConfirm: noop, onCancel: noop }), locale);

  it("shows the checklist of changes and the skipped ones (Undo and credits are AiChat's)", () => {
    const html = extra();
    expect(html).toContain("Changed on your website");
    expect(html).toContain("Changed the hero photo");
    expect(html).toContain("2 changes couldn&#x27;t be made.");
    expect(html).not.toContain(">Undo<");
  });

  it("links to the dashboard page that does what the chat couldn't, in a new tab", () => {
    const links = [{ key: "coupons", href: "/coupons" }, { key: "domain", href: "/stores/s1/website/domain" }] as EditWithAiView["links"];
    const html = extra({ siteChanges: null, links });
    expect(html).toContain('href="/coupons"');
    expect(html).toContain(">Coupons<");
    expect(html).toContain('href="/stores/s1/website/domain"');
    expect(html).toContain('target="_blank"');
    expect(extra({ links }, "ar")).toContain("الكوبونات");
    // A link that isn't a dashboard path is never rendered.
    expect(extra({ links: [{ key: "coupons", href: "https://evil.example" as "/x" }] })).not.toContain("evil.example");
  });

  it("says when the website changed meanwhile and nothing was applied", () => {
    const stale = extra({ siteChanges: { lines: [], stale: true } });
    expect(stale).toContain("Your website changed while the AI was working");
    expect(stale).not.toContain("Changed on your website");
  });

  it("shows confirm cards", () => {
    expect(extra({ proposals: [card()] })).toContain(">Confirm<");
  });

  it("shows the translate card with its price, only where it can run, in both languages", () => {
    const cards: EditWithAiView["cards"] = [{ kind: "translate_site", batches: 2, credits: 2 }];
    const view = (locale: "ar" | "en") =>
      render(createElement(ReplyExtra, { view: extras({ siteChanges: null, cards }), storeId: "s1", onConfirm: noop, onCancel: noop, onTranslate: async () => ({ ok: true as const, translated: 0, left: 0, reloading: false }) }), locale);
    const en = view("en");
    expect(en).toContain("Translate your site");
    expect(en).toContain(">Translate<");
    expect(en).toContain("Up to 2 AI credits");
    const ar = view("ar");
    expect(ar).toContain("ترجمة موقعك");
    expect(ar).not.toMatch(/editWithAi\./);
    // Without the editor's translation the card isn't shown.
    expect(extra({ siteChanges: null, cards })).not.toContain("Translate your site");
  });

  it("shows the builder card, opening the AI Store Builder in a new tab", () => {
    const cards: EditWithAiView["cards"] = [{ kind: "open_builder", href: "/ai-builder" }];
    const html = extra({ siteChanges: null, cards });
    expect(html).toContain('href="/ai-builder"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain("Open the builder");
    expect(extra({ siteChanges: null, cards }, "ar")).toContain("افتح المنشئ");
  });
});

describe("the credits chip", () => {
  it("shows the number left with an accessible label, linking to the plan page", () => {
    const html = render(createElement(CreditsChip, { credits: 42 }));
    expect(html).toContain('href="/settings/plan"');
    expect(html).toContain('aria-label="42 AI credits left"');
    expect(html).toContain(">42<");
    expect(html).not.toContain("bg-accent-soft");
  });

  it("warns at 3 or fewer and offers credits at none", () => {
    expect(render(createElement(CreditsChip, { credits: 3 }))).toContain("bg-accent-soft");
    expect(render(createElement(CreditsChip, { credits: 1 }))).toContain('aria-label="1 AI credit left"');
    const none = render(createElement(CreditsChip, { credits: 0 }));
    expect(none).toContain('aria-label="No AI credits left"');
    expect(none).toContain("Get AI credits");
  });

  it("reads in Arabic", () => {
    expect(render(createElement(CreditsChip, { credits: 2 }), "ar")).toContain("بقي رصيدان من الذكاء الاصطناعي");
  });
});

describe("the chat panel", () => {
  const editor = (patch: Partial<EditorAssistantApi> = {}): EditorAssistantApi => ({
    readOnly: false,
    compact: false,
    pageId: "22222222-2222-4222-8222-222222222222",
    contentLocale: "en",
    mention: null,
    target: { kind: "page" },
    clearMention: noop,
    flush: async () => true,
    applyTurn: () => ({ applied: [], undoMarker: null, stale: false }),
    canUndo: () => false,
    undo: noop,
    canGoBack: () => false,
    goBack: noop,
    hasTarget: () => false,
    refreshData: noop,
    showCanvas: noop,
    showChange: noop,
    placePhoto: async () => ({ ok: true as const }),
    ...patch,
  });
  const panel = (api: EditorAssistantApi, credits: number | null = 12, stored?: string) => {
    const chat = createEditWithAiChat({
      uiLocale: "en",
      stream: vi.fn(),
      actions: {} as ChatActions,
      uploadFile: vi.fn(),
      ...(stored && { storage: { getItem: () => stored, setItem: noop }, storageKey: "k" }),
      context: () => ({}),
      flush: async () => true,
      applySiteTurn: vi.fn(),
      canUndo: () => false,
      undo: noop,
    });
    return render(createElement(EditWithAiPanel, { api, apiRef: { current: null }, chat, storeId: "s1", credits }));
  };

  it("starts with the suggestions and the credits left, and has no top bar of its own", () => {
    const html = panel(editor());
    for (const chip of ["Improve this page", "Change the main photo", "Add an FAQ section", "Add a customer reviews section", "Change the announcement bar"]) expect(html).toContain(chip);
    expect(html).toContain('aria-label="12 AI credits left"');
    expect(html).toContain('aria-label="Attach photos or files"');
    expect(html).not.toContain("<header");
    expect(html).not.toContain("<iframe");
    // The canvas is beside the chat from lg up: no Preview button.
    expect(html).not.toContain(">Preview<");
    expect(html).not.toContain("Clear chat");
  });

  it("shows a stored conversation with the reply's changes and cards, and Clear chat", () => {
    const stored = JSON.stringify({
      messages: [
        { id: "u", role: "user", text: "Change the hero" },
        { id: "a", role: "assistant", text: "Done!", status: "done", step: null, creditsUsed: 1, view: { siteChanges: { lines: ["Changed the hero photo"] }, proposals: [card()], cards: [], rejected: 0, links: [] } },
      ],
      draft: "",
    });
    const html = panel(editor(), 12, stored);
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("Change the hero");
    expect(html).toContain("Done!");
    expect(html).toContain("Changed the hero photo");
    expect(html).toContain("Change the delivery zone &quot;Cairo&quot;");
    expect(html).toContain("Clear chat");
  });

  it("shows the photos and files in the seller's own message, also when the turn failed", () => {
    const stored = JSON.stringify({
      messages: [
        { id: "u", role: "user", text: "Use this photo", extra: { attachments: [{ kind: "image", name: "hero.jpg", url: "https://cdn/hero.jpg" }, { kind: "file", name: "products.csv" }] } },
        { id: "e", role: "error", error: "aiFailed" },
      ],
      draft: "",
    });
    const html = panel(editor(), 12, stored);
    // Between the message's text and the error: inside the seller's bubble.
    const bubble = html.slice(html.indexOf("Use this photo"), html.indexOf('role="alert"'));
    expect(bubble).toContain('src="https://cdn/hero.jpg"');
    expect(bubble).toContain('alt="hero.jpg"');
    expect(bubble).toContain("products.csv");
    expect(html).toContain("The AI couldn&#x27;t finish that.");
    // Its photo is gone after a reload, so it can't be sent again as it was.
    expect(html).not.toContain("Try again</button>");
  });

  it("hides the credits while billing is off", () => {
    expect(panel(editor(), null)).not.toContain("AI credits left");
  });

  it("shows the section selected on the canvas as a chip that can be removed", () => {
    const html = panel(editor({ mention: { key: "page:s-hero", ref: { target: "page", sectionId: "s-hero" }, label: "Hero", context: "Home", kind: "tree" }, target: { kind: "page", sectionId: "s-hero" } }));
    expect(html).toContain(">Hero<");
    expect(html).toContain("Remove the section from the message");
    expect(html).toContain("What should change in “Hero”?");
    // The empty chat's ideas are about that section, not the page.
    expect(html).toContain("Write better text");
    expect(html).not.toContain("Add an FAQ section");
  });

  it("below lg the chat fills the screen and a Preview button opens the canvas", () => {
    expect(panel(editor({ compact: true }))).toContain("Preview</button>");
  });

  it("offers Try again only for errors that can pass", () => {
    const failed = (error: string) => panel(editor(), 12, JSON.stringify({ messages: [{ id: "u", role: "user", text: "Bigger" }, { id: "e", role: "error", error }], draft: "" }));
    expect(failed("aiFailed")).toContain("Try again</button>");
    expect(failed("aiNoCredits")).not.toContain("Try again</button>");
    expect(failed("aiDailyLimit")).not.toContain("Try again</button>");
  });

  it("See the change shows below lg only, under a reply that changed the site", () => {
    const stored = (siteChanges: object | null) => JSON.stringify({ messages: [{ id: "a", role: "assistant", text: "Done!", status: "done", step: null, view: { siteChanges, proposals: [], cards: [], rejected: 0, links: [] } }], draft: "" });
    const change = { lines: ["Changed a text"], pageId: "22222222-2222-4222-8222-222222222222", changed: null };
    expect(panel(editor({ compact: true }), 12, stored(change))).toContain("See the change");
    expect(panel(editor(), 12, stored(change))).not.toContain("See the change");
    expect(panel(editor({ compact: true }), 12, stored(null))).not.toContain("See the change");
  });

  it("a read-only store can't send", () => {
    const html = panel(editor({ readOnly: true }));
    expect(html).toContain("the chat is read-only");
    expect(html).not.toContain("<textarea");
  });
});
