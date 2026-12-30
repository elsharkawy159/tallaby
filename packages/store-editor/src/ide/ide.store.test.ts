import { describe, expect, it } from "vitest";
import { MAX_SITE_FILE_BYTES, codeNodeOfFile, pageFileId, siteFiles } from "@workspace/lib/store-sites/site-files";
import { chromeToCode } from "@workspace/store-sections/code-from-tree";
import { ABOUT, BLOCK, HOME, fakeHost } from "./fake-host.test-utils";
import { createIdeStore, type IdeStore } from "./ide.store";
import { canKeepMine } from "./ide-sync.lib";
import { templateFileId } from "./ide-paths.lib";
import { starterPart } from "./starters.lib";
import { findRow, siteTree } from "./site-tree.lib";

const PROMO = pageFileId(HOME, "s-promo");

function setup() {
  const { host, adapter } = fakeHost();
  return { host, adapter, ide: createIdeStore({ site: host.site(), adapter }) };
}
const textOf = (ide: IdeStore, id: string) => ide.getState().buffers[id]!.text;
const edit = (ide: IdeStore, id: string, from: string, to: string) => {
  ide.open(id);
  expect(textOf(ide, id)).toContain(from);
  ide.setText(id, textOf(ide, id).replace(from, to));
};
const rowOf = (ide: IdeStore, id: string) => findRow(siteTree(ide.getState().site.draft, ide.getState().files), id)!;
/** A Drag & Drop section of the home page. */
const firstSection = (ide: IdeStore) => ide.getState().site.draft.pages[0]!.content.sections[0]!.id;

