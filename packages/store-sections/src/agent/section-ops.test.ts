import { describe, expect, it } from "vitest";
import type { ComponentNode, SectionInstance } from "../config/schema";
import { normalizeCodeNodeProps } from "../code/code-node";
import { joinSectionFile, splitSectionFile } from "../code/section-file";
import { codeFileHash } from "../templates/kit/library/source";
import {
  codeSectionNode,
  applySectionOps,
  codeSectionInstance,
  describeAppliedOp,
  findCodeNode,
  isSafeAgentHref,
  liquidTextSettings,
  MAX_CODE_OPS_PER_TURN,
  MAX_OPS_PER_TURN,
  SECTION_OP_NAMES,
  type ApplySectionOpsOptions,
} from "./section-ops";

const node = (id: string, type: ComponentNode["type"], props: Record<string, unknown> = {}, children: ComponentNode[] = [], extra: Partial<ComponentNode> = {}): ComponentNode => ({
  id,
  type,
  props,
  children,
  ...extra,
});

function hero(id = "s-hero"): SectionInstance {
  return {
    id,
    sectionId: "custom-section",
    version: 1,
    props: {},
    componentTree: [
      node(`${id}-root`, "section", {}, [
        node(`${id}-title`, "heading", { text: "أهلا", level: "h2", translations: { en: { text: "Hello" } } }, [], { style: { fontSize: "3xl" } }),
        node(`${id}-cta`, "button", { label: "تسوق", href: "/products" }),
        node(`${id}-bound`, "text", { bind: "title", text: "اسم المنتج" }),
        node(`${id}-img`, "image", { src: "", alt: "" }),
      ]),
    ],
  };
}

const FAQ_FILE = joinSectionFile({
  source: `<div class="faq"><h2>{{ section.settings.title }}</h2>{% for block in section.blocks %}<details {{ block.attributes }}><summary>{{ block.settings.q }}</summary>{{ block.settings.a }}</details>{% endfor %}</div>`,
  css: ".faq { padding-block: 24px; }",
  schema: {
    name: { ar: "أسئلة", en: "FAQ" },
    settings: [
      { type: "text", id: "title", label: { ar: "العنوان", en: "Title" }, default: { ar: "أسئلة شائعة", en: "FAQ" } },
      { type: "product", id: "featured", label: { ar: "منتج", en: "Product" } },
    ],
    blocks: [
      {
        type: "item",
        name: { ar: "سؤال", en: "Question" },
        settings: [
          { type: "text", id: "q", label: { ar: "السؤال", en: "Question" } },
          { type: "richtext", id: "a", label: { ar: "الإجابة", en: "Answer" } },
        ],
      },
    ],
    default: { blocks: [{ type: "item", settings: { q: { ar: "س١", en: "Q1" }, a: { ar: "<p>ج</p>", en: "<p>A</p>" } } }] },
  },
});

let seq = 0;
const opts = (extra: Partial<ApplySectionOpsOptions> = {}): ApplySectionOpsOptions => ({
  target: { kind: "page", sectionId: "s-hero" },
  defaultLocale: "ar",
  allowCode: true,
  makeId: (kind) => `${kind === "section" ? "s" : "n"}-t${++seq}`,
  ...extra,
});

const page = () => ({ sections: [hero("s-a"), hero("s-hero"), hero("s-b")] });

