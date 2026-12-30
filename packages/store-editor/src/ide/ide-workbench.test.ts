import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { siteFiles } from "@workspace/lib/store-sites/site-files";
import { describe, expect, it } from "vitest";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { templateDraft } from "./fake-host.test-utils";
import { COMMANDS, COMMAND_IDS, CONTEXT_ITEMS, MENUS, OPTION_ITEMS, commandOf, keysOf, keysText, menuOf } from "./ide-commands.lib";
import { FONT_SIZE, readPrefs } from "./ide-prefs.lib";
import { formatCode } from "./monaco/format.client";
import { endTagFor } from "./monaco/liquid-language";
import { MONACO_WORDS } from "./monaco/monaco-words.lib";
import { fileSymbols, matchesWords, parseLine, parseQuick, pushRecent, readRecent } from "./quick-input.lib";

const press = (code: string, on: Partial<Record<"ctrlKey" | "metaKey" | "altKey" | "shiftKey", boolean>> = {}) => ({ code, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...on });

describe("the commands", () => {
  it("are all in a menu, with a name in both languages", () => {
    for (const id of COMMAND_IDS) {
      expect(menuOf(id), id).toBeTruthy();
      for (const messages of [ar, en]) expect(messages.storeEditor.ide.workbench.commands[id], id).toBeTruthy();
    }
    for (const id of [...MENUS.flatMap((menu) => [...menu.items]), ...CONTEXT_ITEMS, ...OPTION_ITEMS]) if (id !== "-") expect(COMMANDS[id], id).toBeDefined();
  });

  it.each([false, true])("never share a shortcut (Mac: %s)", (mac) => {
    const keys = COMMAND_IDS.flatMap((id) => [keysOf(id, mac), COMMANDS[id].also].filter(Boolean));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("are found by the key's place, with exactly their modifiers", () => {
    expect(commandOf(press("KeyP", { ctrlKey: true }), false)).toBe("goFile");
    expect(commandOf(press("KeyP", { ctrlKey: true, shiftKey: true }), false)).toBe("commands");
    expect(commandOf(press("F1"), false)).toBe("commands");
    expect(commandOf(press("KeyS", { metaKey: true }), true)).toBe("save");
    expect(commandOf(press("KeyS", { ctrlKey: true }), true)).toBeNull();
    expect(commandOf(press("KeyG", { ctrlKey: true }), true)).toBe("goLine");
    // AltGr is Ctrl and Alt together: it types a character.
    expect(commandOf(press("KeyS", { ctrlKey: true, altKey: true }), false)).toBeNull();
    expect(commandOf(press("KeyP"), false)).toBeNull();
  });

  it("are written as each system writes them", () => {
    expect(keysText("Mod+Shift+P", false)).toBe("Ctrl+Shift+P");
    expect(keysText("Mod+Shift+P", true)).toBe("⇧⌘P");
    expect(keysText("Alt+Up", false)).toBe("Alt+↑");
  });
});

describe("the options", () => {
  it("start from the dashboard's mode and keep only what is valid", () => {
    expect(readPrefs(null, true).theme).toBe("dark");
    expect(readPrefs("{broken", false).theme).toBe("light");
    expect(readPrefs("[]", false)).toEqual(readPrefs(null, false));
    const read = readPrefs(JSON.stringify({ theme: "grey", fontSize: 900, minimap: false, autoSave: "yes" }), false);
    expect(read).toMatchObject({ theme: "grey", fontSize: FONT_SIZE.max, minimap: false, autoSave: false });
    expect(readPrefs(JSON.stringify({ theme: "pink" }), false).theme).toBe("light");
  });
});

describe("the box behind Ctrl P", () => {
  it("reads what to look for from the first character", () => {
    expect(parseQuick(" home ")).toEqual({ mode: "files", query: "home" });
    expect(parseQuick("> save")).toEqual({ mode: "commands", query: "save" });
    expect(parseQuick("@")).toEqual({ mode: "symbols", query: "" });
    expect(parseLine("12:4")).toEqual({ line: 12, column: 4 });
    expect(parseLine("0")).toEqual({ line: 1, column: 1 });
    expect(parseLine("x")).toBeNull();
    expect(matchesWords("all save", ["File", "Save all"])).toBe(true);
    expect(matchesWords("", ["File"])).toBe(true);
  });

  it("keeps the files opened last, once each", () => {
    expect(pushRecent(["a", "b"], "b")).toEqual(["b", "a"]);
    expect(readRecent('["a",1]')).toEqual(["a"]);
    expect(readRecent("{")).toEqual([]);
  });

  it("lists the places of a file", () => {
    const text = '<div class="promo wide">\n  <h2 id="t">x</h2>\n</div>\n{% stylesheet %}\n.promo {\n  color: red;\n}\n@media (min-width: 1px) {\n{% endstylesheet %}\n{% schema %}\n{ "settings": [{ "type": "text", "id": "title" }] }\n{% endschema %}';
    expect(fileSymbols(text, "liquid").map(({ name, kind, line }) => [name, kind, line])).toEqual([
      ["div.promo", "element", 1],
      ["h2#t", "element", 2],
      ["stylesheet", "part", 4],
      [".promo", "style", 5],
      ["schema", "part", 10],
      ["title", "setting", 11],
    ]);
    expect(fileSymbols('{\n  "colors": {\n    "primary": 1\n  }\n}', "json").map((s) => s.name)).toEqual(["colors"]);
  });
});

describe("typing", () => {
  it("closes an element, and nothing else", () => {
    expect(endTagFor('<div class="a > b">')).toBe("</div>");
    for (const before of ["<br>", "<img src='x'>", "<div />", "</div>", "{% if a >", "a > b >"]) expect(endTagFor(before), before).toBeNull();
  });
});

describe("Format file", () => {
  it("tidies Liquid, its CSS and its settings, and changes nothing the second time", async () => {
    const once = await formatCode('<div class="a">{%if x%}<p>{{a|escape}}</p>{%endif%}</div>\n{% stylesheet %}\n.a{color:red}\n{% endstylesheet %}\n{% schema %}\n{"name":"عرض"}\n{% endschema %}', "liquid");
    expect(once).toContain("{{ a | escape }}");
    expect(once).toMatch(/\.a \{\n\s+color: red;/);
    expect(await formatCode(once, "liquid")).toBe(once);
  });

  it("works on every code file of a store", async () => {
    for (const file of siteFiles(templateDraft("tallaby-classic"))) {
      const once = await formatCode(file.text, file.kind);
      expect(await formatCode(once, file.kind), file.path).toBe(once);
      if (file.kind === "json") expect(JSON.parse(once)).toEqual(JSON.parse(file.text));
    }
  }, 30_000);

  it("says no to code that isn't closed", async () => {
    await expect(formatCode("{% if x %}<div>", "liquid")).rejects.toThrow();
  });
});

describe("Monaco's words", () => {
  it("still have the numbers they had: check each one after an upgrade", () => {
    const root = new URL("../../node_modules/monaco-editor/esm/vs/", import.meta.url);
    const read = (path: string) => readFileSync(fileURLToPath(new URL(path, root)), "utf8");
    const source = ["base/browser/ui/findinput/findInputToggles.js", "base/browser/ui/findinput/replaceInput.js", "editor/contrib/find/browser/findWidget.js", "editor/contrib/folding/browser/foldingDecorations.js", "editor/contrib/gotoError/browser/gotoErrorWidget.js", "editor/contrib/hover/browser/markerHoverParticipant.js", "editor/contrib/suggest/browser/suggestWidget.js"].map(read).join("\n");
    for (const [number, [english]] of Object.entries(MONACO_WORDS)) expect(source.includes(`localize(${number}, "${english}"`) || source.includes(`localize(${number}, '${english}'`), `${number}: ${english}`).toBe(true);
  });
});
