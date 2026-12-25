import { describe, expect, it, vi } from "vitest";
import type { SectionInstance } from "../config/schema";
import { joinSectionFile, splitSectionFile } from "../code/section-file";
import type { EditorAgentModelOp, EditorAgentModelOutput } from "./model-output";
import { cleanAgentReply, cleanAgentSuggestions, editorAgentModelOutputSchema, editorAgentModelOutputWithSuggestionsSchema, toSectionOpCandidate } from "./model-output";
import { applySectionOps, MAX_OPS_PER_TURN, MAX_PAGE_OPS_PER_TURN, maxOpsFor } from "./section-ops";
import { MAX_PAGE_PROMPT_BYTES } from "./serialize";
import { libraryAddition } from "./kit-catalog";
import { lookChecks } from "./look-checks";
import { buildAgentContent, LOOK_CHECK_TIMEOUT_MS, runEditorAgentTurn, serverCodeProps, type EditorAgentCodeNode, type EditorAgentTurnRequest } from "./turn.server";

const hero: SectionInstance = {
  id: "s-hero",
  sectionId: "custom-section",
  version: 1,
  props: {},
  componentTree: [
    {
      id: "n-root",
      type: "section",
      props: {},
      children: [{ id: "n-title", type: "heading", props: { text: "أهلا", level: "h2", translations: { en: { text: "Hello" } } }, children: [] }],
    },
  ],
};

const row = (fields: Partial<EditorAgentModelOp> & { op: EditorAgentModelOp["op"] }): EditorAgentModelOp => ({
  sectionId: null,
  nodeId: null,
  after: null,
  to: null,
  file: null,
  name: null,
  prop: null,
  src: null,
  ar: null,
  en: null,
  breakpoint: null,
  device: null,
  styleJson: null,
  css: null,
  href: null,
  settingsJson: null,
  blocksJson: null,
  editsJson: null,
  kit: null,
  ...fields,
});

const schema = {
  name: { ar: "جدول المقاسات", en: "Size guide" },
  settings: [{ type: "text", id: "title", label: { ar: "العنوان", en: "Title" }, default: { ar: "جدول المقاسات", en: "Size guide" } }],
};
const GOOD_FILE = joinSectionFile({ source: '<div class="sg"><h2>{{ section.settings.title }}</h2></div>', css: ".sg { padding-inline: 16px; }", schema });
const SCRIPT_FILE = joinSectionFile({ source: '<div><script>alert(1)</script>{{ section.settings.title }}</div>', css: "", schema });

const REFUSED_HEADER = "Your previous answer had problems; the ops listed were refused. Answer again with corrected ops for the whole request:";
const LOOK_HEADER = "Your previous answer was applied, but its rendered result has these problems; answer again with all your ops, fixing them:";

let seq = 0;
const request = (extra: Partial<EditorAgentTurnRequest> = {}): EditorAgentTurnRequest => ({
  message: "add a size guide",
  uiLocale: "en",
  contentLocale: "ar",
  target: { kind: "page", sectionId: "s-hero" },
  section: hero,
  outline: [{ id: "s-hero", name: "Hero", kind: "tree" }, { id: "s-2", name: "Products", kind: "tree" }],
  history: [],
  store: { name: "Store", defaultLocale: "ar", locales: ["ar", "en"] },
  allowCode: true,
  content: buildAgentContent({ target: { kind: "page", sectionId: "s-hero" }, section: hero, outlineIds: ["s-hero", "s-2"] })!,
  maxModelCalls: 10,
  makeId: (kind) => `${kind === "section" ? "s" : "n"}-x${++seq}`,
  ...extra,
});

const answer = (ops: EditorAgentModelOp[], reply = "Done"): EditorAgentModelOutput => ({ reply, ops });