describe("applySectionOps", () => {
  it("never mutates its input", () => {
    const content = page();
    const before = JSON.stringify(content);
    applySectionOps(content, [{ op: "set_text", sectionId: "s-hero", nodeId: "s-hero-title", prop: "text", ar: "جديد" }, { op: "remove_section", sectionId: "s-hero" }], opts());
    expect(JSON.stringify(content)).toBe(before);
  });

  it("lists every op name", () => {
    expect(SECTION_OP_NAMES).toHaveLength(22);
  });

  describe("set_text", () => {
    it("writes the default language in props and the other in translations", () => {
      const { content, applied } = applySectionOps(page(), [{ op: "set_text", sectionId: "s-hero", nodeId: "s-hero-title", prop: "text", ar: "عرض", en: "Sale" }], opts());
      expect(applied).toHaveLength(1);
      const title = content.sections[1]!.componentTree![0]!.children[0]!;
      expect(title.props.text).toBe("عرض");
      expect((title.props.translations as Record<string, Record<string, string>>).en!.text).toBe("Sale");
    });

    it("writes English in props for an English-default store", () => {
      const { content } = applySectionOps(page(), [{ op: "set_text", sectionId: "s-hero", nodeId: "s-hero-title", prop: "text", en: "Sale" }], opts({ defaultLocale: "en" }));
      expect(content.sections[1]!.componentTree![0]!.children[0]!.props.text).toBe("Sale");
    });

    it("cleans HTML and caps the length", () => {
      const { applied } = applySectionOps(page(), [{ op: "set_text", sectionId: "s-hero", nodeId: "s-hero-title", prop: "text", ar: `<b onclick="x()">مرحبا</b><script>alert(1)</script>${"ا".repeat(500)}` }], opts());
      const op = applied[0]!.op as { ar: string };
      expect(op.ar).not.toMatch(/script|onclick/);
      expect(op.ar.length).toBeLessThanOrEqual(200);
    });

    it("refuses props that aren't text, bound elements and empty text", () => {
      const { rejected } = applySectionOps(
        page(),
        [
          { op: "set_text", sectionId: "s-hero", nodeId: "s-hero-title", prop: "level", ar: "h1" },
          { op: "set_text", sectionId: "s-hero", nodeId: "s-hero-bound", prop: "text", ar: "x" },
          { op: "set_text", sectionId: "s-hero", nodeId: "s-hero-title", prop: "text", ar: "  " },
          { op: "set_text", sectionId: "s-hero", nodeId: "missing", prop: "text", ar: "x" },
        ],
        opts(),
      );
      expect(rejected.map((r) => r.code)).toEqual(["not_text_prop", "bound_node", "empty_text", "node_not_found"]);
    });

    it("accepts a button label and an image alt text", () => {
      const { applied } = applySectionOps(
        page(),
        [
          { op: "set_text", sectionId: "s-hero", nodeId: "s-hero-cta", prop: "label", ar: "اطلب الآن", en: "Order now" },
          { op: "set_text", sectionId: "s-hero", nodeId: "s-hero-img", prop: "alt", ar: "صورة" },
        ],
        opts(),
      );
      expect(applied).toHaveLength(2);
    });
  });

  describe("set_image", () => {
    const MEDIA = "https://cdn.example/storage/v1/object/public/store-media/a/b/c.jpg";
    const own = (src: string) => (src === MEDIA ? src : null);
    const withPhoto = () => {
      const content = page();
      const img = content.sections[1]!.componentTree![0]!.children[3]!;
      img.props = { ...img.props, src: "https://images.example/old.jpg" };
      return content;
    };

    it("puts an allowed photo and its alt text in both languages", () => {
      const { content, applied, rejected } = applySectionOps(
        page(),
        [{ op: "set_image", sectionId: "s-hero", nodeId: "s-hero-img", src: ` ${MEDIA} `, alt: { ar: "فستان <b>أحمر</b>", en: "Red dress" } }],
        opts({ allowImage: own }),
      );
      expect(rejected).toEqual([]);
      const img = content.sections[1]!.componentTree![0]!.children[3]!;
      expect(img.props.src).toBe(MEDIA);
      expect(img.props.alt).toBe("فستان أحمر");
      expect((img.props.translations as Record<string, Record<string, string>>).en!.alt).toBe("Red dress");
      expect(applied[0]!.op).toEqual({ op: "set_image", sectionId: "s-hero", nodeId: "s-hero-img", src: MEDIA, alt: { ar: "فستان أحمر", en: "Red dress" } });
      expect(describeAppliedOp(applied[0]!, "en")).toBe("Changed a photo");
    });

    it("refuses a link the host doesn't own, and unsafe links", () => {
      const { rejected, applied } = applySectionOps(
        page(),
        [
          { op: "set_image", sectionId: "s-hero", nodeId: "s-hero-img", src: "https://evil.example/x.jpg" },
          { op: "set_image", sectionId: "s-hero", nodeId: "s-hero-img", src: "javascript:alert(1)" },
          { op: "set_image", sectionId: "s-hero", nodeId: "s-hero-img", src: "//evil.example/x.jpg" },
        ],
        opts({ allowImage: own }),
      );
      expect(applied).toEqual([]);
      expect(rejected.map((r) => r.code)).toEqual(["image_not_allowed", "unsafe_url", "unsafe_url"]);
    });

    it("always accepts a photo already in the same section", () => {
      const content = withPhoto();
      const title = content.sections[1]!.componentTree![0]!.children;
      title.push({ id: "s-hero-img2", type: "image", props: { src: "", alt: "" }, children: [] });
      const { applied } = applySectionOps(content, [{ op: "set_image", sectionId: "s-hero", nodeId: "s-hero-img2", src: "https://images.example/old.jpg" }], opts({ allowImage: () => null }));
      expect(applied).toHaveLength(1);
    });

    it("does not reuse a photo of another section without the host's check", () => {
      const content = withPhoto();
      const { rejected } = applySectionOps(
        content,
        [{ op: "set_image", sectionId: "s-a", nodeId: "s-a-img", src: "https://images.example/old.jpg" }],
        opts({ target: { kind: "page", sectionId: "s-a" }, allowImage: () => null }),
      );
      expect(rejected.map((r) => r.code)).toEqual(["image_not_allowed"]);
    });

    it("sets the section's background photo on its root element", () => {
      const { content, applied } = applySectionOps(page(), [{ op: "set_image", sectionId: "s-hero", nodeId: "s-hero-root", src: MEDIA, alt: { ar: "x" } }], opts({ allowImage: own }));
      expect(applied[0]!.op).toEqual({ op: "set_image", sectionId: "s-hero", nodeId: "s-hero-root", src: MEDIA });
      expect((content.sections[1]!.style as { shell: { bgImage: string } }).shell.bgImage).toBe(MEDIA);
    });

    it("refuses elements without a photo and bound photos", () => {
      const content = page();
      content.sections[1]!.componentTree![0]!.children.push({ id: "s-hero-pimg", type: "image", props: { bind: "image", src: "" }, children: [] });
      const { rejected } = applySectionOps(
        content,
        [
          { op: "set_image", sectionId: "s-hero", nodeId: "s-hero-title", src: MEDIA },
          { op: "set_image", sectionId: "s-hero", nodeId: "s-hero-pimg", src: MEDIA },
          { op: "set_image", sectionId: "s-hero", nodeId: "nope", src: MEDIA },
        ],
        opts({ allowImage: own }),
      );
      expect(rejected.map((r) => r.code)).toEqual(["not_image", "bound_node", "node_not_found"]);
    });

    it("without a host check, takes any safe src (the editor re-applying the server's ops)", () => {
      const { applied } = applySectionOps(page(), [{ op: "set_image", sectionId: "s-hero", nodeId: "s-hero-img", src: "https://images.example/new.jpg" }], opts());
      expect(applied).toHaveLength(1);
    });
  });

  describe("set_style", () => {
    it("keeps only whitelisted keys and writes the breakpoint slot", () => {
      const { content, applied } = applySectionOps(
        page(),
        [{ op: "set_style", sectionId: "s-hero", nodeId: "s-hero-title", breakpoint: "mobile", style: { fontSize: "5xl", color: "#ff0000", position: "fixed", behavior: "url(x)" } }],
        opts(),
      );
      const title = content.sections[1]!.componentTree![0]!.children[0]!;
      expect(title.breakpointStyles?.mobile).toEqual({ fontSize: "5xl", color: "#ff0000" });
      expect(title.style).toEqual({ fontSize: "3xl" });
      expect((applied[0]!.op as { style: unknown }).style).toEqual({ fontSize: "5xl", color: "#ff0000" });
    });

    it("styles the root element when no node is named", () => {
      const { content, applied } = applySectionOps(page(), [{ op: "set_style", sectionId: "s-hero", style: { background: "secondary" } }], opts());
      expect(content.sections[1]!.componentTree![0]!.style).toEqual({ background: "secondary" });
      expect((applied[0]!.op as { nodeId: string }).nodeId).toBe("s-hero-root");
    });

    it("refuses a style with no valid key", () => {
      expect(applySectionOps(page(), [{ op: "set_style", sectionId: "s-hero", style: { fontSize: "huge" } }], opts()).rejected[0]!.code).toBe("invalid_style");
    });
  });

  it("set_custom_css sets, clears and caps", () => {
    const set = applySectionOps(page(), [{ op: "set_custom_css", sectionId: "s-hero", nodeId: "s-hero-title", css: ":root { letter-spacing: 1px; }" }], opts());
    expect(set.content.sections[1]!.componentTree![0]!.children[0]!.customCss).toBe(":root { letter-spacing: 1px; }");
    const cleared = applySectionOps(set.content, [{ op: "set_custom_css", sectionId: "s-hero", nodeId: "s-hero-title", css: " " }], opts());
    expect(cleared.content.sections[1]!.componentTree![0]!.children[0]!.customCss).toBeUndefined();
    const section = applySectionOps(page(), [{ op: "set_custom_css", sectionId: "s-hero", css: "h2 { color: red; }" }], opts());
    expect(section.content.sections[1]!.customCss).toBe("h2 { color: red; }");
    expect(applySectionOps(page(), [{ op: "set_custom_css", sectionId: "s-hero", css: "a{}".repeat(3000) }], opts()).rejected[0]!.code).toBe("css_too_large");
  });

  it("set_link keeps safe links and refuses the rest", () => {
    const { applied, rejected } = applySectionOps(
      page(),
      [
        { op: "set_link", sectionId: "s-hero", nodeId: "s-hero-cta", href: "/about" },
        { op: "set_link", sectionId: "s-hero", nodeId: "s-hero-cta", href: "javascript:alert(1)" },
        { op: "set_link", sectionId: "s-hero", nodeId: "s-hero-title", href: "/x" },
      ],
      opts(),
    );
    expect(applied).toHaveLength(1);
    expect(rejected.map((r) => r.code)).toEqual(["unsafe_url", "not_link"]);
    expect(isSafeAgentHref("tel:+201000000000")).toBe(true);
    expect(isSafeAgentHref("mailto:a@b.co")).toBe(true);
    expect(isSafeAgentHref("#faq")).toBe(true);
    expect(isSafeAgentHref("//evil.com")).toBe(false);
    expect(isSafeAgentHref("data:text/html,x")).toBe(false);
  });

  describe("element ops", () => {
    it("removes, duplicates and hides elements; the root stays", () => {
      const { content, rejected } = applySectionOps(
        page(),
        [
          { op: "remove_node", sectionId: "s-hero", nodeId: "s-hero-img" },
          { op: "duplicate_node", sectionId: "s-hero", nodeId: "s-hero-cta" },
          { op: "hide_node", sectionId: "s-hero", nodeId: "s-hero-title", device: "mobile" },
          { op: "remove_node", sectionId: "s-hero", nodeId: "s-hero-root" },
        ],
        opts(),
      );
      const children = content.sections[1]!.componentTree![0]!.children;
      expect(children.map((c) => c.type)).toEqual(["heading", "button", "button", "text"]);
      expect(children[0]!.breakpointStyles?.mobile).toEqual({ hidden: true });
      expect(children[0]!.style).toEqual({ fontSize: "3xl" });
      expect(rejected.map((r) => r.code)).toEqual(["root_node"]);
    });

    it("hides on every device when none is named", () => {
      const { content } = applySectionOps(page(), [{ op: "hide_node", sectionId: "s-hero", nodeId: "s-hero-cta" }], opts());
      const cta = content.sections[1]!.componentTree![0]!.children[1]!;
      expect(cta.style?.hidden).toBe(true);
      expect(cta.breakpointStyles?.tablet?.hidden).toBe(true);
      expect(cta.breakpointStyles?.mobile?.hidden).toBe(true);
    });
  });

  describe("section ops", () => {
    it("moves, duplicates and removes sections", () => {
      const page2 = { sections: [hero("s-a"), hero("s-b"), hero("s-c")] };
      const target = { kind: "page" as const };
      const moved = applySectionOps(page2, [{ op: "move_section", sectionId: "s-c", to: 0 }], opts({ target }));
      expect(moved.content.sections.map((s) => s.id)).toEqual(["s-c", "s-a", "s-b"]);
      const dup = applySectionOps(page2, [{ op: "duplicate_section", sectionId: "s-a" }], opts({ target }));
      expect(dup.content.sections).toHaveLength(4);
      expect(dup.content.sections[1]!.id).not.toBe("s-a");
      expect(dup.content.sections[1]!.componentTree![0]!.id).not.toBe("s-a-root");
      const removed = applySectionOps(page2, [{ op: "remove_section", sectionId: "s-b" }], opts({ target }));
      expect(removed.content.sections.map((s) => s.id)).toEqual(["s-a", "s-c"]);
    });

    it("refuses edits on a section the turn doesn't target", () => {
      const { rejected, applied } = applySectionOps(
        page(),
        [
          { op: "set_text", sectionId: "s-a", nodeId: "s-a-title", prop: "text", ar: "x" },
          { op: "remove_section", sectionId: "s-b" },
          { op: "set_text", sectionId: "s-hero", nodeId: "s-a-title", prop: "text", ar: "x" },
          { op: "set_text", sectionId: "s-ghost", nodeId: "x", prop: "text", ar: "x" },
        ],
        opts(),
      );
      expect(applied).toHaveLength(0);
      expect(rejected.map((r) => r.code)).toEqual(["outside_target", "outside_target", "node_not_found", "section_not_found"]);
    });

    it("keeps the header itself fixed but lets its elements change", () => {
      const header = { sections: [hero("s-hdr")] };
      const target = { kind: "header" as const, sectionId: "s-hdr" };
      const { applied, rejected } = applySectionOps(
        header,
        [
          { op: "set_text", sectionId: "s-hdr", nodeId: "s-hdr-title", prop: "text", ar: "x" },
          { op: "remove_section", sectionId: "s-hdr" },
          { op: "duplicate_section", sectionId: "s-hdr" },
          { op: "add_code_section", file: FAQ_FILE },
          { op: "convert_to_code_section", sectionId: "s-hdr", file: FAQ_FILE },
        ],
        opts({ target }),
      );
      expect(applied).toHaveLength(1);
      expect(rejected.map((r) => r.code)).toEqual(["chrome_locked", "chrome_locked", "chrome_locked", "chrome_locked"]);
    });
  });

  describe("code ops", () => {
    it("adds a code section after the target, with the schema's default blocks and server-made ids", () => {
      const { content, applied } = applySectionOps(page(), [{ op: "add_code_section", file: FAQ_FILE, name: "FAQ", settings: { featured: "p-evil" } }], opts());
      expect(content.sections.map((s) => s.id)).toEqual(["s-a", "s-hero", applied[0]!.sectionId, "s-b"]);
      const added = content.sections[2]!;
      expect(added.sectionId).toBe("custom-section");
      expect(added.componentTree![0]!.type).toBe("section");
      const code = findCodeNode(added.componentTree)!;
      expect(code.id).toBe(applied[0]!.codeNodeId);
      expect(code.props.blocks).toHaveLength(1);
      // Picks are never the model's: the seller picks in the sidebar.
      expect((code.props.settings as Record<string, unknown>).featured).toBeUndefined();
      const op = applied[0]!.op as { newSectionId: string; newNodeId: string; after: string };
      expect(op.newSectionId).toBe(added.id);
      expect(op.newNodeId).toBe(code.id);
      expect(op.after).toBe("s-hero");
    });

    it("applying the normalised op again gives the same section", () => {
      const first = applySectionOps(page(), [{ op: "add_code_section", file: FAQ_FILE }], opts());
      const again = applySectionOps(page(), first.applied.map((a) => a.op), opts());
      expect(again.content).toEqual(first.content);
    });

    it("updates a code section and keeps the seller's values for kept ids", () => {
      const added = applySectionOps(page(), [{ op: "add_code_section", file: FAQ_FILE }], opts());
      const id = added.applied[0]!.sectionId;
      const withValue = applySectionOps(added.content, [{ op: "update_code_section", sectionId: id, settings: { title: { ar: "أسئلتكم", en: "Your questions" }, featured: "p-1" } }], opts({ target: { kind: "page", sectionId: id } }));
      const code = findCodeNode(withValue.content.sections.find((s) => s.id === id)!.componentTree)!;
      expect((code.props.settings as Record<string, unknown>).title).toEqual({ ar: "أسئلتكم", en: "Your questions" });
      expect((code.props.settings as Record<string, unknown>).featured).toBeUndefined();
      // A new file without settings keeps the stored values.
      const newFile = FAQ_FILE.replace('class="faq"', 'class="faq faq--wide"');
      const updated = applySectionOps(withValue.content, [{ op: "update_code_section", sectionId: id, file: newFile }], opts({ target: { kind: "page", sectionId: id } }));
      const after = findCodeNode(updated.content.sections.find((s) => s.id === id)!.componentTree)!;
      expect(after.props.source).toContain("faq--wide");
      expect((after.props.settings as Record<string, unknown>).title).toEqual({ ar: "أسئلتكم", en: "Your questions" });
      expect(after.props.blocks).toEqual(code.props.blocks);
    });

    it("keeps the seller's picks on update", () => {
      const added = applySectionOps(page(), [{ op: "add_code_section", file: FAQ_FILE }], opts());
      const id = added.applied[0]!.sectionId;
      const sections = added.content.sections.map((s) =>
        s.id === id ? { ...s, componentTree: s.componentTree!.map((root) => ({ ...root, children: root.children.map((c) => ({ ...c, props: { ...c.props, settings: { ...(c.props.settings as object), featured: "p-mine" } } })) })) } : s,
      );
      const updated = applySectionOps({ sections }, [{ op: "update_code_section", sectionId: id, settings: { featured: "p-other" } }], opts({ target: { kind: "page", sectionId: id } }));
      expect((findCodeNode(updated.content.sections.find((s) => s.id === id)!.componentTree)!.props.settings as Record<string, unknown>).featured).toBe("p-mine");
    });

    describe("patch_code_section", () => {
      const withFaq = () => {
        const added = applySectionOps(page(), [{ op: "add_code_section", file: FAQ_FILE }], opts());
        const id = added.applied[0]!.sectionId;
        const seeded = applySectionOps(added.content, [{ op: "update_code_section", sectionId: id, settings: { title: { ar: "أسئلتكم", en: "Your questions" } } }], opts({ target: { kind: "page", sectionId: id } }));
        return { content: seeded.content, id, o: opts({ target: { kind: "page", sectionId: id } }) };
      };
      const codeOf = (content: { sections: SectionInstance[] }, id: string) => findCodeNode(content.sections.find((s) => s.id === id)!.componentTree)!;

      it("changes one line, keeps the seller's values, and returns an update with the whole file", () => {
        const { content, id, o } = withFaq();
        const before = codeOf(content, id);
        const { content: after, applied, rejected } = applySectionOps(content, [{ op: "patch_code_section", sectionId: id, edits: [{ find: 'class="faq"', replace: 'class="faq faq--wide"' }] }], o);
        expect(rejected).toEqual([]);
        const code = codeOf(after, id);
        expect(code.props.source).toContain("faq--wide");
        expect(code.props.css).toBe(before.props.css);
        expect((code.props.settings as Record<string, unknown>).title).toEqual({ ar: "أسئلتكم", en: "Your questions" });
        expect(code.props.blocks).toEqual(before.props.blocks);
        // The editor applies it as a plain update: no patch support needed in the browser.
        const op = applied[0]!.op as { op: string; file: string; edits?: unknown };
        expect(op.op).toBe("update_code_section");
        expect(op.edits).toBeUndefined();
        // The whole file, as the stored element joins it.
        expect(op.file).toBe(joinSectionFile({ source: code.props.source as string, css: code.props.css as string, schema: code.props.schema as never }));
        expect(op.file).toContain('class="faq faq--wide"');
        expect(op.file).toContain("{% schema %}");
        const again = applySectionOps(content, applied.map((a) => a.op), o);
        expect(again.content).toEqual(after);
      });

      it("matches the same result as update_code_section with the patched file", () => {
        const { content, id, o } = withFaq();
        const newFile = FAQ_FILE.replace("padding-block: 24px", "padding-block: 40px");
        const patched = applySectionOps(content, [{ op: "patch_code_section", sectionId: id, edits: [{ find: "padding-block: 24px", replace: "padding-block: 40px" }] }], o);
        const updated = applySectionOps(content, [{ op: "update_code_section", sectionId: id, file: newFile }], o);
        expect(patched.content).toEqual(updated.content);
        expect(patched.applied[0]!.op).toEqual(updated.applied[0]!.op);
      });

      it("refuses a find that is missing (patch_no_match) and changes nothing", () => {
        const { content, id, o } = withFaq();
        const result = applySectionOps(content, [{ op: "patch_code_section", sectionId: id, edits: [{ find: 'class="faq"', replace: 'class="x"' }, { find: "not in the file", replace: "y" }] }], o);
        expect(result.rejected[0]!.code).toBe("patch_no_match");
        expect(result.rejected[0]!.issues?.[0]?.message).toContain("Edit 2");
        expect(result.content).toEqual(content);
      });

      it("refuses a find that appears twice (patch_ambiguous) and changes nothing", () => {
        const { content, id, o } = withFaq();
        const result = applySectionOps(content, [{ op: "patch_code_section", sectionId: id, edits: [{ find: "summary>", replace: "summary >" }] }], o);
        expect(result.rejected[0]!.code).toBe("patch_ambiguous");
        expect(result.content).toEqual(content);
      });

      it("applies edits in order, each on the text the one before left", () => {
        const { content, id, o } = withFaq();
        const result = applySectionOps(
          content,
          [{ op: "patch_code_section", sectionId: id, edits: [{ find: 'class="faq"', replace: 'class="faq-one"' }, { find: 'class="faq-one"', replace: 'class="faq-two"' }] }],
          o,
        );
        expect(result.rejected).toEqual([]);
        expect(codeOf(result.content, id).props.source).toContain('class="faq-two"');
        // The second edit's find exists only after the first: in reverse order it misses.
        const reversed = applySectionOps(content, [{ op: "patch_code_section", sectionId: id, edits: [{ find: 'class="faq-one"', replace: "x" }, { find: 'class="faq"', replace: 'class="faq-one"' }] }], o);
        expect(reversed.rejected[0]!.code).toBe("patch_no_match");
      });

      it("a patched file that fails the checks is invalid_code with the issues", () => {
        const { content, id, o } = withFaq();
        const result = applySectionOps(content, [{ op: "patch_code_section", sectionId: id, edits: [{ find: "{% endfor %}", replace: "" }] }], {
          ...o,
          codeProps: (file, rest) => ({ props: { source: file, settings: rest.settings, blocks: rest.blocks } as never, issues: [{ code: "invalid_code", message: "Unclosed for", line: 1 }] }),
        });
        expect(result.rejected[0]!.code).toBe("invalid_code");
        expect(result.rejected[0]!.issues?.[0]?.message).toBe("Unclosed for");
      });

      it("keeps the caps: edits 1–10, find 1–2000, replace ≤ 8000; a tree section and the code op cap", () => {
        const { content, id, o } = withFaq();
        const bad = [
          [],
          Array.from({ length: 11 }, () => ({ find: "a", replace: "b" })),
          [{ find: "", replace: "b" }],
          [{ find: "x".repeat(2001), replace: "b" }],
          [{ find: 'class="faq"', replace: "x".repeat(8001) }],
        ];
        for (const edits of bad) expect(applySectionOps(content, [{ op: "patch_code_section", sectionId: id, edits }], o).rejected[0]!.code).toBe("invalid_op");
        expect(applySectionOps(page(), [{ op: "patch_code_section", sectionId: "s-hero", edits: [{ find: "a", replace: "b" }] }], opts()).rejected[0]!.code).toBe("not_code_section");
        const many = Array.from({ length: MAX_CODE_OPS_PER_TURN + 1 }, (_, i) => ({ op: "patch_code_section", sectionId: id, edits: [{ find: i === 0 ? 'class="faq"' : `class="faq${"-x".repeat(i)}"`, replace: `class="faq${"-x".repeat(i + 1)}"` }] }));
        const capped = applySectionOps(content, many, o);
        expect(capped.applied).toHaveLength(MAX_CODE_OPS_PER_TURN);
        expect(capped.rejected.map((r) => r.code)).toEqual(["too_many_code_ops"]);
        expect(applySectionOps(content, [{ op: "patch_code_section", sectionId: id, edits: [{ find: 'class="faq"', replace: "x" }] }], { ...o, allowCode: false }).rejected[0]!.code).toBe("code_disabled");
      });
    });

    it("refuses update on a tree section", () => {
      expect(applySectionOps(page(), [{ op: "update_code_section", sectionId: "s-hero", file: FAQ_FILE }], opts()).rejected[0]!.code).toBe("not_code_section");
    });

    it("converts a tree section in place", () => {
      const { content, applied } = applySectionOps(page(), [{ op: "convert_to_code_section", sectionId: "s-hero", file: FAQ_FILE }], opts());
      expect(content.sections.map((s) => s.id)).toEqual(["s-a", "s-hero", "s-b"]);
      expect(findCodeNode(content.sections[1]!.componentTree)!.id).toBe(applied[0]!.codeNodeId);
    });

    it("allowedOps refuses every other op with op_not_allowed and leaves the content as it was", () => {
      const before = page();
      const { content, applied, rejected } = applySectionOps(
        before,
        [
          { op: "remove_section", sectionId: "s-hero" },
          { op: "add_code_section", file: FAQ_FILE },
          { op: "set_text", sectionId: "s-hero", nodeId: "s-hero-title", prop: "text", ar: "x" },
        ],
        opts({ allowedOps: ["update_code_section"] }),
      );
      expect(applied).toEqual([]);
      expect(rejected.map((r) => r.code)).toEqual(["op_not_allowed", "op_not_allowed", "op_not_allowed"]);
      expect(content).toEqual(before);
    });

    it("allowedOps [] refuses every op, and no allowedOps keeps today's behaviour", () => {
      const ops = [{ op: "remove_section", sectionId: "s-hero" }];
      expect(applySectionOps(page(), ops, opts({ allowedOps: [] })).rejected.map((r) => r.code)).toEqual(["op_not_allowed"]);
      expect(applySectionOps(page(), ops, opts()).applied).toHaveLength(1);
    });

    it("allowedOps is checked before the code switch", () => {
      const { rejected } = applySectionOps(page(), [{ op: "add_code_section", file: FAQ_FILE }], opts({ allowCode: false, allowedOps: ["set_text"] }));
      expect(rejected[0]!.code).toBe("op_not_allowed");
    });

    it("refuses code ops when code sections are off", () => {
      const { rejected } = applySectionOps(page(), [{ op: "add_code_section", file: FAQ_FILE }, { op: "convert_to_code_section", sectionId: "s-hero", file: FAQ_FILE }], opts({ allowCode: false }));
      expect(rejected.map((r) => r.code)).toEqual(["code_disabled", "code_disabled"]);
    });

    it("refuses a file with schema problems, with the issues", () => {
      const bad = joinSectionFile({ source: "<p>x</p>", css: "", schema: { name: "X", settings: [{ type: "magic", id: "m", label: "M" }] } });
      const { rejected } = applySectionOps(page(), [{ op: "add_code_section", file: bad }], opts());
      expect(rejected[0]!.code).toBe("invalid_code");
      expect(rejected[0]!.issues?.length).toBeGreaterThan(0);
    });
  });

  describe("caps", () => {
    it(`refuses ops after the first ${MAX_OPS_PER_TURN}`, () => {
      const ops = Array.from({ length: MAX_OPS_PER_TURN + 2 }, () => ({ op: "set_style", sectionId: "s-hero", nodeId: "s-hero-title", style: { gap: 4 } }));
      const { applied, rejected } = applySectionOps(page(), ops, opts());
      expect(applied).toHaveLength(MAX_OPS_PER_TURN);
      expect(rejected.map((r) => r.code)).toEqual(["too_many_ops", "too_many_ops"]);
    });

    it(`refuses code ops after the first ${MAX_CODE_OPS_PER_TURN}`, () => {
      const ops = Array.from({ length: MAX_CODE_OPS_PER_TURN + 1 }, () => ({ op: "add_code_section", file: FAQ_FILE, after: "end" }));
      const { applied, rejected } = applySectionOps(page(), ops, opts());
      expect(applied).toHaveLength(MAX_CODE_OPS_PER_TURN);
      expect(rejected.map((r) => r.code)).toEqual(["too_many_code_ops"]);
    });

    it("refuses invalid ops and ids the model made up for new things are only used when free", () => {
      const { rejected } = applySectionOps(page(), [{ op: "nope" }, { op: "set_text", sectionId: "bad id!", nodeId: "x", prop: "text" }, null], opts());
      expect(rejected.map((r) => r.code)).toEqual(["invalid_op", "invalid_op", "invalid_op"]);
      const taken = applySectionOps(page(), [{ op: "add_code_section", file: FAQ_FILE, newSectionId: "s-a", newNodeId: "s-a-title" }], opts());
      expect(taken.applied[0]!.sectionId).not.toBe("s-a");
      expect(taken.applied[0]!.codeNodeId).not.toBe("s-a-title");
    });
  });

  it("a validator refuses the op and keeps the content before it", () => {
    const { content, rejected } = applySectionOps(page(), [{ op: "remove_section", sectionId: "s-hero" }], opts({ validate: () => [{ code: "invalid_schema", message: "no" }] }));
    expect(rejected[0]!.code).toBe("invalid_result");
    expect(content.sections).toHaveLength(3);
  });

  it("describes applied ops in both languages", () => {
    const { applied } = applySectionOps(page(), [{ op: "set_style", sectionId: "s-hero", nodeId: "s-hero-title", breakpoint: "mobile", style: { gap: 4 } }], opts());
    expect(describeAppliedOp(applied[0]!, "en")).toBe("Changed the style (mobile)");
    expect(describeAppliedOp(applied[0]!, "ar")).toContain("الموبايل");
  });
});

