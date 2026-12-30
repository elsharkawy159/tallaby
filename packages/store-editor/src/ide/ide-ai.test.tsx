import { renderToString } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { pageFileId } from "@workspace/lib/store-sites/site-files";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { createAiChatStore } from "../ai-chat/ai-chat.store";
import type { AiChatTransport } from "../ai-chat/ai-chat.types";
import { HOME, fakeHost } from "./fake-host.test-utils";
import type { IdeAi, IdeAiExtra, IdeAiView } from "./ide-adapter.types";
import { IdeAiDiff, IdeAiPanel, useIdeAi } from "./ide-ai-panel.client";
import { acceptAiFile, aiEditStale, aiFileSupported, aiTurnExtra, fixableIssues, ideAiBeforeTurn, ideAiTransport, type IdeAiTurnView } from "./ide-ai.lib";
import { isDirty } from "./ide-sync.lib";
import { createIdeStore, type IdeStore } from "./ide.store";

const PROMO = pageFileId(HOME, "s-promo");

function setup() {
  const { adapter, host } = fakeHost();
  const ide = createIdeStore({ site: host.site(), adapter });
  ide.open(PROMO);
  return { ide, host };
}
const textOf = (ide: IdeStore, id = PROMO) => ide.getState().buffers[id]!.text;

/** A host whose route answers with `file` as the proposal for the text it was asked about. */
function fakeAi(answer: (extra: IdeAiExtra) => Partial<IdeAiView>) {
  const calls: { message: string; extra: IdeAiExtra }[] = [];
  const transport: AiChatTransport<IdeAiView> = async (input, handlers) => {
    const extra = input.extra as IdeAiExtra;
    calls.push({ message: input.message, extra });
    handlers.onStep("writing");
    handlers.onResult({ reply: "Done.", file: null, previousFile: "", creditsUsed: 1, creditsRemaining: 9, rejected: [], ...answer(extra) });
  };
  return { ai: { transport } satisfies IdeAi, calls };
}

/** Runs one turn through the panel's transport and returns its answer. */
async function turn(ide: IdeStore, ai: IdeAi, mode: "change" | "explain" = "change", extra?: unknown) {
  let view: IdeAiTurnView | null = null;
  let error: string | null = null;
  const chat = createAiChatStore<IdeAiTurnView>({
    transport: ideAiTransport(ai, ide, () => ({ mode, uiLocale: "en" })),
    beforeTurn: ideAiBeforeTurn(ide),
    onResult: (v) => {
      view = v;
      return { text: v.reply };
    },
  });
  await chat.send("make the title smaller", extra);
  const last = chat.store.getState().messages.at(-1);
  if (last?.role === "error") error = last.error;
  return { view: view as IdeAiTurnView | null, error };
}