describe("runEditorAgentTurn", () => {
  it("set_image: refuses a photo the host didn't vouch for, takes one it did, and lists it for the model", async () => {
    const MEDIA = "https://x.supabase.co/storage/v1/object/public/store-media/a/b/c.jpg";
    const withImage = { ...hero, componentTree: [{ ...hero.componentTree![0]!, children: [...hero.componentTree![0]!.children, { id: "n-img", type: "image" as const, props: { src: "", alt: "" }, children: [] }] }] };
    const content = buildAgentContent({ target: { kind: "page", sectionId: "s-hero" }, section: withImage, outlineIds: ["s-hero"] })!;
    const op = row({ op: "set_image", sectionId: "s-hero", nodeId: "n-img", src: MEDIA, ar: "صورة", en: "Photo" });
    const refused = await runEditorAgentTurn(request({ section: withImage, content }), { callModel: async () => answer([op]) });
    expect(refused.rejected).toMatchObject([{ code: "image_not_allowed" }]);
    const callModel = vi.fn(async () => answer([op]));
    const taken = await runEditorAgentTurn(
      request({ section: withImage, content, images: [{ src: MEDIA, label: "hero.jpg" }], allowImage: (src) => (src === MEDIA ? src : null) }),
      { callModel },
    );
    expect(taken.ops).toEqual([{ op: "set_image", sectionId: "s-hero", nodeId: "n-img", src: MEDIA, alt: { ar: "صورة", en: "Photo" } }]);
    expect((callModel.mock.calls[0] as unknown as [{ text: string }])[0].text).toContain(`- ${MEDIA} | "hero.jpg"`);
  });

  it("applies tree ops and describes them", async () => {
    const callModel = vi.fn(async () =>
      answer([
        row({ op: "set_text", sectionId: "s-hero", nodeId: "n-title", prop: "text", ar: "اطلب الآن", en: "Order now" }),
        row({ op: "set_style", sectionId: "s-hero", nodeId: "n-title", breakpoint: "mobile", styleJson: '{"fontSize":"4xl","color":"#d92d20"}' }),
      ]),
    );
    const result = await runEditorAgentTurn(request(), { callModel });
    expect(callModel).toHaveBeenCalledTimes(1);
    expect(result.applied).toHaveLength(2);
    expect(result.summary).toEqual(["Changed a text", "Changed the style (mobile)"]);
    expect(result.rejected).toEqual([]);
    expect(result.codeNodes).toEqual([]);
    const title = result.content.sections[0]!.componentTree![0]!.children[0]!;
    expect(title.props.text).toBe("اطلب الآن");
    expect(title.breakpointStyles?.mobile).toEqual({ fontSize: "4xl", color: "#d92d20" });
  });

  it("adds a code section with full checks and returns it for the preview", async () => {
    const callModel = vi.fn(async () => answer([row({ op: "add_code_section", file: GOOD_FILE, name: "Size guide" })]));
    const result = await runEditorAgentTurn(request(), { callModel });
    expect(result.applied).toHaveLength(1);
    expect(result.codeNodes).toHaveLength(1);
    expect(result.codeNodes[0]!.file).toContain("{% schema %}");
    expect(result.content.sections.map((s) => s.id)).toEqual(["s-hero", result.applied[0]!.sectionId, "s-2"]);
  });

  it("patch_code_section: applies with the full checks, and a patched file that fails them retries once with the issues", async () => {
    const added = applySectionOps(request().content, [{ op: "add_code_section", file: GOOD_FILE, newSectionId: "s-code" }], { target: { kind: "page", sectionId: "s-hero" }, defaultLocale: "ar", allowCode: true });
    const code = added.content.sections.find((s) => s.id === "s-code")!;
    const req = request({ target: { kind: "page", sectionId: "s-code" }, section: code, content: added.content, message: "make the title an h3" });

    const good = row({ op: "patch_code_section", sectionId: "s-code", editsJson: JSON.stringify([{ find: "<h2>", replace: "<h3>" }, { find: "</h2>", replace: "</h3>" }]) });
    const ok = await runEditorAgentTurn(req, { callModel: async () => answer([good]) });
    expect(ok.rejected).toEqual([]);
    expect(ok.ops).toEqual([expect.objectContaining({ op: "update_code_section", sectionId: "s-code" })]);
    const file = (ok.ops[0] as { file: string }).file;
    expect(file).toContain("<h3>{{ section.settings.title }}</h3>");
    expect(file).not.toContain("h2>");
    expect(file).toContain("{% schema %}");
    expect(ok.codeNodes).toHaveLength(1);

    const bad = row({ op: "patch_code_section", sectionId: "s-code", editsJson: JSON.stringify([{ find: "<h2>", replace: "<script>alert(1)</script><h2>" }]) });
    const callModel = vi.fn(async () => answer([bad]));
    const result = await runEditorAgentTurn(req, { callModel });
    expect(callModel).toHaveBeenCalledTimes(2);
    expect((callModel.mock.calls[1] as unknown as [{ text: string }])[0].text).toMatch(/op 1 \(patch_code_section on s-code\): invalid_code[\s\S]*Script tags are not allowed/);
    expect(result.rejected).toMatchObject([{ code: "invalid_code" }]);

  });

  describe("patch retry", () => {
    const setup = () => {
      const added = applySectionOps(request().content, [{ op: "add_code_section", file: GOOD_FILE, newSectionId: "s-code" }], { target: { kind: "page", sectionId: "s-hero" }, defaultLocale: "ar", allowCode: true });
      const code = added.content.sections.find((s) => s.id === "s-code")!;
      return request({ target: { kind: "page", sectionId: "s-code" }, section: code, content: added.content, message: "make the title an h3" });
    };
    const patch = (edits: { find: string; replace: string }[]) => row({ op: "patch_code_section", sectionId: "s-code", editsJson: JSON.stringify(edits) });
    const good = patch([{ find: "<h2>", replace: "<h3>" }, { find: "</h2>", replace: "</h3>" }]);

    it("a no-match patch retries once, the retry text names the failed edit, and attempt 2 is applied", async () => {
      const callModel = vi.fn().mockResolvedValueOnce(answer([patch([{ find: "<h2>", replace: "<h3>" }, { find: "</h5>", replace: "</h3>" }])])).mockResolvedValueOnce(answer([good]));
      const result = await runEditorAgentTurn(setup(), { callModel });
      expect(callModel).toHaveBeenCalledTimes(2);
      expect(result.modelCalls).toBe(2);
      expect(result.retried).toBe(true);
      const text = (callModel.mock.calls[1] as unknown as [{ text: string; attempt: number }])[0].text;
      expect(text).toContain("op 1 (patch_code_section on s-code): patch_no_match");
      expect(text).toContain('Edit 2: "find" not found; copy the text exactly from the current file, or send the whole file with update_code_section');
      expect(result.rejected).toEqual([]);
      expect(result.ops).toEqual([expect.objectContaining({ op: "update_code_section", sectionId: "s-code" })]);
      expect((result.ops[0] as { file: string }).file).toContain("<h3>{{ section.settings.title }}</h3>");
    });

    it("an ambiguous patch retries with the match count; a worse retry keeps the first answer", async () => {
      const ambiguous = patch([{ find: "h2>", replace: "h3>" }]);
      const callModel = vi.fn().mockResolvedValueOnce(answer([ambiguous])).mockResolvedValueOnce(answer([ambiguous]));
      const result = await runEditorAgentTurn(setup(), { callModel });
      expect(callModel).toHaveBeenCalledTimes(2);
      expect((callModel.mock.calls[1] as unknown as [{ text: string }])[0].text).toContain('Edit 1: "find" found 2 times; make it unique');
      expect(result.rejected).toMatchObject([{ code: "patch_ambiguous" }]);
    });

    it("no retry without a second model call", async () => {
      const callModel = vi.fn(async () => answer([patch([{ find: "<h5>", replace: "x" }])]));
      const result = await runEditorAgentTurn({ ...setup(), maxModelCalls: 1 }, { callModel });
      expect(callModel).toHaveBeenCalledTimes(1);
      expect(result.rejected).toMatchObject([{ code: "patch_no_match" }]);
    });
  });

  describe("look check (checkRendered)", () => {
    const RAW_FILE = joinSectionFile({ source: '<div class="sg"><img src="https://cdn.example.com/a.jpg" alt=""><h2>{{ section.settings.title }}</h2></div>', css: ".sg { padding-inline: 16px; }", schema });
    const RED_FILE = joinSectionFile({ source: '<div class="sg"><h2>{{ section.settings.title }}</h2></div>', css: ".sg { color: #e11d48; }", schema });
    const lookOf = (nodes: EditorAgentCodeNode[]) =>
      nodes.flatMap((n) => lookChecks({ html: n.props.source, css: n.props.css ?? "", hasTree: false, file: n.file }).map((i) => ({ code: i.code, message: `Section ${n.nodeId} (op ${n.opIndex + 1}): ${i.message}` })));

    it("retries with the look issues of the code attempt 1 wrote, and keeps a retry that looks better", async () => {
      const checkRendered = vi.fn(async (nodes: EditorAgentCodeNode[]) => lookOf(nodes));
      const callModel = vi.fn().mockResolvedValueOnce(answer([row({ op: "add_code_section", file: RAW_FILE })])).mockResolvedValueOnce(answer([row({ op: "add_code_section", file: GOOD_FILE })], "Fixed"));
      const result = await runEditorAgentTurn(request({ checkRendered }), { callModel });
      expect(callModel).toHaveBeenCalledTimes(2);
      expect(checkRendered).toHaveBeenCalledTimes(2);
      expect(checkRendered.mock.calls[0]![0]).toEqual([expect.objectContaining({ opIndex: 0, file: expect.stringContaining("cdn.example.com") })]);
      const text = (callModel.mock.calls[1] as unknown as [{ text: string; attempt: number }])[0].text;
      // Look only: the answer was applied, so the text never says its ops were refused.
      expect(text).toContain(`${LOOK_HEADER}\n- look_raw_image: `);
      expect(text).not.toContain("were refused");
      expect(text).not.toContain("previous answer had problems");
      expect(text).toContain("(op 1): A photo is written into the code (https://cdn.example.com/a.jpg)");
      expect(result.retried).toBe(true);
      expect(result.modelCalls).toBe(2);
      expect(result.reply).toBe("Fixed");
      expect(result.codeNodes[0]!.file).not.toContain("cdn.example.com");
    });

    it("a fixed colour alone never starts a retry: the seller may have asked for it (one call)", async () => {
      const checkRendered = vi.fn(async (nodes: EditorAgentCodeNode[]) => lookOf(nodes));
      const callModel = vi.fn(async () => answer([row({ op: "add_code_section", file: RED_FILE })], "Red button"));
      const result = await runEditorAgentTurn(request({ message: "make this button #e11d48", checkRendered }), { callModel });
      expect(checkRendered).toHaveBeenCalledTimes(1);
      expect(await checkRendered.mock.results[0]!.value).toMatchObject([{ code: "look_hardcoded_color" }]);
      expect(callModel).toHaveBeenCalledTimes(1);
      expect(result).toMatchObject({ modelCalls: 1, retried: false, reply: "Red button" });
      expect(result.codeNodes[0]!.file).toContain("#e11d48");
    });

    it("a retry for another cause never lists the fixed colour, nor judges the retry by it", async () => {
      const callModel = vi
        .fn()
        .mockResolvedValueOnce(answer([row({ op: "add_code_section", file: RED_FILE }), row({ op: "add_code_section", file: SCRIPT_FILE })]))
        .mockResolvedValueOnce(answer([row({ op: "add_code_section", file: RED_FILE }), row({ op: "add_code_section", file: GOOD_FILE })], "Both"));
      const result = await runEditorAgentTurn(request({ checkRendered: async (nodes) => lookOf(nodes) }), { callModel });
      expect(callModel).toHaveBeenCalledTimes(2);
      const text = (callModel.mock.calls[1] as unknown as [{ text: string }])[0].text;
      expect(text).toContain("invalid_code");
      expect(text).not.toContain("look_hardcoded_color");
      expect(text).not.toContain(LOOK_HEADER);
      expect(result.reply).toBe("Both");
      expect(result.codeNodes.some((n) => n.file.includes("#e11d48"))).toBe(true);
    });

    describe("an edited code section counts only the issues the edit brought", () => {
      /** A turn on a page that already has a code section made from `file`. */
      const existing = async (file: string) => {
        const made = await runEditorAgentTurn(request(), { callModel: async () => answer([row({ op: "add_code_section", file })]) });
        const section = made.content.sections.find((s) => s.id !== "s-hero" && s.id !== "s-2")!;
        const outlineIds = ["s-hero", section.id, "s-2"];
        return {
          section,
          req: (extra: Partial<EditorAgentTurnRequest>) =>
            request({
              message: "change the title",
              target: { kind: "page", sectionId: section.id },
              section,
              outline: outlineIds.map((id) => ({ id, name: id, kind: id === section.id ? "code" : "tree" })) as EditorAgentTurnRequest["outline"],
              content: buildAgentContent({ target: { kind: "page", sectionId: section.id }, section, outlineIds })!,
              ...extra,
            }),
        };
      };

      it("a value change on a section that already had an issue starts no retry (checked before and after)", async () => {
        const { section, req } = await existing(RAW_FILE);
        const checkRendered = vi.fn(async (nodes: EditorAgentCodeNode[]) => lookOf(nodes));
        const callModel = vi.fn(async () => answer([row({ op: "update_code_section", sectionId: section.id, settingsJson: JSON.stringify({ title: { ar: "مقاسات", en: "Sizes" } }) })], "Title changed"));
        const result = await runEditorAgentTurn(req({ checkRendered }), { callModel });
        expect(result.applied).toHaveLength(1);
        expect(callModel).toHaveBeenCalledTimes(1);
        expect(checkRendered).toHaveBeenCalledTimes(2);
        expect(checkRendered.mock.calls.map((c) => c[0][0]!.opIndex).sort()).toEqual([-1, 0]);
        expect(result).toMatchObject({ retried: false, reply: "Title changed" });
      });

      it("an edit that brings a new issue still retries", async () => {
        const { section, req } = await existing(GOOD_FILE);
        const callModel = vi
          .fn()
          .mockResolvedValueOnce(answer([row({ op: "update_code_section", sectionId: section.id, file: RAW_FILE })], "First"))
          .mockResolvedValueOnce(answer([row({ op: "update_code_section", sectionId: section.id, file: GOOD_FILE })], "Fixed"));
        const result = await runEditorAgentTurn(req({ checkRendered: async (nodes) => lookOf(nodes) }), { callModel });
        expect(callModel).toHaveBeenCalledTimes(2);
        expect((callModel.mock.calls[1] as unknown as [{ text: string }])[0].text).toContain("- look_raw_image: ");
        expect(result).toMatchObject({ retried: true, reply: "Fixed" });
      });
    });

    it("keeps attempt 1 when the retry doesn't look better", async () => {
      const callModel = vi.fn().mockResolvedValueOnce(answer([row({ op: "add_code_section", file: RAW_FILE })], "First")).mockResolvedValueOnce(answer([row({ op: "add_code_section", file: RAW_FILE })], "Second"));
      const result = await runEditorAgentTurn(request({ checkRendered: async (nodes) => lookOf(nodes) }), { callModel });
      expect(callModel).toHaveBeenCalledTimes(2);
      expect(result.reply).toBe("First");
      expect(result.applied).toHaveLength(1);
    });

    it("no look issues, no code, or one model call left: no retry", async () => {
      const checkRendered = vi.fn(async () => []);
      const good = vi.fn(async () => answer([row({ op: "add_code_section", file: GOOD_FILE })]));
      expect((await runEditorAgentTurn(request({ checkRendered }), { callModel: good })).modelCalls).toBe(1);
      expect(checkRendered).toHaveBeenCalledTimes(1);

      const tree = vi.fn(async () => answer([row({ op: "set_text", sectionId: "s-hero", nodeId: "n-title", prop: "text", ar: "x" })]));
      const look = vi.fn(async (nodes: EditorAgentCodeNode[]) => lookOf(nodes));
      expect((await runEditorAgentTurn(request({ checkRendered: look }), { callModel: tree })).modelCalls).toBe(1);
      expect(look).not.toHaveBeenCalled();

      const red = vi.fn(async () => answer([row({ op: "add_code_section", file: RAW_FILE })]));
      const result = await runEditorAgentTurn(request({ checkRendered: look, maxModelCalls: 1 }), { callModel: red });
      expect(result.modelCalls).toBe(1);
      expect(result.applied).toHaveLength(1);
      expect(look).not.toHaveBeenCalled();
    });

    it("a hook that throws, or answers after 3 s, doesn't fail or retry the turn", async () => {
      const red = () => vi.fn(async () => answer([row({ op: "add_code_section", file: RAW_FILE })]));
      const throwing = red();
      const thrown = await runEditorAgentTurn(request({ checkRendered: () => { throw new Error("store data missing"); } }), { callModel: throwing });
      expect(thrown.applied).toHaveLength(1);
      expect(throwing).toHaveBeenCalledTimes(1);
      const rejecting = red();
      expect((await runEditorAgentTurn(request({ checkRendered: async () => Promise.reject(new Error("x")) }), { callModel: rejecting })).applied).toHaveLength(1);
      expect(rejecting).toHaveBeenCalledTimes(1);

      vi.useFakeTimers();
      try {
        const slow = red();
        const pending = runEditorAgentTurn(request({ checkRendered: (nodes) => new Promise((resolve) => setTimeout(() => resolve(lookOf(nodes)), LOOK_CHECK_TIMEOUT_MS + 1000)) }), { callModel: slow });
        await vi.advanceTimersByTimeAsync(LOOK_CHECK_TIMEOUT_MS + 1);
        const result = await pending;
        expect(result.applied).toHaveLength(1);
        expect(slow).toHaveBeenCalledTimes(1);
      } finally {
        vi.useRealTimers();
      }
    });

    it("caps the look issues at 10 in the retry text", async () => {
      const many = async () => Array.from({ length: 25 }, (_, i) => ({ code: "look_missing_alt", message: `issue number ${i + 1}` }));
      const callModel = vi.fn().mockResolvedValueOnce(answer([row({ op: "add_code_section", file: RAW_FILE })])).mockResolvedValueOnce(answer([]));
      await runEditorAgentTurn(request({ checkRendered: many }), { callModel });
      const text = (callModel.mock.calls[1] as unknown as [{ text: string }])[0].text;
      expect(text).toContain("issue number 10");
      expect(text).not.toContain("issue number 11");
    });

    it("joins a refused code op's issues in the same retry", async () => {
      const callModel = vi
        .fn()
        .mockResolvedValueOnce(answer([row({ op: "add_code_section", file: RAW_FILE }), row({ op: "add_code_section", file: SCRIPT_FILE })]))
        .mockResolvedValueOnce(answer([row({ op: "add_code_section", file: GOOD_FILE }), row({ op: "add_code_section", file: GOOD_FILE })], "Both"));
      const result = await runEditorAgentTurn(request({ checkRendered: async (nodes) => lookOf(nodes) }), { callModel });
      const text = (callModel.mock.calls[1] as unknown as [{ text: string }])[0].text;
      // Mixed: both blocks, each under its own header, refused ops first.
      expect(text).toMatch(new RegExp(`${REFUSED_HEADER.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\n- op 2 \\(add_code_section\\): invalid_code[\\s\\S]*\\n\\n${LOOK_HEADER.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\n- look_raw_image: `));
      expect(text).not.toMatch(/were refused[^\n]*\n[^\n]*look_raw_image/);
      expect(result.reply).toBe("Both");
      expect(result.applied).toHaveLength(2);
    });
  });

  it("retries once with the problems when a code file has <script>, then rejects it", async () => {
    const callModel = vi.fn(async () => answer([row({ op: "add_code_section", file: SCRIPT_FILE })]));
    const result = await runEditorAgentTurn(request(), { callModel });
    expect(callModel).toHaveBeenCalledTimes(2);
    const second = callModel.mock.calls[1] as unknown as [{ text: string; attempt: number }];
    expect(second[0].attempt).toBe(2);
    expect(second[0].text).toContain("previous answer had problems");
    // Refused only: no look block.
    expect(second[0].text).toContain(`${REFUSED_HEADER}\n- op 1 (add_code_section): invalid_code`);
    expect(second[0].text).not.toContain(LOOK_HEADER);
    expect(second[0].text).toMatch(/Script tags are not allowed/);
    expect(result.retried).toBe(true);
    expect(result.modelCalls).toBe(2);
    expect(result.ops).toEqual([]);
    expect(result.rejected).toMatchObject([{ index: 0, code: "invalid_code" }]);
  });

  it("keeps the fixed answer of the retry", async () => {
    const callModel = vi
      .fn<() => Promise<EditorAgentModelOutput>>()
      .mockResolvedValueOnce(answer([row({ op: "add_code_section", file: SCRIPT_FILE })]))
      .mockResolvedValueOnce(answer([row({ op: "add_code_section", file: GOOD_FILE })], "Fixed"));
    const result = await runEditorAgentTurn(request(), { callModel });
    expect(result.reply).toBe("Fixed");
    expect(result.applied).toHaveLength(1);
  });

  it("doesn't retry when the daily cap leaves one call, and a failed retry keeps the first answer", async () => {
    const once = vi.fn(async () => answer([row({ op: "add_code_section", file: SCRIPT_FILE })]));
    expect((await runEditorAgentTurn(request({ maxModelCalls: 1 }), { callModel: once })).modelCalls).toBe(1);
    const failing = vi
      .fn<() => Promise<EditorAgentModelOutput>>()
      .mockResolvedValueOnce(answer([row({ op: "set_text", sectionId: "s-hero", nodeId: "n-title", prop: "text", ar: "x" }), row({ op: "add_code_section", file: SCRIPT_FILE })]))
      .mockRejectedValueOnce(new Error("busy"));
    const result = await runEditorAgentTurn(request(), { callModel: failing });
    expect(result.applied).toHaveLength(1);
  });

  it("refuses code ops and leaves them out of the prompt when code sections are off", async () => {
    const callModel = vi.fn(async (_args: { system: string }) => answer([row({ op: "convert_to_code_section", sectionId: "s-hero", file: GOOD_FILE })]));
    const result = await runEditorAgentTurn(request({ allowCode: false }), { callModel });
    expect(callModel.mock.calls[0]![0].system).not.toContain("add_code_section");
    expect(result.rejected).toEqual([{ index: 0, code: "code_disabled" }]);
  });

  it("allowedOps: offers only those ops to the model and refuses the others", async () => {
    const callModel = vi.fn(async (_args: { system: string }) =>
      answer([row({ op: "set_text", sectionId: "s-hero", nodeId: "n-title", prop: "text", ar: "x" }), row({ op: "set_style", sectionId: "s-hero", nodeId: "n-title", breakpoint: "desktop", styleJson: '{"color":"#d92d20"}' })]),
    );
    const result = await runEditorAgentTurn(request({ allowedOps: ["set_text"] }), { callModel });
    expect(callModel.mock.calls[0]![0].system).toContain("set_text");
    expect(callModel.mock.calls[0]![0].system).not.toContain("set_style");
    expect(result.applied).toHaveLength(1);
    expect(result.rejected).toMatchObject([{ index: 1, code: "op_not_allowed" }]);
  });

  it("allowedOps [] is answer-only: the prompt offers no ops and any op is refused", async () => {
    const callModel = vi.fn(async (_args: { system: string }) => answer([row({ op: "set_text", sectionId: "s-hero", nodeId: "n-title", prop: "text", ar: "x" })], "It is a hero"));
    const result = await runEditorAgentTurn(request({ allowedOps: [] }), { callModel });
    const system = callModel.mock.calls[0]![0].system;
    expect(system).toContain("No changes are allowed this turn");
    expect(system).not.toContain("set_text");
    expect(result.applied).toEqual([]);
    expect(result.rejected).toMatchObject([{ code: "op_not_allowed" }]);
    expect(result.reply).toBe("It is a hero");
  });

  it("refuses ops on another section than the targeted one", async () => {
    const callModel = vi.fn(async () => answer([row({ op: "remove_section", sectionId: "s-2" })]));
    const result = await runEditorAgentTurn(request(), { callModel });
    expect(result.rejected).toEqual([{ index: 0, code: "outside_target" }]);
  });

  it("refuses malformed rows", async () => {
    const callModel = vi.fn(async () => answer([row({ op: "set_style", sectionId: "s-hero", styleJson: "{nope" })]));
    expect((await runEditorAgentTurn(request(), { callModel })).rejected).toEqual([{ index: 0, code: "invalid_op" }]);
  });

  it("throws when the first call fails (the host reports it)", async () => {
    await expect(runEditorAgentTurn(request(), { callModel: async () => Promise.reject(new Error("down")) })).rejects.toThrow("down");
  });
});