describe("codeSectionInstance", () => {
  it("builds section → code", () => {
    let n = 0;
    const made = codeSectionInstance({ source: "<p>x</p>" }, { sectionId: "s-1", codeNodeId: "n-code", makeNodeId: () => `n-${++n}` })!;
    expect(made.instance).toMatchObject({ id: "s-1", sectionId: "custom-section", version: 1, props: {} });
    expect(made.instance.componentTree![0]!.type).toBe("section");
    expect(made.instance.componentTree![0]!.children[0]).toMatchObject({ id: "n-code", type: "code" });
  });
});

describe("codeSectionNode", () => {
  const code = { id: "c1", type: "code", props: {}, children: [] } as unknown as ComponentNode;
  const text = { id: "t1", type: "text", props: {}, children: [] } as unknown as ComponentNode;
  it("finds the code element of a code section (root holding only code)", () => {
    expect(codeSectionNode([{ id: "r", type: "section", props: {}, children: [code] } as unknown as ComponentNode])?.id).toBe("c1");
    expect(codeSectionNode([code])?.id).toBe("c1");
  });
  it("treats a tree that merely contains code (a header with a code top bar) as a tree section", () => {
    const bar = { id: "bar", type: "div", props: {}, children: [code] } as unknown as ComponentNode;
    expect(codeSectionNode([{ id: "h", type: "section", props: {}, children: [bar, text] } as unknown as ComponentNode])).toBeNull();
    expect(codeSectionNode([{ id: "r", type: "section", props: {}, children: [code, text] } as unknown as ComponentNode])).toBeNull();
    expect(codeSectionNode(undefined)).toBeNull();
  });
});

