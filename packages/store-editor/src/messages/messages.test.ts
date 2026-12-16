import { describe, expect, it } from "vitest";
import { CODE_ACTIONS, CODE_FILTER_NAMES, CODE_MOTION_ATTR, CODE_TL_ATTRS, STORE_ELEMENT_TYPES } from "@workspace/store-sections/code-vocabulary";
import { ROOT_OBJECTS } from "../ide/completion.lib";
import ar from "./ar.json";
import en from "./en.json";

const keys = (obj: object, prefix = ""): string[] =>
  Object.entries(obj).flatMap(([key, value]) => (value && typeof value === "object" ? keys(value, `${prefix}${key}.`) : [`${prefix}${key}`]));

describe("editor messages", () => {
  it("ar.json and en.json have identical keys", () => {
    expect(keys(ar).sort()).toEqual(keys(en).sort());
  });

  it("explain every store object, filter, element, attribute and click action in the Code Editor's help", () => {
    for (const { storeEditor } of [ar, en]) {
      const help = storeEditor.ide.helpPanel;
      expect(Object.keys(help.object).sort()).toEqual([...ROOT_OBJECTS].sort());
      expect(Object.keys(help.filter).sort()).toEqual([...CODE_FILTER_NAMES].sort());
      expect(Object.keys(help.element).sort()).toEqual([...STORE_ELEMENT_TYPES].sort());
      expect(Object.keys(help.attribute).sort()).toEqual([...CODE_TL_ATTRS, CODE_MOTION_ATTR].sort());
      for (const action of CODE_ACTIONS) expect(help.attribute["data-tl-action"]).toContain(action);
    }
  });

  it("hold the namespaces the editor UI uses", () => {
    expect(Object.keys(en).sort()).toEqual(["mediaLibrary", "storeEditor", "storeForms", "websiteDesign", "websiteTemplates"]);
    expect(Object.keys(en.storeForms)).toEqual(["templates"]);
  });
});