describe("page scope", () => {
  const text = (id: string, nodeId: string, words: string): SectionInstance => ({
    id,
    sectionId: "custom-section",
    version: 1,
    props: {},
    componentTree: [{ id: `${nodeId}-root`, type: "section", props: {}, children: [{ id: nodeId, type: "text", props: { text: words }, children: [] }] }],
  });
  const about = text("s-about", "n-about", "من نحن");
  // A long section is cut at its own cap (about 12 KB), so three of them don't fit the page budget together.
  const bigSection = (n: number): SectionInstance => {
    const made = text(`s-big${n}`, `n-big${n}`, "x");
    made.componentTree![0]!.children = Array.from({ length: 150 }, (_, i) => ({ id: `n-big${n}-${i}`, type: "text" as const, props: { text: "كلمة ".repeat(40) }, children: [] }));
    return made;
  };
  const code: SectionInstance = {
    id: "s-code",
    sectionId: "custom-section",
    version: 1,
    props: {},
    componentTree: [{ id: "n-croot", type: "section", props: {}, children: [{ id: "n-code", type: "code", props: { source: "<p>Hi</p>", css: "", schema: { name: "X", settings: [] }, settings: {}, blocks: [] }, children: [] }] }],
  };
  const page = [hero, about];
  const pageRequest = (sections: SectionInstance[], extra: Partial<EditorAgentTurnRequest> = {}) =>
    request({
      message: "make the whole page clearer",
      target: { kind: "page" },
      section: null,
      outline: sections.map((s) => ({ id: s.id, name: s.id, kind: "tree" })),
      content: { sections },
      pageSections: sections,
      ...extra,
    });

  it("shows the page's sections, edits several in one call and marks the target", async () => {
    const callModel = vi.fn(async (_args: { text: string }) =>
      answer([
        row({ op: "set_text", sectionId: "s-hero", nodeId: "n-title", prop: "text", ar: "اطلب الآن", en: "Order now" }),
        row({ op: "set_text", sectionId: "s-about", nodeId: "n-about", prop: "text", ar: "قصتنا", en: "Our story" }),
      ]),
    );
    const result = await runEditorAgentTurn(pageRequest(page, { page: { name: "Home", kind: "home" } }), { callModel });
    expect(callModel).toHaveBeenCalledTimes(1);
    const sent = callModel.mock.calls[0]![0].text;
    expect(sent).toContain('Page: "Home", the store\'s home page.');
    expect(sent).toContain("TREE SECTION s-hero");
    expect(sent).toContain("TREE SECTION s-about");
    expect(sent).toContain(`at most ${MAX_PAGE_OPS_PER_TURN} ops`);
    expect(sent).not.toContain("Not shown this turn");
    expect(result.applied.map((a) => a.sectionId)).toEqual(["s-hero", "s-about"]);
    expect(result.target).toEqual({ kind: "page", scope: "page" });
  });

  it("refuses element and code ops on sections the model wasn't shown, but lets it move or remove them", async () => {
    const sections = [hero, bigSection(1), bigSection(2), bigSection(3), code, about];
    const callModel = vi.fn(async (_args: { text: string }) =>
      answer([
        row({ op: "set_text", sectionId: "s-big3", nodeId: "n-big3-0", prop: "text", ar: "x", en: "x" }),
        row({ op: "set_style", sectionId: "s-code", nodeId: null, breakpoint: "desktop", styleJson: '{"paddingTop":8}' }),
        row({ op: "update_code_section", sectionId: "s-code", file: GOOD_FILE }),
        row({ op: "convert_to_code_section", sectionId: "s-big3", file: GOOD_FILE }),
        row({ op: "set_text", sectionId: "s-about", nodeId: "n-about", prop: "text", ar: "قصتنا", en: "Our story" }),
        row({ op: "move_section", sectionId: "s-big3", to: 5 }),
        row({ op: "remove_section", sectionId: "s-code" }),
      ]),
    );
    const result = await runEditorAgentTurn(pageRequest(sections), { callModel });
    const sent = callModel.mock.calls[0]![0].text;
    expect(sent).toContain("Not shown this turn: s-big3, s-code.");
    expect(sent).toContain("TREE SECTION s-big2");
    expect(sent).not.toContain("TREE SECTION s-big3");
    expect(new TextEncoder().encode(sent).length).toBeLessThan(MAX_PAGE_PROMPT_BYTES + 2048);
    expect(sent).not.toContain("CODE SECTION");
    // A later, smaller section still fits after the one that was left out.
    expect(sent).toContain("TREE SECTION s-about");
    expect(result.rejected).toEqual([0, 1, 2, 3].map((index) => ({ index, code: "outside_target" })));
    expect(result.applied.map((a) => a.op.op)).toEqual(["set_text", "move_section", "remove_section"]);
    expect(result.content.sections.map((s) => s.id)).toEqual(["s-hero", "s-big1", "s-big2", "s-about", "s-big3"]);
  });

  describe("Liquid sections (F-153)", () => {
    const FILE = joinSectionFile({
      source: "<h2>{{ section.settings.title }}</h2><ul>{% for block in section.blocks %}<li>{{ block.settings.text }}</li>{% endfor %}</ul>",
      css: "h2{color:#123456}",
      schema: { name: "Points", settings: [{ id: "title", type: "text", label: "Title" }], blocks: [{ type: "point", name: "Point", settings: [{ id: "text", type: "text", label: "Text" }] }] } as never,
    });
    const liquid = (id: string): SectionInstance => {
      const built = serverCodeProps(FILE, { name: id, settings: { title: { ar: "قديم", en: "Old" } }, blocks: [{ id: "b1", type: "point", settings: { text: { ar: "شحن", en: "Delivery" } } }] });
      expect(built.issues).toEqual([]);
      return { id, sectionId: "custom-section", version: 1, props: {}, componentTree: [{ id: `${id}-root`, type: "section", props: {}, children: [{ id: `${id}-code`, type: "code", props: built.props as never, children: [] }] }] };
    };
    const sections = [liquid("s-one"), liquid("s-two"), about];

    it("a whole-page request changes several Liquid sections by their values, in one call and with no look retry", async () => {
      const checkRendered = vi.fn(async () => [{ code: "look_no_container", message: "x" }]);
      const callModel = vi.fn(async (_args: { text: string }) =>
        answer([
          row({ op: "set_section_settings", sectionId: "s-one", settingsJson: '{"title":{"ar":"جديد","en":"New"}}' }),
          row({ op: "set_block_settings", sectionId: "s-two", blockId: "b1", settingsJson: '{"text":{"ar":"استرجاع","en":"Returns"}}' }),
          row({ op: "set_text", sectionId: "s-about", nodeId: "n-about", prop: "text", ar: "قصتنا", en: "Our story" }),
        ]),
      );
      const result = await runEditorAgentTurn(pageRequest(sections, { allowCode: true, checkRendered }), { callModel });
      const sent = callModel.mock.calls[0]![0].text;
      expect(sent).toContain("CODE SECTION s-one");
      expect(sent).toContain("shown by its settings and blocks, without its file");
      expect(sent).not.toContain("color:#123456");
      expect(sent).not.toContain("Not shown this turn");
      expect(result.rejected).toEqual([]);
      expect(result.applied.map((a) => a.sectionId)).toEqual(["s-one", "s-two", "s-about"]);
      expect(result.codeNodes.map((n) => n.nodeId)).toEqual(["s-one-code", "s-two-code"]);
      expect(callModel).toHaveBeenCalledTimes(1);
      expect(checkRendered).not.toHaveBeenCalled();
      // The editor re-applies the same ops to its own draft.
      expect(applySectionOps({ sections }, result.ops, { target: result.target, defaultLocale: "ar", allowCode: true }).rejected).toEqual([]);
    });

    it("refuses file, convert and CSS ops on them: the model never saw the code", async () => {
      const result = await runEditorAgentTurn(pageRequest(sections, { allowCode: true, maxModelCalls: 1 }), {
        callModel: async () =>
          answer([
            row({ op: "update_code_section", sectionId: "s-one", file: GOOD_FILE }),
            row({ op: "patch_code_section", sectionId: "s-one", editsJson: '[{"find":"<ul>","replace":"<ol>"}]' }),
            row({ op: "convert_to_code_section", sectionId: "s-one", file: GOOD_FILE }),
            row({ op: "set_custom_css", sectionId: "s-one", nodeId: null, css: "h2{color:red}" }),
            row({ op: "set_section_settings", sectionId: "s-about", settingsJson: '{"title":"x"}' }),
            row({ op: "move_section", sectionId: "s-one", to: 2 }),
          ]),
      });
      expect(result.rejected).toEqual([
        ...[0, 1, 2, 3].map((index) => ({ index, code: "outside_target" })),
        { index: 4, code: "not_code_section" },
      ]);
      expect(result.applied.map((a) => a.op.op)).toEqual(["move_section"]);
    });
  });

  it("allows more ops than a section turn, up to the page cap", async () => {
    const many = (count: number) => Array.from({ length: count }, (_, i) => row({ op: "set_text", sectionId: "s-hero", nodeId: "n-title", prop: "text", ar: `ع ${i}`, en: `T ${i}` }));
    const pageTurn = await runEditorAgentTurn(pageRequest(page), { callModel: async () => answer(many(MAX_PAGE_OPS_PER_TURN + 2)) });
    expect(pageTurn.applied).toHaveLength(MAX_PAGE_OPS_PER_TURN);
    expect(pageTurn.rejected.map((r) => r.code)).toEqual(["too_many_ops", "too_many_ops"]);
    // The editor re-applies them with the returned target: the same cap.
    expect(applySectionOps({ sections: page }, pageTurn.ops, { target: pageTurn.target, defaultLocale: "ar", allowCode: true }).applied).toHaveLength(MAX_PAGE_OPS_PER_TURN);
    const sectionTurn = await runEditorAgentTurn(request(), { callModel: async () => answer(many(MAX_OPS_PER_TURN + 2)) });
    expect(sectionTurn.applied).toHaveLength(MAX_OPS_PER_TURN);
  });

  it("is opt-in: a host that sends no page sections, or targets a section, gets the turn it always got", async () => {
    // The dock's page turn: stand-ins of the outline, no sections shown, no scope on the target.
    const outlineOnly = await runEditorAgentTurn(
      request({ target: { kind: "page" }, section: null, content: buildAgentContent({ target: { kind: "page" }, section: null, outlineIds: ["s-hero", "s-2"] })! }),
      { callModel: async ({ text: sent }) => (expect(sent).toContain("No section is selected"), answer([])) },
    );
    expect(outlineOnly.target).toEqual({ kind: "page" });
    // A targeted section wins over page sections, and a scope the host made up is dropped.
    const targeted = await runEditorAgentTurn(request({ target: { kind: "page", sectionId: "s-hero", scope: "page" }, pageSections: page }), {
      callModel: async ({ text: sent }) => (expect(sent).not.toContain("whole page"), answer([row({ op: "remove_section", sectionId: "s-2" })])),
    });
    expect(targeted.target).toEqual({ kind: "page", sectionId: "s-hero" });
    expect(targeted.rejected).toEqual([{ index: 0, code: "outside_target" }]);
    expect(maxOpsFor({ kind: "header", scope: "page" })).toBe(MAX_OPS_PER_TURN);
    expect(maxOpsFor({ kind: "page", sectionId: "s", scope: "page" })).toBe(MAX_OPS_PER_TURN);
  });
});