describe("add_kit_section", () => {
  const kitFile = (kit: string) => (kit === "faq" ? FAQ_FILE : null);

  it("adds the offered kit file as a code section, normalised to add_code_section", () => {
    const { content, applied, rejected } = applySectionOps(page(), [{ op: "add_kit_section", kit: "faq", settings: { title: { ar: "أسئلتكم", en: "Your questions" } } }], opts({ kitFile }));
    expect(rejected).toEqual([]);
    expect(content.sections.map((s) => s.id)).toEqual(["s-a", "s-hero", applied[0]!.sectionId, "s-b"]);
    const op = applied[0]!.op as { op: string; file: string; kit?: unknown; settings: Record<string, unknown>; blocks: unknown[] };
    expect(op.op).toBe("add_code_section");
    expect(op.kit).toBeUndefined();
    expect(op.file).toContain('<div class="faq">');
    expect(op.settings.title).toEqual({ ar: "أسئلتكم", en: "Your questions" });
    // The schema's default blocks, as add_code_section does.
    expect(op.blocks).toHaveLength(1);
    // The editor re-applies it with no kit at all.
    const again = applySectionOps(page(), applied.map((a) => a.op), opts());
    expect(again.content).toEqual(content);
  });

  it("refuses an id that wasn't offered (kit_not_found), and every kit op without a host kitFile", () => {
    expect(applySectionOps(page(), [{ op: "add_kit_section", kit: "hero-split" }], opts({ kitFile })).rejected.map((r) => r.code)).toEqual(["kit_not_found"]);
    expect(applySectionOps(page(), [{ op: "add_kit_section", kit: "faq" }], opts()).rejected.map((r) => r.code)).toEqual(["kit_not_found"]);
    const throwing = applySectionOps(page(), [{ op: "add_kit_section", kit: "faq" }], opts({ kitFile: () => { throw new Error("boom"); } }));
    expect(throwing.rejected.map((r) => r.code)).toEqual(["kit_not_found"]);
  });

  it("is a code op: refused when code is off, counted in the cap, and locked on the header", () => {
    expect(applySectionOps(page(), [{ op: "add_kit_section", kit: "faq" }], opts({ kitFile, allowCode: false })).rejected.map((r) => r.code)).toEqual(["code_disabled"]);
    const many = Array.from({ length: MAX_CODE_OPS_PER_TURN + 1 }, () => ({ op: "add_kit_section", kit: "faq" }));
    expect(applySectionOps(page(), many, opts({ kitFile })).rejected.map((r) => r.code)).toEqual(["too_many_code_ops"]);
    const header = applySectionOps({ sections: [hero("s-h")] }, [{ op: "add_kit_section", kit: "faq" }], opts({ kitFile, target: { kind: "header" } }));
    expect(header.rejected.map((r) => r.code)).toEqual(["chrome_locked"]);
    expect(applySectionOps(page(), [{ op: "add_kit_section", kit: "faq" }], opts({ kitFile, allowedOps: ["add_code_section"] })).rejected.map((r) => r.code)).toEqual(["op_not_allowed"]);
  });
});