describe("saving", () => {
  it("writes the file, keeps the seller's text and follows with the draft", async () => {
    const { host, ide } = setup();
    edit(ide, PROMO, "padding: 40px", "padding:   8px");
    expect(ide.hasUnsaved()).toBe(true);
    expect(await ide.save(PROMO)).toEqual({ ok: true });
    expect(ide.hasUnsaved()).toBe(false);
    expect(textOf(ide, PROMO)).toContain("padding:   8px");
    expect(host.fileText(PROMO)).toContain("padding:   8px");
    expect(ide.getState().hasChanges).toBe(true);
    // The whole editor is at the store's versions again, without another read.
    expect(ide.getState().site.versions).toEqual(host.site().versions);
    expect(siteFiles(ide.getState().site.draft)).toEqual(siteFiles(host.draft));
    expect(host.calls).toEqual([`save ${PROMO}`]);
  });

  it("saves two files of one page one after the other, each over the other's version", async () => {
    const { host, ide } = setup();
    const other = pageFileId(HOME, firstSection(ide));
    edit(ide, PROMO, "40px", "41px");
    ide.open(other);
    ide.setText(other, `${textOf(ide, other)}\n`);
    const outcomes = await Promise.all([ide.save(PROMO), ide.save(other)]);
    expect(outcomes).toEqual([{ ok: true }, { ok: true }]);
    expect(host.calls).toEqual([`save ${PROMO}`, `save ${other}`]);
  });

  it("shows the file's problems and writes nothing", async () => {
    const { host, ide } = setup();
    edit(ide, PROMO, "{{ section.settings.title }}", "{{ section.settings.title | nope }}");
    expect(await ide.save(PROMO)).toEqual({ ok: false, reason: "issues" });
    expect(ide.getState().buffers[PROMO]!.issues[0]).toMatchObject({ code: "unknown_filter", line: 1 });
    expect(host.fileText(PROMO)).not.toContain("nope");
    // saveAll stops there and goes to it.
    ide.open("theme");
    expect((await ide.saveAll()).ok).toBe(false);
    expect(ide.getState().tabs.active).toBe(PROMO);
  });

  it("saves a page's list as the page in its new order, and keeps every file's name and folder", async () => {
    const { host, ide } = setup();
    const LIST = templateFileId(HOME);
    const before = host.draft.pages[0]!.content.sections.map((s) => s.id);
    const paths = () => Object.fromEntries(ide.getState().files.map((f) => [f.id, f.path]));
    const named = paths();
    ide.open(LIST);
    const { sections } = JSON.parse(textOf(ide, LIST)) as { sections: unknown[] };
    ide.setText(LIST, JSON.stringify({ sections: sections.slice(1) }));
    expect(await ide.save(LIST)).toEqual({ ok: false, reason: "issues" });
    expect(host.calls).toEqual([]);
    ide.setText(LIST, JSON.stringify({ sections: [...sections].reverse() }));
    expect(await ide.save(LIST)).toEqual({ ok: true });
    expect(ide.hasUnsaved()).toBe(false);
    expect(host.draft.pages[0]!.content.sections.map((s) => s.id)).toEqual([...before].reverse());
    expect(ide.getState().site.versions).toEqual(host.site().versions);
    expect(paths()).toEqual(named);
    // The host names files its own way; the tab keeps this editor's folder.
    edit(ide, PROMO, "40px", "49px");
    expect(await ide.save(PROMO)).toEqual({ ok: true });
    expect(ide.getState().buffers[PROMO]!.path).toBe("sections/summer-offer.liquid");
  });

  it("saves a page's list over someone else's change to one of its sections", async () => {
    const { host, ide } = setup();
    const LIST = templateFileId(HOME);
    ide.open(LIST);
    const { sections } = JSON.parse(textOf(ide, LIST)) as { sections: unknown[] };
    ide.setText(LIST, JSON.stringify({ sections: [...sections].reverse() }));
    host.editPage(HOME, (c) => ({ ...c, sections: c.sections.map((s) => (s.id === "s-promo" ? { ...s, customCss: ".x { color: red; }" } : s)) }));
    expect(await ide.save(LIST)).toEqual({ ok: true });
    expect(host.draft.pages[0]!.content.sections[0]).toMatchObject({ id: "s-promo", customCss: ".x { color: red; }" });
  });

  it("merges every page's version after a card save, so the next save is no conflict", async () => {
    const { host, ide } = setup();
    expect(await ide.actions.replacePart("card", starterPart("card"))).toMatchObject({ ok: true });
    expect(ide.getState().tabs.active).toBe("card");
    edit(ide, "card", "card__title", "card__name");
    expect(await ide.save("card")).toEqual({ ok: true });
    expect(ide.getState().site.versions).toEqual(host.site().versions);
    edit(ide, PROMO, "40px", "42px");
    const loads = host.calls.filter((c) => c === "load").length;
    expect(await ide.save(PROMO)).toEqual({ ok: true });
    expect(host.calls.filter((c) => c === "load")).toHaveLength(loads);
  });

  it("never sends a text over the size limit, and says so in the file", async () => {
    const { host, ide } = setup();
    ide.open(PROMO);
    ide.setText(PROMO, "x".repeat(MAX_SITE_FILE_BYTES + 1));
    expect(await ide.save(PROMO)).toEqual({ ok: false, reason: "issues" });
    expect(ide.getState().buffers[PROMO]!.issues).toMatchObject([{ code: "too_large" }]);
    expect(host.calls).toEqual([]);
  });

  it("reports a failed call as an error and keeps the text", async () => {
    const { adapter, ide } = setup();
    adapter.saveFile = () => Promise.reject(new Error("offline"));
    edit(ide, PROMO, "40px", "43px");
    expect(await ide.save(PROMO)).toEqual({ ok: false, reason: "error", error: "generic" });
    expect(ide.hasUnsaved()).toBe(true);
    expect(ide.getState().saving).toEqual([]);
  });
});

describe("publishing", () => {
  it("leaves nothing to publish, unless a write finished meanwhile", async () => {
    const { ide } = setup();
    edit(ide, PROMO, "40px", "41px");
    await ide.save(PROMO);
    ide.publishStarted()();
    expect(ide.getState().hasChanges).toBe(false);

    // An autosave that finishes while it publishes: the published version may be without it.
    const published = ide.publishStarted();
    edit(ide, PROMO, "41px", "42px");
    await ide.save(PROMO);
    published();
    expect(ide.getState().hasChanges).toBe(true);
  });

  it("counts a write that was already running, and one that is still running after it", async () => {
    const { adapter, ide } = setup();
    const save = adapter.saveFile;
    let go = () => {};
    adapter.saveFile = async (input) => {
      await new Promise<void>((resolve) => (go = resolve));
      return save(input);
    };
    edit(ide, PROMO, "40px", "41px");
    const running = ide.save(PROMO);
    await Promise.resolve();
    const published = ide.publishStarted();
    go();
    await running;
    published();
    expect(ide.getState().hasChanges).toBe(true);

    edit(ide, PROMO, "41px", "42px");
    const later = ide.save(PROMO);
    await Promise.resolve();
    ide.publishStarted()();
    expect(ide.getState().hasChanges).toBe(false);
    go();
    await later;
    expect(ide.getState().hasChanges).toBe(true);
  });
});