describe("suggestions", () => {
  it("returns the model's follow-ups cleaned, and none when the schema has none (the dock)", async () => {
    const withIdeas = await runEditorAgentTurn(request(), { callModel: async () => ({ ...answer([]), suggestions: ["  Make the\nbutton bigger ", "Make the button bigger", "<b>Add</b> a photo", "y".repeat(81), 7 as unknown as string, "Third", "Fourth"] }) });
    expect(withIdeas.suggestions).toEqual(["Make the button bigger", "Add a photo", "Third"]);
    expect((await runEditorAgentTurn(request(), { callModel: async () => answer([]) })).suggestions).toEqual([]);
    expect(cleanAgentSuggestions(null)).toEqual([]);
    expect(cleanAgentSuggestions("x")).toEqual([]);
  });

  it("the dock's schema has no suggestions; the Edit with AI one adds a flat nullable list", () => {
    expect(Object.keys(editorAgentModelOutputSchema.shape)).toEqual(["reply", "ops", "photos"]);
    expect(Object.keys(editorAgentModelOutputWithSuggestionsSchema.shape)).toEqual(["reply", "ops", "photos", "suggestions"]);
    expect(editorAgentModelOutputWithSuggestionsSchema.safeParse({ reply: "x", ops: [], suggestions: null }).success).toBe(true);
    expect(editorAgentModelOutputWithSuggestionsSchema.safeParse({ reply: "x", ops: [], suggestions: ["a"] }).success).toBe(true);
  });
});