describe("Liquid sections: settings and blocks (F-146e)", () => {
  const L = { ar: "ت", en: "L" };
  const LIQUID_FILE = joinSectionFile({
    source: `<div class="lq"><h2>{{ section.settings.title }}</h2>{% for block in section.blocks %}<p {{ block.attributes }}>{{ block.settings.q }}</p>{% endfor %}</div>`,
    css: ".lq { padding-block: 24px; }",
    schema: {
      name: { ar: "قسم", en: "Section" },
      settings: [
        { type: "text", id: "title", label: L, default: { ar: "عنوان", en: "Title" } },
        { type: "select", id: "layout", label: L, options: [{ value: "grid", label: L }, { value: "rail", label: L }], default: "grid" },
        { type: "range", id: "gap", label: L, min: 0, max: 48, step: 4, default: 16 },
        { type: "color", id: "accent", label: L },
        { type: "image_picker", id: "photo", label: L },
        { type: "product", id: "featured", label: L },
      ],
      blocks: [{ type: "item", name: L, settings: [{ type: "text", id: "q", label: L, default: { ar: "س", en: "Q" } }] }],
      max_blocks: 3,
    },
  });

  function liquid(id = "s-l"): SectionInstance {
    const split = splitSectionFile(LIQUID_FILE);
    const props = normalizeCodeNodeProps({
      ...split,
      settings: { title: { ar: "قديم", en: "Old" }, featured: "prod-1" },
      blocks: [
        { id: "b1", type: "item", settings: { q: { ar: "١", en: "1" } } },
        { id: "b2", type: "item", settings: { q: { ar: "٢", en: "2" } } },
      ],
    }).props;
    let n = 0;
    return codeSectionInstance(props as unknown as Record<string, unknown>, { sectionId: id, codeNodeId: `${id}-code`, makeNodeId: () => `${id}-root${n++}` })!.instance;
  }
  const content = () => ({ sections: [hero("s-a"), liquid()] });
  const lopts = (extra: Partial<ApplySectionOpsOptions> = {}) => opts({ target: { kind: "page", sectionId: "s-l" }, ...extra });
  const props = (c: { sections: SectionInstance[] }) => codeSectionNode(c.sections.find((s) => s.id === "s-l")!.componentTree)!.props as { settings: Record<string, unknown>; blocks: { id: string; type: string; settings: Record<string, unknown> }[] };
  const codes = (r: { rejected: { code: string }[] }) => r.rejected.map((x) => x.code);

  it("set_section_settings applies values checked against the schema, and the editor re-applies the normalised op to the same result", () => {
    const result = applySectionOps(content(), [{ op: "set_section_settings", sectionId: "s-l", values: { layout: "rail", gap: 24, accent: "#d92d20" } }], lopts());
    expect(result.rejected).toEqual([]);
    expect(props(result.content).settings).toMatchObject({ layout: "rail", gap: 24, accent: "#d92d20", featured: "prod-1" });
    expect(result.applied[0]!.codeNodeId).toBe("s-l-code");
    const again = applySectionOps(content(), result.applied.map((a) => a.op), lopts());
    expect(again.content).toEqual(result.content);
  });

  it("a localized value keeps the language left out", () => {
    const en = applySectionOps(content(), [{ op: "set_section_settings", sectionId: "s-l", values: { title: { en: "New" } } }], lopts());
    expect(props(en.content).settings.title).toEqual({ ar: "قديم", en: "New" });
    // A bare string is the store's default language.
    const bare = applySectionOps(content(), [{ op: "set_section_settings", sectionId: "s-l", values: { title: "جديد" } }], lopts());
    expect(props(bare.content).settings.title).toEqual({ ar: "جديد", en: "Old" });
    const block = applySectionOps(content(), [{ op: "set_block_settings", sectionId: "s-l", blockId: "b2", values: { q: { ar: "ثاني" } } }], lopts());
    expect(props(block.content).blocks[1]!.settings.q).toEqual({ ar: "ثاني", en: "2" });
  });

  it("unknown setting id → unknown_setting, draft unchanged", () => {
    const before = content();
    const result = applySectionOps(before, [{ op: "set_section_settings", sectionId: "s-l", values: { title: { ar: "x" }, subtitle: "y" } }], lopts());
    expect(codes(result)).toEqual(["unknown_setting"]);
    expect(result.rejected[0]!.issues?.[0]?.message).toContain("title");
    expect(result.content).toEqual(before);
    expect(codes(applySectionOps(content(), [{ op: "set_block_settings", sectionId: "s-l", blockId: "b1", values: { title: "x" } }], lopts()))).toEqual(["unknown_setting"]);
  });

  it("select value not in options → bad_setting_value; so is a range outside its bounds, a bad colour or empty text", () => {
    for (const values of [{ layout: "masonry" }, { gap: 100 }, { gap: "big" }, { accent: "red; background: url(x)" }, { title: {} }, { title: 5 }]) {
      const before = content();
      const result = applySectionOps(before, [{ op: "set_section_settings", sectionId: "s-l", values }], lopts());
      expect(codes(result), JSON.stringify(values)).toEqual(["bad_setting_value"]);
      expect(result.content).toEqual(before);
    }
    expect(applySectionOps(content(), [{ op: "set_section_settings", sectionId: "s-l", values: { layout: "masonry" } }], lopts()).rejected[0]!.issues?.[0]?.message).toContain("grid, rail");
  });

  it("product and category picks stay the seller's; a new photo passes the host's check", () => {
    expect(codes(applySectionOps(content(), [{ op: "set_section_settings", sectionId: "s-l", values: { featured: "prod-2" } }], lopts()))).toEqual(["not_allowed"]);
    const refused = applySectionOps(content(), [{ op: "set_section_settings", sectionId: "s-l", values: { photo: "https://evil.example/x.jpg" } }], lopts({ allowImage: () => null }));
    expect(codes(refused)).toEqual(["image_not_allowed"]);
    const ok = applySectionOps(content(), [{ op: "set_section_settings", sectionId: "s-l", values: { photo: "seller/a.webp" } }], lopts({ allowImage: (src) => `https://cdn.example/${src}` }));
    expect(props(ok.content).settings.photo).toBe("https://cdn.example/seller/a.webp");
  });

  it("add_block adds a block of a listed type at a position, with server-made ids the editor reuses", () => {
    const result = applySectionOps(content(), [{ op: "add_block", sectionId: "s-l", type: "item", settings: { q: { ar: "جديد", en: "New" } }, at: 1 }], lopts());
    expect(result.rejected).toEqual([]);
    const blocks = props(result.content).blocks;
    expect(blocks.map((b) => b.id)).toEqual(["b1", (result.applied[0]!.op as { newBlockId: string }).newBlockId, "b2"]);
    expect(blocks[1]!.settings.q).toEqual({ ar: "جديد", en: "New" });
    expect(applySectionOps(content(), result.applied.map((a) => a.op), lopts()).content).toEqual(result.content);
    // Left out, a block's values are its defaults.
    const plain = applySectionOps(content(), [{ op: "add_block", sectionId: "s-l", type: "item" }], lopts());
    expect(props(plain.content).blocks.at(-1)!.settings.q).toEqual({ ar: "س", en: "Q" });
  });

  it("add_block: an unknown type → unknown_block_type; over max_blocks → too_many_blocks, draft unchanged", () => {
    expect(codes(applySectionOps(content(), [{ op: "add_block", sectionId: "s-l", type: "slide" }], lopts()))).toEqual(["unknown_block_type"]);
    const result = applySectionOps(content(), [{ op: "add_block", sectionId: "s-l", type: "item" }, { op: "add_block", sectionId: "s-l", type: "item" }], lopts());
    expect(codes(result)).toEqual(["too_many_blocks"]);
    expect(props(result.content).blocks).toHaveLength(3);
    expect(codes(applySectionOps(content(), [{ op: "add_block", sectionId: "s-l", type: "item", at: 3 }], lopts()))).toEqual(["invalid_op"]);
  });

  it("move_block and remove_block; an out-of-range index or an unknown block is refused", () => {
    const moved = applySectionOps(content(), [{ op: "move_block", sectionId: "s-l", blockId: "b2", to: 0 }], lopts());
    expect(props(moved.content).blocks.map((b) => b.id)).toEqual(["b2", "b1"]);
    const before = content();
    const out = applySectionOps(before, [{ op: "move_block", sectionId: "s-l", blockId: "b1", to: 2 }], lopts());
    expect(codes(out)).toEqual(["invalid_op"]);
    expect(out.content).toEqual(before);
    const removed = applySectionOps(content(), [{ op: "remove_block", sectionId: "s-l", blockId: "b1" }], lopts());
    expect(props(removed.content).blocks.map((b) => b.id)).toEqual(["b2"]);
    expect(codes(applySectionOps(content(), [{ op: "remove_block", sectionId: "s-l", blockId: "nope" }], lopts()))).toEqual(["node_not_found"]);
  });

  it("set_text and the other element ops on a Liquid section → liquid_use_settings", () => {
    const before = content();
    const ops = [
      { op: "set_text", sectionId: "s-l", nodeId: "s-l-code", prop: "text", ar: "x" },
      { op: "set_style", sectionId: "s-l", style: { color: "#000000" } },
      { op: "set_link", sectionId: "s-l", nodeId: "s-l-code", href: "/x" },
      { op: "set_image", sectionId: "s-l", nodeId: "s-l-code", src: "https://x/y.jpg" },
      { op: "remove_node", sectionId: "s-l", nodeId: "s-l-code" },
      { op: "duplicate_node", sectionId: "s-l", nodeId: "s-l-code" },
      { op: "hide_node", sectionId: "s-l", nodeId: "s-l-code" },
    ];
    const result = applySectionOps(before, ops, lopts());
    expect(codes(result)).toEqual(Array(7).fill("liquid_use_settings"));
    expect(result.content).toEqual(before);
  });

  it("settings ops are not code ops (they work with code sections off) and need a code section", () => {
    expect(applySectionOps(content(), [{ op: "set_section_settings", sectionId: "s-l", values: { layout: "rail" } }], lopts({ allowCode: false })).rejected).toEqual([]);
    expect(codes(applySectionOps(content(), [{ op: "set_section_settings", sectionId: "s-a", values: { layout: "rail" } }], opts({ target: { kind: "page" } })))).toEqual(["not_code_section"]);
    expect(codes(applySectionOps(content(), [{ op: "set_section_settings", sectionId: "s-l", values: {} }], lopts()))).toEqual(["invalid_op"]);
  });
});