describe("the Code Editor's AI", () => {
  it("works on a page section's code file only", () => {
    const { ide } = setup();
    expect(aiFileSupported(ide.getState().buffers[PROMO])).toBe(true);
    ide.open("header");
    expect(aiFileSupported(ide.getState().buffers.header)).toBe(false);
    ide.open("theme");
    expect(aiFileSupported(ide.getState().buffers.theme)).toBe(false);
    expect(aiFileSupported({ id: PROMO, kind: "json" })).toBe(false);
    expect(aiFileSupported(null)).toBe(false);
    expect(["section:best-sellers", "section:header", "snippet:price"].map((id) => aiFileSupported({ id, kind: "liquid" }))).toEqual([true, false, false]);
  });

  it("asks about the open file, in the chosen mode, and keeps its text for Accept", async () => {
    const { ide } = setup();
    const { ai, calls } = fakeAi(() => ({ file: "new text" }));
    const { view } = await turn(ide, ai, "explain");
    expect(calls).toEqual([{ message: "make the title smaller", extra: { fileId: PROMO, mode: "explain", uiLocale: "en" } }]);
    expect(view).toMatchObject({ fileId: PROMO, baseText: textOf(ide), file: "new text", turnId: "t1" });
  });

  it("Try with the stronger AI: a resent fix keeps its problem and asks for the stronger AI (F-142i)", async () => {
    const { ide } = setup();
    const { ai, calls } = fakeAi(() => ({ escalate: { points: 12 } }));
    const chat = createAiChatStore<IdeAiTurnView>({ transport: ideAiTransport(ai, ide, () => ({ mode: "change", uiLocale: "en" })), beforeTurn: ideAiBeforeTurn(ide), onResult: (v) => ({ text: v.reply }) });
    const issue = { code: "unknown_filter", message: "bad", line: 3 };
    await chat.send("fix it", aiTurnExtra({ fileId: PROMO, mode: "fix", uiLocale: "en", issue }));
    expect(calls[0]!.extra).not.toHaveProperty("escalate");
    chat.resend({ escalate: true });
    await vi.waitFor(() => expect(calls).toHaveLength(2));
    expect(calls[1]).toEqual({ message: "fix it", extra: { fileId: PROMO, mode: "fix", issue, message: "", uiLocale: "en", escalate: true } });
  });

  it("a fix sends the problem and no message of its own", async () => {
    const { ide } = setup();
    const { ai, calls } = fakeAi(() => ({}));
    const issue = { code: "unknown_filter", message: "x".repeat(900), line: 3 };
    await turn(ide, ai, "change", aiTurnExtra({ fileId: "ignored", mode: "fix", uiLocale: "en", issue }));
    expect(calls[0]!.extra).toEqual({ fileId: PROMO, mode: "fix", issue: { code: "unknown_filter", message: "x".repeat(500), line: 3 }, message: "", uiLocale: "en" });
  });

  it("refuses a file it can't work on, without calling the host", async () => {
    const { ide } = setup();
    ide.open("header");
    const { ai, calls } = fakeAi(() => ({}));
    const { view, error } = await turn(ide, ai);
    expect(calls).toEqual([]);
    expect(view).toBeNull();
    expect(error).toBe("aiCodeFileOnly");
  });

  it("Accept puts the proposal in the buffer, unsaved", async () => {
    const { ide } = setup();
    const before = textOf(ide);
    const proposal = before.replace("padding: 40px", "padding: 8px");
    const { ai } = fakeAi(() => ({ file: proposal, previousFile: before }));
    const { view } = await turn(ide, ai);
    // Nothing changes until Accept.
    expect(textOf(ide)).toBe(before);
    expect(aiEditStale(ide, view!)).toBe(false);
    expect(acceptAiFile(ide, view!)).toBe("applied");
    expect(textOf(ide)).toBe(proposal);
    expect(isDirty(ide.getState().buffers[PROMO])).toBe(true);
  });

  it("Reject leaves the buffer as it was", async () => {
    const { ide } = setup();
    const before = textOf(ide);
    const { ai } = fakeAi(() => ({ file: `${before}\n<p>x</p>`, previousFile: before }));
    const { view } = await turn(ide, ai);
    const html = render(<IdeAiDiff view={view!} ide={ide} phrases={{}} decision="rejected" onDecide={() => {}} />);
    expect(html).toContain("Not added.");
    expect(textOf(ide)).toBe(before);
    expect(isDirty(ide.getState().buffers[PROMO])).toBe(false);
  });

  it("warns when the file changed after asking, and opens a closed file on Accept", async () => {
    const { ide } = setup();
    const { ai } = fakeAi(() => ({ file: "proposal" }));
    const { view } = await turn(ide, ai);
    ide.setText(PROMO, `${textOf(ide)}\n/* mine */`);
    expect(aiEditStale(ide, view!)).toBe(true);
    ide.close(PROMO);
    expect(aiEditStale(ide, view!)).toBe(false);
    expect(acceptAiFile(ide, view!)).toBe("applied");
    expect(ide.getState().tabs.active).toBe(PROMO);
    expect(textOf(ide)).toBe("proposal");
    expect(acceptAiFile(ide, { ...view!, fileId: pageFileId(HOME, "missing") })).toBe("gone");
    expect(acceptAiFile(ide, { ...view!, file: null })).toBe("nothing");
  });

  it("saves unsaved edits of the open file before the turn, so the AI reads what the seller sees", async () => {
    const { ide, host } = setup();
    ide.setText(PROMO, textOf(ide).replace("padding: 40px", "padding: 12px"));
    let callsAtTurn: string[] = [];
    const { ai, calls } = fakeAi(() => {
      callsAtTurn = [...host.calls];
      return {};
    });
    const { view, error } = await turn(ide, ai);
    expect(error).toBeNull();
    expect(callsAtTurn).toEqual([`save ${PROMO}`]);
    expect(calls).toHaveLength(1);
    expect(host.fileText(PROMO)).toContain("padding: 12px");
    expect(isDirty(ide.getState().buffers[PROMO])).toBe(false);
    expect(view!.baseText).toContain("padding: 12px");
  });

  it("a clean file is not saved again", async () => {
    const { ide, host } = setup();
    await turn(ide, fakeAi(() => ({})).ai);
    expect(host.calls).toEqual([]);
  });

  it("a file that can't be saved (a problem in the code) sends nothing and says why", async () => {
    const { ide, host } = setup();
    ide.setText(PROMO, textOf(ide).replace("{{ section.settings.title }}", "{{ section.settings.title | nope }}"));
    const { ai, calls } = fakeAi(() => ({}));
    const { view, error } = await turn(ide, ai);
    expect(calls).toEqual([]);
    expect(view).toBeNull();
    expect(error).toBe("aiSaveIssues");
    expect(host.fileText(PROMO)).not.toContain("nope");
  });

  it("a file changed elsewhere (a save conflict) sends nothing and says why", async () => {
    const { ide, host } = setup();
    ide.setText(PROMO, textOf(ide).replace("padding: 40px", "padding: 45px"));
    host.editPage(HOME, (c) => JSON.parse(JSON.stringify(c).replace(".promo { padding: 40px", ".promo { padding: 99px")));
    const { ai, calls } = fakeAi(() => ({}));
    const { error } = await turn(ide, ai);
    expect(calls).toEqual([]);
    expect(error).toBe("aiSaveConflict");
  });

  describe("a fix on unsaved code the save refuses", () => {
    const issue = { code: "unknown_filter", message: "Unknown filter nope", line: 3 };
    const breakIt = (ide: IdeStore) => ide.setText(PROMO, textOf(ide).replace("{{ section.settings.title }}", "{{ section.settings.title | nope }}"));

    it("is sent with the unsaved text as draft, and Accept puts the fix in the buffer", async () => {
      const { ide, host } = setup();
      breakIt(ide);
      const unsaved = textOf(ide);
      const { ai, calls } = fakeAi((extra) => ({ file: extra.draft!.replace(" | nope", "").replace("padding: 40px", "padding: 20px"), previousFile: extra.draft! }));
      const { view, error } = await turn(ide, ai, "change", aiTurnExtra({ fileId: PROMO, mode: "fix", uiLocale: "en", issue }));
      expect(error).toBeNull();
      expect(calls).toHaveLength(1);
      expect(calls[0]!.extra).toEqual({ fileId: PROMO, mode: "fix", issue, message: "", uiLocale: "en", draft: unsaved });
      // Nothing was saved; the buffer is still the seller's.
      expect(host.fileText(PROMO)).not.toContain("nope");
      expect(view!.baseText).toBe(unsaved);
      expect(aiEditStale(ide, view!)).toBe(false);
      expect(acceptAiFile(ide, view!)).toBe("applied");
      expect(textOf(ide)).not.toContain("nope");
      expect(isDirty(ide.getState().buffers[PROMO])).toBe(true);
      // The normal save now saves the fixed file.
      expect((await ide.save(PROMO)).ok).toBe(true);
      expect(host.fileText(PROMO)).toContain("padding: 20px");
      expect(host.fileText(PROMO)).not.toContain("nope");
    });

    it("change and explain still stop at the save's problems", async () => {
      for (const mode of ["change", "explain"] as const) {
        const { ide } = setup();
        breakIt(ide);
        const { ai, calls } = fakeAi(() => ({}));
        const { error } = await turn(ide, ai, mode);
        expect(calls).toEqual([]);
        expect(error).toBe("aiSaveIssues");
      }
    });

    it("a save conflict still stops a fix", async () => {
      const { ide, host } = setup();
      ide.setText(PROMO, textOf(ide).replace("padding: 40px", "padding: 45px"));
      host.editPage(HOME, (c) => JSON.parse(JSON.stringify(c).replace(".promo { padding: 40px", ".promo { padding: 99px")));
      const { ai, calls } = fakeAi(() => ({}));
      const { error } = await turn(ide, ai, "change", aiTurnExtra({ fileId: PROMO, mode: "fix", uiLocale: "en", issue }));
      expect(calls).toEqual([]);
      expect(error).toBe("aiSaveConflict");
    });

    it("a saveable fix sends no draft", async () => {
      const { ide } = setup();
      ide.setText(PROMO, textOf(ide).replace("padding: 40px", "padding: 12px"));
      const { ai, calls } = fakeAi(() => ({}));
      await turn(ide, ai, "change", aiTurnExtra({ fileId: PROMO, mode: "fix", uiLocale: "en", issue }));
      expect(calls[0]!.extra.draft).toBeUndefined();
    });

    it("an unsaved text past the 24 KB cap stops the fix with its own hint", async () => {
      const { ide, host } = setup();
      ide.setText(PROMO, `${textOf(ide).replace("{{ section.settings.title }}", "{{ section.settings.title | nope }}")}${"x".repeat(24 * 1024)}`);
      const { ai, calls } = fakeAi(() => ({}));
      const { error } = await turn(ide, ai, "change", aiTurnExtra({ fileId: PROMO, mode: "fix", uiLocale: "en", issue }));
      expect(calls).toEqual([]);
      expect(error).toBe("aiFixTooLong");
      expect(host.fileText(PROMO)).not.toContain("nope");
    });
  });

  it("fixes real problems only", () => {
    expect(fixableIssues([{ code: "more_issues", message: "3 more" }, { code: "unknown_filter", message: "Unknown filter" }, { code: "x", message: " " }])).toEqual([{ code: "unknown_filter", message: "Unknown filter" }]);
  });
});