describe("buildAgentContent", () => {
  it("puts the section among stand-ins of the outline", () => {
    const content = buildAgentContent({ target: { kind: "page", sectionId: "s-hero" }, section: hero, outlineIds: ["s-0", "s-hero"] })!;
    expect(content.sections.map((s) => s.id)).toEqual(["s-0", "s-hero"]);
    expect(content.sections[0]!.componentTree).toEqual([]);
  });

  it("refuses a section that isn't the target or isn't on the page", () => {
    expect(buildAgentContent({ target: { kind: "page", sectionId: "s-other" }, section: hero, outlineIds: ["s-hero", "s-other"] })).toBeNull();
    expect(buildAgentContent({ target: { kind: "page", sectionId: "s-hero" }, section: hero, outlineIds: ["s-2"] })).toBeNull();
    expect(buildAgentContent({ target: { kind: "page", sectionId: "s-hero" }, section: null, outlineIds: ["s-hero"] })).toBeNull();
    expect(buildAgentContent({ target: { kind: "header" }, section: hero, outlineIds: [] })!.sections).toHaveLength(1);
    expect(buildAgentContent({ target: { kind: "page" }, section: null, outlineIds: ["a", "b"] })!.sections).toHaveLength(2);
  });
});

describe("model output", () => {
  it("leaves out null fields and parses the JSON ones", () => {
    expect(toSectionOpCandidate(row({ op: "add_code_section", file: "x", settingsJson: '{"title":"A"}', blocksJson: '[{"type":"item"}]', sectionId: "ignored" }))).toEqual({
      op: "add_code_section",
      file: "x",
      settings: { title: "A" },
      blocks: [{ type: "item" }],
    });
    expect(toSectionOpCandidate(row({ op: "set_text", sectionId: "s", nodeId: "n", prop: "text", ar: "أ" }))).toEqual({ op: "set_text", sectionId: "s", nodeId: "n", prop: "text", ar: "أ" });
  });

  it("patch_code_section: parses editsJson, and a broken one is an invalid op", () => {
    expect(toSectionOpCandidate(row({ op: "patch_code_section", sectionId: "s", file: "ignored", editsJson: '[{"find":"a","replace":"b"}]', settingsJson: '{"title":"A"}' }))).toEqual({
      op: "patch_code_section",
      sectionId: "s",
      edits: [{ find: "a", replace: "b" }],
      settings: { title: "A" },
    });
    const broken = toSectionOpCandidate(row({ op: "patch_code_section", sectionId: "s", editsJson: "[{find" }));
    expect(applySectionOps({ sections: [] }, [broken], { target: { kind: "page" }, defaultLocale: "ar", allowCode: true }).rejected[0]!.code).toBe("invalid_op");
    // editsJson is only read for a patch.
    expect(toSectionOpCandidate(row({ op: "update_code_section", sectionId: "s", editsJson: '[{"find":"a","replace":"b"}]' }))).toEqual({ op: "update_code_section", sectionId: "s" });
  });

  it("caps and cleans the reply", () => {
    expect(cleanAgentReply(`  ${"a".repeat(700)}\u0000`)).toHaveLength(600);
    expect(cleanAgentReply(null)).toBe("");
  });
});

