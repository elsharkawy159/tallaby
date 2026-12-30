import { describe, expect, it } from "vitest";
import { emailTemplate, parseEmailDesign, EMAIL_BLOCK_TYPES } from "@workspace/lib/email-campaigns";
import { addBlock, campaignDesign, mediaPathOf, newBlock, productsElsewhere, removeBlock, replaceBlock } from "./email-editor.lib";

const base = emailTemplate("sale", "en").design;
const types = (design: typeof base) => design.blocks.map((block) => block.type);

describe("email editor steps", () => {
  it("adds above the social links, or after the open block", () => {
    const divider = newBlock("divider", "x", "en");
    expect(types(addBlock(base, divider, null)).slice(-2)).toEqual(["divider", "social"]);
    expect(types(addBlock(base, divider, "header")).slice(0, 2)).toEqual(["header", "divider"]);
  });

  it("stops at the block limit", () => {
    let design = base;
    for (let i = 0; i < 40; i++) design = addBlock(design, newBlock("divider", `d${i}`, "en"), null);
    expect(design.blocks).toHaveLength(20);
  });

  it("every new block is one the server keeps as it is", () => {
    for (const type of EMAIL_BLOCK_TYPES) {
      const block = newBlock(type, "new", "ar");
      const parsed = parseEmailDesign({ ...base, blocks: [block] });
      expect(parsed.ok && parsed.value.blocks).toEqual([block]);
    }
  });

  it("changes and removes one block, leaving the first design alone", () => {
    const changed = replaceBlock(base, { id: "heading", type: "heading", text: "Hi", align: "start" });
    expect(changed.blocks.find((b) => b.id === "heading")).toMatchObject({ text: "Hi" });
    expect(base.blocks.find((b) => b.id === "heading")).toMatchObject({ text: "New offers" });
    expect(types(removeBlock(base, "products"))).not.toContain("products");
  });

  it("counts products over all blocks", () => {
    const two = addBlock(base, { ...newBlock("products", "p2", "en"), productIds: ["a", "b"] } as never, null);
    expect(productsElsewhere(two, "products")).toBe(2);
    expect(productsElsewhere(two, "p2")).toBe(0);
  });

  it("opens a draft from before the editor with its words", () => {
    const design = campaignDesign({ subject: "Sale", body: "Hello", ctaLabel: null, productIds: [], design: null, locale: "en" });
    expect(types(design)).toEqual(["header", "heading", "text", "button", "social"]);
    expect(design.blocks[3]).toMatchObject({ label: "Shop now" });
  });

  it("reads a picture's place only from the media library", () => {
    expect(mediaPathOf("https://abc.supabase.co/storage/v1/object/public/store-media/s/t/u.png?v=1")).toBe("s/t/u.png");
    expect(mediaPathOf("https://images.example/x.png")).toBeNull();
  });
});