describe("add_library_section (F-146e)", () => {
  // A stand-in for the server's library: the FAQ file as an entry "faq-test", its tag hashing the code as stored.
  const stored = normalizeCodeNodeProps(splitSectionFile(FAQ_FILE)).props;
  const SOURCE = `liquid:faq-test@${codeFileHash({ source: stored.source, css: stored.css ?? "", schema: stored.schema })}`;
  const libraryEntry = (id: string) => (id === "faq-test" ? { file: FAQ_FILE, settings: { title: { ar: "أسئلة المتجر", en: "Store FAQ" } }, blocks: [], source: SOURCE } : null);

  it("inserts the entry as add_code_section with its preset and source tag; the editor re-applies it with no library", () => {
    const { content, applied, rejected } = applySectionOps(page(), [{ op: "add_library_section", entryId: "faq-test", settings: { title: { en: "Questions" } } }], opts({ libraryEntry }));
    expect(rejected).toEqual([]);
    const op = applied[0]!.op as { op: string; source?: string; settings: Record<string, unknown>; blocks: unknown[] };
    expect(op.op).toBe("add_code_section");
    expect(op.source).toBe(SOURCE);
    // A language left out keeps the preset's text; the preset's empty block list stays empty.
    expect(op.settings.title).toEqual({ ar: "أسئلة المتجر", en: "Questions" });
    expect(op.blocks).toEqual([]);
    expect(content.sections.find((s) => s.id === applied[0]!.sectionId)!.source).toBe(SOURCE);
    expect(applySectionOps(page(), applied.map((a) => a.op), opts()).content).toEqual(content);
  });

  it("refuses an entry that wasn't offered, and keeps a forged source tag off the section", () => {
    expect(applySectionOps(page(), [{ op: "add_library_section", entryId: "promises" }], opts({ libraryEntry })).rejected.map((r) => r.code)).toEqual(["kit_not_found"]);
    expect(applySectionOps(page(), [{ op: "add_library_section", entryId: "faq-test" }], opts()).rejected.map((r) => r.code)).toEqual(["kit_not_found"]);
    const forged = applySectionOps(page(), [{ op: "add_code_section", file: FAQ_FILE, source: "liquid:hero-full@00000000" }], opts());
    expect(forged.rejected).toEqual([]);
    expect(forged.content.sections.find((s) => s.id === forged.applied[0]!.sectionId)!.source).toBeUndefined();
    expect((forged.applied[0]!.op as { source?: string }).source).toBeUndefined();
  });

  it("add_kit_section naming an offered library entry goes the library way (older chats)", () => {
    const { applied, rejected } = applySectionOps(page(), [{ op: "add_kit_section", kit: "faq-test" }], opts({ libraryEntry }));
    expect(rejected).toEqual([]);
    expect((applied[0]!.op as { source?: string }).source).toBe(SOURCE);
  });

  it("is a code op: refused when code is off, and locked on the header", () => {
    expect(applySectionOps(page(), [{ op: "add_library_section", entryId: "faq-test" }], opts({ libraryEntry, allowCode: false })).rejected.map((r) => r.code)).toEqual(["code_disabled"]);
    const header = applySectionOps({ sections: [hero("s-h")] }, [{ op: "add_library_section", entryId: "faq-test" }], opts({ libraryEntry, target: { kind: "header" } }));
    expect(header.rejected.map((r) => r.code)).toEqual(["chrome_locked"]);
  });
});