describe("runEditorAgentTurn: ready sections from the Liquid library (F-142g, F-146e)", () => {
  type Call = { system: string; text: string };
  const libRow = (kit: string, extra: Partial<EditorAgentModelOp> = {}) => row({ op: "add_library_section", kit, ...extra });

  it("offers the picked library entries and adds one as a valid code section; the editor gets add_code_section with the entry's file and source", async () => {
    const callModel = vi.fn(async (_args: Call) => answer([libRow("steps", { settingsJson: '{"heading":{"en":"How to order"}}' })]));
    const result = await runEditorAgentTurn(request({ message: "add the steps of how to order" }), { callModel });
    const { system, text } = callModel.mock.calls[0]![0];
    expect(system).toContain("add_library_section {after, kit");
    expect(system).not.toContain("add_kit_section");
    expect(text).toContain("Ready sections for add_library_section");
    expect(text).toMatch(/^- steps — Numbered steps/m);
    expect(result.rejected).toEqual([]);
    const op = result.ops[0] as { op: string; file: string; settings: Record<string, unknown>; newSectionId: string; source?: string };
    expect(op.op).toBe("add_code_section");
    const entry = splitSectionFile(libraryAddition("steps", { defaultLocale: "ar" })!.file);
    const sent = splitSectionFile(op.file);
    expect(sent.source).toBe(entry.source);
    expect(sent.css).toBe(entry.css);
    expect(op.source).toBe(libraryAddition("steps", { defaultLocale: "ar" })!.source);
    // A language left out keeps the setting's own text.
    expect(op.settings).toMatchObject({ heading: { ar: "خطوة بخطوة", en: "How to order" } });
    expect(result.codeNodes).toHaveLength(1);
    expect(result.content.sections.map((s) => s.id)).toEqual(["s-hero", op.newSectionId, "s-2"]);
    expect(result.content.sections[1]!.source).toBe(op.source);
    expect(result.summary).toEqual(["Added a new section"]);
    // The browser re-applies the normalised op with no library and gets the same page.
    const again = applySectionOps(request().content, result.ops, { target: result.target, defaultLocale: "ar", allowCode: true });
    expect(again.rejected).toEqual([]);
    expect(again.content).toEqual(result.content);
  });

  it("picks from an Egyptian Arabic request too", async () => {
    const callModel = vi.fn(async (_args: Call) => answer([]));
    await runEditorAgentTurn(request({ message: "ضيف سلايدر للتصنيفات" }), { callModel });
    expect(callModel.mock.calls[0]![0].text).toMatch(/^- categories-circles — /m);
  });

  it("refuses an entry id the model invents, or one not offered this turn (kit_not_found)", async () => {
    const callModel = vi.fn(async (_args: Call) => answer([libRow("pricing-table"), libRow("promises")]));
    const result = await runEditorAgentTurn(request({ message: "add the steps of how to order" }), { callModel });
    expect(result.rejected.map((r) => r.code)).toEqual(["kit_not_found", "kit_not_found"]);
    expect(result.applied).toEqual([]);
    expect(callModel).toHaveBeenCalledTimes(1);
  });

  it("an older chat's add_kit_section naming an offered entry still works", async () => {
    const callModel = vi.fn(async (_args: Call) => answer([row({ op: "add_kit_section", kit: "steps" })]));
    const result = await runEditorAgentTurn(request({ message: "add the steps of how to order" }), { callModel });
    expect(result.rejected).toEqual([]);
    expect((result.ops[0] as { source?: string }).source).toMatch(/^liquid:steps@/);
  });

  it("offers no ready section for a message that names none, and ignores a host's own list", async () => {
    const callModel = vi.fn(async (_args: Call) => answer([libRow("steps")]));
    const result = await runEditorAgentTurn(request({ message: "make the title red", kitCandidates: ["steps"] }), { callModel });
    const { system, text } = callModel.mock.calls[0]![0];
    expect(system).not.toContain("add_library_section");
    expect(text).not.toContain("Ready sections");
    expect(result.rejected.map((r) => r.code)).toEqual(["kit_not_found"]);
  });

  it("shows at most 3 ready sections, however many the message names", async () => {
    const callModel = vi.fn(async (_args: Call) => answer([]));
    await runEditorAgentTurn(request({ message: "add a hero, products slider, categories grid, steps, newsletter and our story" }), { callModel });
    const text = callModel.mock.calls[0]![0].text;
    const block = text.split("Ready sections for add_library_section")[1]!.split("\n\n")[0]!;
    expect(block.split("\n").filter((l) => l.startsWith("- ")).length).toBe(3);
  });

  it("offers none when code is off, on a header turn, or when allowedOps leaves the op out (the Code Editor's list)", async () => {
    for (const extra of [{ allowCode: false }, { allowedOps: ["update_code_section", "patch_code_section"] as const }]) {
      const callModel = vi.fn(async (_args: Call) => answer([]));
      await runEditorAgentTurn(request({ message: "add a hero", ...extra, allowedOps: extra.allowedOps ? [...extra.allowedOps] : undefined }), { callModel });
      expect(callModel.mock.calls[0]![0].system).not.toContain("add_library_section");
      expect(callModel.mock.calls[0]![0].text).not.toContain("Ready sections");
    }
    const callModel = vi.fn(async (_args: Call) => answer([libRow("steps")]));
    const header = await runEditorAgentTurn(
      request({ message: "add a hero", target: { kind: "header" }, section: hero, content: buildAgentContent({ target: { kind: "header" }, section: hero, outlineIds: [] })! }),
      { callModel },
    );
    expect(callModel.mock.calls[0]![0].text).not.toContain("Ready sections");
    expect(header.rejected.map((r) => r.code)).toEqual(["chrome_locked"]);
  });

  it("toSectionOpCandidate maps library and settings rows", () => {
    expect(toSectionOpCandidate(row({ op: "add_library_section", kit: "hero-full", after: "end", file: "ignored", settingsJson: '{"heading":{"ar":"أ","en":"A"}}' }))).toEqual({
      op: "add_library_section",
      after: "end",
      entryId: "hero-full",
      settings: { heading: { ar: "أ", en: "A" } },
    });
    expect(toSectionOpCandidate(row({ op: "add_kit_section", kit: "faq" }))).toEqual({ op: "add_kit_section", kit: "faq" });
    expect(toSectionOpCandidate(row({ op: "set_section_settings", sectionId: "s-1", settingsJson: '{"layout":"rail"}' }))).toEqual({ op: "set_section_settings", sectionId: "s-1", values: { layout: "rail" } });
    expect(toSectionOpCandidate(row({ op: "add_block", sectionId: "s-1", blockType: "item", to: 2, settingsJson: '{"q":{"en":"Q"}}' }))).toEqual({ op: "add_block", sectionId: "s-1", type: "item", at: 2, settings: { q: { en: "Q" } } });
    expect(toSectionOpCandidate(row({ op: "move_block", sectionId: "s-1", blockId: "b1", to: 0 }))).toEqual({ op: "move_block", sectionId: "s-1", blockId: "b1", to: 0 });
    expect(toSectionOpCandidate(row({ op: "remove_block", sectionId: "s-1", blockId: "b1" }))).toEqual({ op: "remove_block", sectionId: "s-1", blockId: "b1" });
    expect(toSectionOpCandidate(row({ op: "set_block_settings", sectionId: "s-1", blockId: "b1", settingsJson: '{"q":"x"}' }))).toEqual({ op: "set_block_settings", sectionId: "s-1", blockId: "b1", values: { q: "x" } });
  });
});