function render(node: ReactNode, locale: "en" | "ar" = "en") {
  return renderToString(
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : ar} timeZone="Africa/Cairo">
      {node}
    </NextIntlClientProvider>,
  );
}

function Panel({ ai, ide }: { ai: IdeAi | undefined; ide: IdeStore }) {
  const controller = useIdeAi(ai, ide, "en");
  return <IdeAiPanel controller={controller} ide={ide} buffer={ide.getState().buffers[ide.getState().tabs.active!] ?? null} phrases={{}} creditsHref="/plan" />;
}

describe("<IdeAiPanel>", () => {
  it("no `ai`: no panel", () => {
    const { ide } = setup();
    expect(render(<Panel ai={undefined} ide={ide} />)).toBe("");
  });

  it("with `ai`: the modes, the empty state and the message box", () => {
    const { ide } = setup();
    const html = render(<Panel ai={fakeAi(() => ({})).ai} ide={ide} />);
    for (const text of ["Change", "Explain", "Ask the AI about this code", "Describe the change to this code…", "<textarea"]) expect(html).toContain(text);
    expect(html).not.toContain("Fix this problem");
  });

  it("on a file it can't work on: says so, with no message box", () => {
    const { ide } = setup();
    ide.open("header");
    const html = render(<Panel ai={fakeAi(() => ({})).ai} ide={ide} />, "ar");
    expect(html).toContain("الذكاء الاصطناعي يعمل على ملف كود قسم");
    expect(html).not.toContain("<textarea");
  });

  it("offers a fix when the open file has a problem", () => {
    const { ide } = setup();
    ide.setIssues(PROMO, textOf(ide), [{ code: "unknown_filter", message: "Unknown filter", line: 1 }]);
    const html = render(<Panel ai={fakeAi(() => ({})).ai} ide={ide} />);
    expect(html).toContain("Fix this problem");
  });

  it("a proposal shows Accept and Reject", async () => {
    const { ide } = setup();
    const { view } = await turn(ide, fakeAi(() => ({ file: "proposal" })).ai);
    const html = render(<IdeAiDiff view={view!} ide={ide} phrases={{}} decision={undefined} onDecide={vi.fn()} />);
    for (const text of ["Proposed change", "Accept", "Reject"]) expect(html).toContain(text);
    expect(render(<IdeAiDiff view={{ ...view!, file: null }} ide={ide} phrases={{}} decision={undefined} onDecide={vi.fn()} />)).toBe("");
  });

  it("shows the save errors in the seller's language", () => {
    const { ide } = setup();
    const chat = createAiChatStore<IdeAiTurnView>({ transport: async () => {}, onResult: (v) => ({ text: v.reply }) });
    chat.store.setState({ messages: [{ id: "e1", role: "error", error: "aiSaveIssues" }, { id: "e2", role: "error", error: "aiSaveConflict" }, { id: "e3", role: "error", error: "aiFixTooLong" }] });
    chat.store.getInitialState = chat.store.getState;
    const controller = { chat, mode: "change" as const, setMode: () => {}, fix: () => {}, decisions: {}, decide: () => {} };
    const html = render(<IdeAiPanel controller={controller} ide={ide} buffer={ide.getState().buffers[PROMO]!} phrases={{}} creditsHref="/plan" />);
    expect(html).toContain("Save your changes first: this file has a problem.");
    expect(html).toContain("This file was changed somewhere else");
    expect(html).toContain("This file is too long for AI to fix before it");
  });

  it("every ide.ai key exists in both languages", () => {
    const keys = (o: object, p = ""): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
    expect(keys(ar.storeEditor.ide.ai).sort()).toEqual(keys(en.storeEditor.ide.ai).sort());
  });
});