describe("liquidTextSettings", () => {
  const schema = {
    name: "T",
    settings: [
      { id: "heading", type: "text", label: "H", default: { ar: "أهلا", en: "Hi" } },
      { id: "size", type: "range", label: "S", min: 1, max: 9, step: 1, default: 3 },
      { id: "body", type: "richtext", label: "B" },
    ],
    blocks: [{ type: "item", name: "I", settings: [{ id: "line", type: "textarea", label: "L", default: { ar: "سطر", en: "Line" } }] }],
  };
  const props = normalizeCodeNodeProps({ source: "<p>{{ section.settings.heading }}</p>", schema, settings: {}, blocks: [{ id: "b1", type: "item", settings: {} }] }).props;
  const liquid = { id: "s1", sectionId: "custom-section", version: 1, props: {}, componentTree: [{ id: "r", type: "section", props: {}, children: [{ id: "c", type: "code", props: props as unknown as Record<string, unknown>, children: [] }] }] } as SectionInstance;

  it("lists the text settings that hold a value, the section's then its blocks', as the settings ops address them", () => {
    expect(liquidTextSettings(liquid)).toEqual([
      { key: "heading", type: "text", value: { ar: "أهلا", en: "Hi" } },
      { key: "line", type: "textarea", value: { ar: "سطر", en: "Line" }, blockId: "b1", blockType: "item" },
    ]);
  });

  it("is null for a tree section", () => {
    expect(liquidTextSettings({ id: "s2", sectionId: "custom-section", version: 1, props: {}, componentTree: [{ id: "r", type: "section", props: {}, children: [] }] } as SectionInstance)).toBeNull();
  });
});

