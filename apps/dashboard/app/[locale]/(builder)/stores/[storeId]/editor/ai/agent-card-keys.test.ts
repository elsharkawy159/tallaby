import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import editorAr from "@workspace/store-editor/messages/ar.json";
import editorEn from "@workspace/store-editor/messages/en.json";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

/**
 * Every `agent.card.*` key the agent skills can put on a confirm card
 * (`packages/agent/src/skills/*.ts`, their `preview` functions) has text in
 * both message files. Keys built from a template literal are expanded from
 * the values listed here; a new template literal fails until it is listed.
 */

const SKILLS_DIR = path.resolve(__dirname, "../../../../../../../../../packages/agent/src/skills");

/** `agent.card.<prefix>.${variable}` → the values the variable can take (read from the skills' code). */
const DYNAMIC: Record<string, string[]> = {
  // PaletteNote in @workspace/store-sections/palette.
  "design.colors.note": ["primary_darkened_for_text", "primary_lightened_for_text"],
  // updateCopy's fields.
  "products.field": ["title", "description", "bulletPoints", "seo"],
  // updateContact's fields.
  "settings.contact": ["phone", "whatsapp", "email"],
};

function collectKeys(): string[] {
  const keys = new Set<string>();
  const files = readdirSync(SKILLS_DIR).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
  expect(files.length).toBeGreaterThan(0);
  for (const file of files) {
    const source = readFileSync(path.join(SKILLS_DIR, file), "utf8");
    for (const match of source.matchAll(/"agent\.card\.([\w.]+)"/g)) keys.add(match[1]!);
    for (const match of source.matchAll(/`agent\.card\.([\w.]+)\.\$\{[^}]+\}`/g)) {
      const values = DYNAMIC[match[1]!];
      if (!values) throw new Error(`List the values of agent.card.${match[1]}.\${…} (${file}) in DYNAMIC`);
      for (const value of values) keys.add(`${match[1]}.${value}`);
    }
  }
  return [...keys].sort();
}

const lookup = (messages: unknown, key: string): unknown =>
  key.split(".").reduce<unknown>((node, part) => (node && typeof node === "object" ? (node as Record<string, unknown>)[part] : undefined), messages);

describe("agent.card.* messages", () => {
  const keys = collectKeys();

  it("finds the skills' keys", () => {
    expect(keys).toContain("products.create.title");
    expect(keys).toContain("shipping.zoneLine");
    expect(keys).toContain("settings.contact.whatsapp");
    expect(keys).toEqual(expect.arrayContaining(["brand.logo.title", "brand.favicon.title", "brand.banner.add", "brand.banner.remove", "brand.liveNow", "brand.none"]));
    expect(keys).toEqual(expect.arrayContaining(["pages.add.title", "pages.rename.slug", "pages.seo.title", "pages.menu.title", "pages.menu.kept", "pages.draftOnly"]));
  });

  it.each([
    ["ar", ar],
    ["en", en],
  ] as const)("every key has text in %s", (_locale, messages) => {
    const missing = keys.filter((key) => typeof lookup((messages as Record<string, unknown>).agent, `card.${key}`) !== "string");
    expect(missing).toEqual([]);
  });
});

describe("design change lines", () => {
  // design.ts builds agent.card.design.change.${group}.${field}; list every pair it can make.
  const CHANGE_KEYS = [
    ...["primary", "secondary", "background", "foreground", "muted", "border", "accent"].map((k) => `colors.${k}`),
    ...["baseFontSize", "scaleRatio", "headingFontEn", "bodyFontEn"].map((k) => `typography.${k}`),
    ...["borderRadius", "containerMaxWidth", "sectionPaddingY"].map((k) => `layout.${k}`),
    ...["ratio", "fit", "background", "padding"].map((k) => `productStage.${k}`),
    ...["reveal", "hoverZoom", "speed", "intensity"].map((k) => `motion.${k}`),
  ];
  it.each([
    ["ar", ar],
    ["en", en],
  ] as const)("every key has text in %s", (_locale, messages) => {
    const agent = (messages as Record<string, unknown>).agent;
    expect(CHANGE_KEYS.filter((key) => typeof lookup(agent, `card.design.change.${key}`) !== "string")).toEqual([]);
  });
});

describe("editWithAi messages", () => {
  it("has the same keys in both languages", () => {
    const flat = (node: unknown, prefix = ""): string[] =>
      node && typeof node === "object"
        ? Object.entries(node as Record<string, unknown>).flatMap(([k, v]) => flat(v, prefix ? `${prefix}.${k}` : k))
        : [prefix];
    expect(flat((ar as Record<string, unknown>).editWithAi).sort()).toEqual(flat((en as Record<string, unknown>).editWithAi).sort());
    expect(flat((ar as Record<string, unknown>).agent).sort()).toEqual(flat((en as Record<string, unknown>).agent).sort());
  });

  it("publishes through the editor's own top bar: the editor has the publish errors' texts, and the chat has none", () => {
    for (const error of ["noActiveProduct", "topUpRequired", "templateNotChosen", "nothingToPublish", "rateLimited", "readOnly", "saveFirst", "versionConflict", "generic"]) {
      expect(typeof lookup(editorEn, `storeEditor.errors.${error}`)).toBe("string");
      expect(typeof lookup(editorAr, `storeEditor.errors.${error}`)).toBe("string");
    }
    expect(lookup(en, "editWithAi.publish")).toBeUndefined();
    expect(lookup(en, "editWithAi.topBar")).toBeUndefined();
  });

  it("no longer has the placeholder copy", () => {
    expect(lookup(en, "editorEntry.aiSoon")).toBeUndefined();
    expect(lookup(ar, "editorEntry.aiSoon")).toBeUndefined();
  });
});
