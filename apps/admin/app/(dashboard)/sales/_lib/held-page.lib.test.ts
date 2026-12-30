import { expect, it } from "vitest";
import { showsNew } from "./held-page.lib";

const same = { shown: "1", sent: "1", dirty: true, accepted: false };
it.each([
  ["nobody saved: the new lists of templates show at once", same, true],
  ["another admin saved and nothing is typed", { ...same, sent: "2", dirty: false }, true],
  ["another admin saved while somebody types: their typing stays", { ...same, sent: "2" }, false],
  ["after their own save, or a click on Reload", { ...same, sent: "2", accepted: true }, true],
])("%s", (_, state, shows) => expect(showsNew(state)).toBe(shows));