describe("runEditorAgentTurn: a targeted Liquid section (F-146e)", () => {
  type Call = { system: string; text: string };
  const liquid = (): SectionInstance => {
    const added = libraryAddition("promises", { defaultLocale: "ar" })!;
    const made = applySectionOps({ sections: [] }, [{ op: "add_code_section", file: added.file, settings: added.settings, source: added.source }], {
      target: { kind: "page" },
      defaultLocale: "ar",
      allowCode: true,
      makeId: (kind) => (kind === "section" ? "s-l" : `n-l${++seq}`),
    });
    return made.content.sections[0]!;
  };

  it("lists the section's settings and applies settings ops with the server checks, even with code sections off", async () => {
    const section = liquid();
    const callModel = vi.fn(async (_args: Call) =>
      answer([
        row({ op: "set_section_settings", sectionId: "s-l", settingsJson: '{"title_1":{"en":"Free delivery"}}' }),
        row({ op: "set_section_settings", sectionId: "s-l", settingsJson: '{"icon_1":"not-an-icon"}' }),
        row({ op: "set_text", sectionId: "s-l", nodeId: section.componentTree![0]!.children[0]!.id, prop: "text", ar: "x" }),
      ]),
    );
    const result = await runEditorAgentTurn(
      request({ message: "change the first promise", allowCode: false, target: { kind: "page", sectionId: "s-l" }, section, outline: [{ id: "s-l", name: "Promises", kind: "code" }], content: buildAgentContent({ target: { kind: "page", sectionId: "s-l" }, section, outlineIds: ["s-l"] })! }),
      { callModel },
    );
    const { text } = callModel.mock.calls[0]![0];
    expect(text).toMatch(/^- title_1 \| text \| ar=/m);
    expect(text).toMatch(/^- icon_1 \| select: /m);
    expect(result.rejected.map((r) => r.code)).toEqual(["bad_setting_value", "liquid_use_settings"]);
    expect(result.ops).toHaveLength(1);
    const node = result.content.sections[0]!.componentTree![0]!.children[0]!;
    const title = (node.props.settings as Record<string, { ar: string; en: string }>).title_1!;
    expect(title.en).toBe("Free delivery");
    expect(title.ar).not.toBe("");
    // The library tag survives a settings change (the code is the same).
    expect(result.content.sections[0]!.source).toBe(section.source);
    expect(callModel).toHaveBeenCalledTimes(1);
  });
});