describe("changes made elsewhere", () => {
  it("retries by itself when only another section of the page changed", async () => {
    const { host, ide } = setup();
    edit(ide, PROMO, "40px", "44px");
    host.editPage(HOME, (c) => ({ ...c, sections: c.sections.slice(1) }));
    expect(await ide.save(PROMO)).toEqual({ ok: true });
    expect(host.fileText(PROMO)).toContain("44px");
    expect(ide.getState().site.versions).toEqual(host.site().versions);
  });

  const elsewhere = (host: ReturnType<typeof fakeHost>["host"]) =>
    host.editPage(HOME, (c) => JSON.parse(JSON.stringify(c).replace(".promo { padding: 40px", ".promo { padding: 99px")));

  it("never overwrites the same file: it asks, and 'mine' goes over the newer version", async () => {
    const { host, ide } = setup();
    edit(ide, PROMO, "40px", "45px");
    elsewhere(host);
    expect(await ide.save(PROMO)).toEqual({ ok: false, reason: "conflict" });
    expect(host.fileText(PROMO)).toContain("99px");
    const buffer = ide.getState().buffers[PROMO]!;
    expect(canKeepMine(buffer)).toBe(true);
    expect(buffer.theirs).toMatchObject({ state: "changed" });
    // Saving again asks again.
    expect(await ide.save(PROMO)).toEqual({ ok: false, reason: "conflict" });
    expect(await ide.resolve(PROMO, "mine")).toEqual({ ok: true });
    expect(host.fileText(PROMO)).toContain("45px");
  });

  it("takes the newer version", async () => {
    const { host, ide } = setup();
    edit(ide, PROMO, "40px", "45px");
    elsewhere(host);
    await ide.save(PROMO);
    await ide.resolve(PROMO, "theirs");
    expect(textOf(ide, PROMO)).toContain("99px");
    expect(ide.hasUnsaved()).toBe(false);
  });

  it("reloads clean files silently on a check and only notices dirty ones", async () => {
    const { host, ide } = setup();
    ide.open(PROMO);
    expect(await ide.check()).toEqual({ changed: false, conflicts: [] });
    expect(host.calls).toEqual([]);
    elsewhere(host);
    expect(await ide.check()).toEqual({ changed: true, conflicts: [] });
    expect(textOf(ide, PROMO)).toContain("99px");

    edit(ide, PROMO, "99px", "12px");
    host.editPage(HOME, (c) => JSON.parse(JSON.stringify(c).replace("99px", "98px")));
    expect(await ide.check()).toEqual({ changed: true, conflicts: [PROMO] });
    expect(textOf(ide, PROMO)).toContain("12px");
    // Noticed once.
    host.editPage(HOME, (c) => ({ ...c }));
    expect((await ide.check()).conflicts).toEqual([]);
  });

  it("drops the tab of a clean file that is gone and keeps a dirty one's text", async () => {
    const { host, ide } = setup();
    const gone = firstSection(ide);
    ide.open(pageFileId(HOME, gone));
    edit(ide, PROMO, "40px", "46px");
    host.editPage(HOME, () => ({ sections: [] }));
    await ide.check();
    expect(ide.getState().tabs.open).toEqual([PROMO]);
    const buffer = ide.getState().buffers[PROMO]!;
    expect(buffer.theirs).toEqual({ state: "gone" });
    expect(canKeepMine(buffer)).toBe(false);
    expect(await ide.save(PROMO)).toEqual({ ok: false, reason: "conflict" });
    await ide.resolve(PROMO, "theirs");
    expect(ide.getState().tabs.open).toEqual([]);
  });

  it("can't keep JSON over a section that is code now", async () => {
    const { host, ide } = setup();
    const id = pageFileId(HOME, firstSection(ide));
    ide.open(id);
    ide.setText(id, textOf(ide, id).replace('"version": 1', '"version":  1'));
    const promo = host.draft.pages[0]!.content.sections.at(-1)!;
    host.editPage(HOME, (c) => ({ ...c, sections: c.sections.map((s, i) => (i === 0 ? { ...promo, id: s.id } : s)) }));
    expect(await ide.save(id)).toEqual({ ok: false, reason: "conflict" });
    expect(canKeepMine(ide.getState().buffers[id]!)).toBe(false);
  });

  it("ignores a check that a save overtook", async () => {
    const { host, adapter, ide } = setup();
    edit(ide, PROMO, "40px", "47px");
    const versions = adapter.versions;
    adapter.versions = async () => {
      const old = await versions();
      await ide.save(PROMO);
      return old;
    };
    expect(await ide.check()).toEqual({ changed: false, conflicts: [] });
    expect(host.calls).toEqual([`save ${PROMO}`]);
  });
});

