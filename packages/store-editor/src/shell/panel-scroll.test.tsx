import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PanelScroll } from "./panel-scroll";

describe("PanelScroll", () => {
  // Not positioned, a hidden label inside made the whole editor scroll (Brand › Buttons & Layout).
  it("is the containing block of what it scrolls", () => {
    expect(renderToStaticMarkup(<PanelScroll className="p-3">x</PanelScroll>)).toMatch(/class="relative [^"]*overflow-y-auto[^"]*p-3"/);
  });
});