describe("photos to tap (F-142, owner 2026-12-25)", () => {
  const list: SectionInstance = {
    id: "s-list",
    sectionId: "custom-section",
    version: 1,
    props: {},
    componentTree: [{ id: "l-root", type: "section", props: { label: "الأقسام" }, children: [{ id: "l-cats", type: "categoryList", props: { level: "all" }, children: [] }] }],
  };
  const categories = [{ id: "11111111-1111-4111-8111-111111111111", name: "Dresses", nameAr: "فساتين" }, { id: "22222222-2222-4222-8222-222222222222", name: "Bags", nameAr: "شنط" }];
  const req = (extra: Partial<EditorAgentTurnRequest> = {}): EditorAgentTurnRequest => ({
    message: "غير صور الأقسام",
    uiLocale: "ar",
    contentLocale: "ar",
    target: { kind: "page", sectionId: "s-list" },
    section: list,
    outline: [{ id: "s-list", name: "الأقسام", kind: "tree" }],
    history: [],
    store: { name: "متجري", defaultLocale: "ar", locales: ["ar", "en"] },
    allowCode: false,
    content: { sections: [list] },
    maxModelCalls: 2,
    photos: true,
    categories,
    ...extra,
  });
  const HOW_TO = "أهلاً بك! عشان تغير صور الأقسام، تقدر تروح لإعدادات القسم.";

  it("shows the model the categories and returns the places it asks for", async () => {
    const callModel = vi.fn(async (_: { system: string; text: string }) => ({ reply: "اختار صورة لكل قسم، أو ارفع صورتك.", ops: [], photos: [{ sectionId: null, nodeId: null, settingId: null, blockId: null, categoryId: "c2", query: "leather bags" }] }));
    const result = await runEditorAgentTurn(req(), { callModel });
    expect(callModel.mock.calls[0]![0].text).toContain('- c1 | "فساتين / Dresses"');
    expect(callModel.mock.calls[0]![0].system).toContain("one tap puts one on the site");
    expect(result.photoAsks).toEqual([{ slot: { kind: "category", categoryId: categories[1]!.id }, label: "شنط", query: "leather bags" }]);
    expect(result.ops).toEqual([]);
  });

  it("the model only explains (the owner's case): code still returns every category, and no greeting", async () => {
    const result = await runEditorAgentTurn(req(), { callModel: async () => ({ reply: HOW_TO, ops: [] }) });
    expect(result.photoAsks.map((a) => a.label)).toEqual(["فساتين", "شنط"]);
    expect(result.reply).not.toContain("أهلاً");
  });

  it("nothing on a host without photos, for another request, or for a section the model wasn't shown", async () => {
    const photo = { sectionId: "s-hidden", nodeId: "x", settingId: null, blockId: null, categoryId: null, query: "x y" };
    const answer = { callModel: async () => ({ reply: HOW_TO, ops: [], photos: [photo] }) };
    expect((await runEditorAgentTurn(req({ photos: false }), answer)).photoAsks).toEqual([]);
    expect((await runEditorAgentTurn(req({ message: "make it blue" }), answer)).photoAsks).toEqual([]);
  });
});