describe("a section drawn from a theme's shared file (F-148)", () => {
  const split = splitSectionFile(FAQ_FILE);
  const { props } = normalizeCodeNodeProps({ source: split.source, css: split.css, schema: split.schema, settings: {}, blocks: [] });
  const made = codeSectionInstance({ ...props, file: "faq" } as never, { sectionId: "s-faq", codeNodeId: "n-code", makeNodeId: () => "n-root" })!.instance;
  const run = (op: Record<string, unknown>) => applySectionOps({ sections: [made] }, [{ sectionId: "s-faq", ...op }], { target: { kind: "page" }, defaultLocale: "ar", allowCode: true });

  it("keeps the link to the file when its values change", () => {
    for (const op of [
      { op: "set_section_settings", values: { title: { ar: "س", en: "Q" } } },
      { op: "update_code_section", settings: { title: { ar: "س", en: "Q" } } },
    ]) {
      const { applied, content } = run(op);
      expect(applied, op.op).toHaveLength(1);
      expect(applied[0]!.op).not.toHaveProperty("file");
      expect(codeSectionNode(content.sections[0]!.componentTree)!.props).toMatchObject({ file: "faq", settings: { title: { ar: "س", en: "Q" } } });
    }
  });

  it("never changes the code other pages draw", () => {
    for (const op of [
      { op: "update_code_section", file: FAQ_FILE.replace("<h2>", "<h3>").replace("</h2>", "</h3>") },
      { op: "patch_code_section", edits: [{ find: '<div class="faq">', replace: '<div class="faq new">' }] },
    ]) {
      const { applied, rejected, content } = run(op);
      expect([applied.length, rejected[0]?.code], op.op).toEqual([0, "not_allowed"]);
      expect(content.sections).toEqual([made]);
    }
  });
});