describe("the file list", () => {
  it("adds a section to a page, also an empty one, and opens it", async () => {
    const { host, ide } = setup();
    expect(await ide.actions.addSection(ABOUT)).toMatchObject({ ok: true });
    const [section] = host.draft.pages[1]!.content.sections;
    expect(ide.getState().tabs.active).toBe(pageFileId(ABOUT, section!.id));
    expect(textOf(ide, pageFileId(ABOUT, section!.id))).toContain("{% schema %}");
    await ide.actions.addSection(HOME, host.draft.pages[0]!.content.sections[0]!.id);
    expect(ide.getState().tabs.active).toBe(pageFileId(HOME, host.draft.pages[0]!.content.sections[1]!.id));
  });

  it("deletes a section and brings it back to its place", async () => {
    const { host, ide } = setup();
    const id = pageFileId(HOME, firstSection(ide));
    const before = structuredClone(host.draft.pages[0]!.content);
    ide.open(id);
    const outcome = await ide.actions.remove(rowOf(ide, id));
    expect(host.draft.pages[0]!.content.sections).toHaveLength(before.sections.length - 1);
    expect(ide.getState().tabs.open).not.toContain(id);
    if (!outcome.ok || !outcome.undo) throw new Error("no undo");
    expect(await outcome.undo()).toMatchObject({ ok: true });
    expect(host.draft.pages[0]!.content).toEqual(before);
  });

  it("deletes a saved block and brings it back", async () => {
    const { host, ide } = setup();
    const outcome = await ide.actions.remove(rowOf(ide, `block:${BLOCK}`));
    expect(host.draft.blocks).toEqual([]);
    if (!outcome.ok || !outcome.undo) throw new Error("no undo");
    await outcome.undo();
    expect(host.draft.blocks[0]).toMatchObject({ name: "Size guide" });
  });

  it("moves, hides, renames and duplicates", async () => {
    const { host, ide } = setup();
    const sections = () => host.draft.pages[0]!.content.sections;
    const [a, b] = sections();
    await ide.actions.move(rowOf(ide, pageFileId(HOME, a!.id)).place!, 1);
    expect(sections().slice(0, 2).map((s) => s.id)).toEqual([b!.id, a!.id]);
    await ide.actions.move(rowOf(ide, pageFileId(HOME, a!.id)).place!, -1);
    expect(sections()[0]!.id).toBe(a!.id);

    await ide.actions.setHidden(rowOf(ide, PROMO).place!, true);
    expect(rowOf(ide, PROMO).hidden).toBe(true);
    await ide.actions.rename(rowOf(ide, PROMO), "Winter offer");
    expect(rowOf(ide, PROMO).name).toBe("winter-offer.liquid");
    await ide.actions.rename(rowOf(ide, pageFileId(HOME, a!.id)), "Big hero");
    expect(rowOf(ide, pageFileId(HOME, a!.id)).file!.title!.ar).toBe("Big hero");

    const count = sections().length;
    await ide.actions.duplicate(rowOf(ide, PROMO).place!);
    expect(sections()).toHaveLength(count + 1);
    expect(new Set(sections().map((s) => s.id)).size).toBe(count + 1);
    expect(ide.getState().tabs.active).toBe(pageFileId(HOME, sections().at(-1)!.id));
  });

  it("saves an open file before an action that writes into it, and stops when it can't", async () => {
    const { host, ide } = setup();
    edit(ide, PROMO, "40px", "48px");
    await ide.actions.setHidden(rowOf(ide, PROMO).place!, true);
    expect(host.fileText(PROMO)).toContain("48px");
    edit(ide, PROMO, "{{ section.settings.title }}", "{% if %}");
    expect(await ide.actions.setHidden(rowOf(ide, PROMO).place!, false)).toEqual({ ok: false, error: "saveFileFirst" });
    expect(textOf(ide, PROMO)).toContain("{% if %}");
  });

  it("replaces a Drag & Drop section with code in place, and undoes it", async () => {
    const { host, ide } = setup();
    const before = structuredClone(host.draft.pages[0]!.content);
    const id = pageFileId(HOME, before.sections[0]!.id);
    ide.open(id);
    const outcome = await ide.actions.replaceSection(rowOf(ide, id).place!);
    expect(ide.getState().buffers[id]!.kind).toBe("liquid");
    expect(host.draft.pages[0]!.content.sections.map((s) => s.id)).toEqual(before.sections.map((s) => s.id));
    if (!outcome.ok || !outcome.undo) throw new Error("no undo");
    await outcome.undo();
    expect(host.draft.pages[0]!.content).toEqual(before);
    expect(ide.getState().buffers[id]!.kind).toBe("json");
  });

  it("converts a section to its own code: same place and section settings, and undoes it (F-121)", async () => {
    const { host, ide } = setup();
    const before = structuredClone(host.draft.pages[0]!.content);
    const id = pageFileId(HOME, before.sections[0]!.id);
    const code = { apiVersion: 1 as const, source: "<p>Same</p>", schema: { name: "Same", settings: [], blocks: [] }, settings: {}, blocks: [] };
    const outcome = await ide.actions.replaceSection(rowOf(ide, id).place!, code, { converted: true });
    const after = host.draft.pages[0]!.content.sections[0]!;
    expect({ id: after.id, style: after.style, breakpointStyles: after.breakpointStyles }).toEqual({ id: before.sections[0]!.id, style: before.sections[0]!.style, breakpointStyles: before.sections[0]!.breakpointStyles });
    expect(after.source).toBeUndefined();
    expect(host.fileText(id)).toContain("<p>Same</p>");
    if (!outcome.ok || !outcome.undo) throw new Error("no undo");
    await outcome.undo();
    expect(host.draft.pages[0]!.content).toEqual(before);
  });

  it("replaces the header with code and goes back to the original", async () => {
    const { host, ide } = setup();
    const before = structuredClone(host.draft.header);
    ide.open("header");
    await ide.actions.replacePart("header", starterPart("header"));
    expect(rowOf(ide, "header")).toMatchObject({ name: "header.liquid", part: { state: "code" } });
    expect(ide.getState().buffers.header!.kind).toBe("liquid");
    await ide.actions.restorePart("header");
    expect(host.draft.header).toEqual(before);
    expect(rowOf(ide, "header").part!.state).toBe("original");
  });

  it("converts the header and the footer to code that looks the same, and goes back to the original", async () => {
    const { host, ide } = setup();
    for (const part of ["header", "footer"] as const) {
      const before = structuredClone(host.draft[part])!;
      const result = chromeToCode(part, before, { defaultLocale: "ar", translated: true, hasLogo: false, appInstall: true });
      if (!result.ok) throw new Error(`${part}: ${result.blockers.join()}`);
      expect(await ide.actions.replacePart(part, result.props, { converted: true })).toMatchObject({ ok: true });
      expect(rowOf(ide, part).part!.state).toBe("code");
      if (part === "header") expect(host.fileText(part)).toContain("store_element 'language_switch'");
      else expect(host.fileText(part)).not.toContain("tallaby.com");
      // Saving the file again finds nothing to correct: the code is valid as it is.
      expect(codeNodeOfFile(host.draft, part)?.props.settings).toEqual(result.props.settings);
      await ide.actions.restorePart(part);
      expect(host.draft[part]).toEqual(before);
    }
  });

  it("never replaces or restores a product card that another tab changed, then works on the newer one", async () => {
    const { host, adapter, ide } = setup();
    const conflict = { ok: false, error: "versionConflict" };
    const other = createIdeStore({ site: host.site(), adapter });
    const card = () => codeNodeOfFile(host.draft, "card")?.props.source;
    expect(await other.actions.replacePart("card", { source: "<b>1</b>" })).toMatchObject({ ok: true });
    // This tab still shows the original.
    expect(await ide.actions.replacePart("card", { source: "<b>mine</b>" })).toEqual(conflict);
    expect(card()).toBe("<b>1</b>");
    await other.actions.replacePart("card", { source: "<b>2</b>" });
    expect(await ide.actions.restorePart("card")).toEqual(conflict);
    expect(card()).toBe("<b>2</b>");
    // The refusal read the newer card.
    expect(await ide.actions.replacePart("card", { source: "<b>mine</b>" })).toMatchObject({ ok: true });
    expect(card()).toBe("<b>mine</b>");
  });

  it("knows the card's version after a save of the section that holds it", async () => {
    const { host, ide } = setup();
    await ide.actions.replacePart("card", { source: "<b>1</b>" });
    const section = host.draft.pages[0]!.content.sections.find((s) => JSON.stringify(s).includes("<b>1</b>"))!;
    edit(ide, pageFileId(HOME, section.id), "<b>1</b>", "<b>2</b>");
    expect(await ide.save(pageFileId(HOME, section.id))).toEqual({ ok: true });
    expect(ide.getState().site.versions).toEqual(host.site().versions);
    expect(await ide.actions.restorePart("card")).toMatchObject({ ok: true });
  });

  it("puts a theme ZIP into the draft, shows it, and undoes it", async () => {
    const { host, adapter } = setup();
    const before = structuredClone(host.draft);
    const summary = { pages: [], theme: false, header: false, footer: false, card: false, shared: 0, skipped: [], problems: [] };
    let applied = true;
    const ide = createIdeStore({
      site: host.site(),
      adapter: {
        ...adapter,
        theme: {
          export: async () => ({ success: true, data: new Uint8Array() }),
          import: async ({ apply }) => {
            if (apply && applied) host.editPage(HOME, (content) => ({ ...content, sections: [] }));
            return { success: true, data: { applied, summary } };
          },
          undo: async () => {
            host.editPage(HOME, () => before.pages[0]!.content);
            return { success: true, data: null };
          },
        },
      },
    });
    ide.open(PROMO);
    // Problems that weren't there at the check: nothing was written, and the store is read again.
    applied = false;
    expect(await ide.actions.importTheme(new Uint8Array([1]))).toEqual({ ok: false, error: "versionConflict" });
    expect(ide.getState().hasChanges).toBe(false);
    applied = true;
    const outcome = await ide.actions.importTheme(new Uint8Array([1]));
    expect(ide.getState()).toMatchObject({ hasChanges: true, tabs: { open: [] } });
    expect(ide.getState().site).toEqual(host.site());
    expect(outcome.ok && (await outcome.undo!())).toMatchObject({ ok: true });
    expect(ide.getState().site.draft).toEqual(before);
  });

  it("reads the store again after a refused change and keeps the tab", async () => {
    const { host, ide } = setup();
    ide.open(PROMO);
    host.editPage(HOME, (c) => ({ ...c, sections: c.sections.slice(1) }));
    expect(await ide.actions.remove(rowOf(ide, PROMO))).toEqual({ ok: false, error: "versionConflict" });
    expect(ide.getState().tabs.open).toEqual([PROMO]);
    expect(ide.getState().site.versions).toEqual(host.site().versions);
    expect(await ide.actions.remove(rowOf(ide, PROMO))).toMatchObject({ ok: true });
  });
});
