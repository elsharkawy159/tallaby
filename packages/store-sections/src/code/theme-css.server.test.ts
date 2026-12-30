import { beforeEach, expect, it, vi } from "vitest";
import { renderLiquid } from "./liquid.server";
import { checkThemeCss, renderThemeCss } from "./theme-css.server";

vi.mock("./liquid.server", async (original) => {
  const actual = await original<typeof import("./liquid.server")>();
  return { ...actual, renderLiquid: vi.fn(actual.renderLiquid) };
});

const theme = { css: ".a { gap: {{ settings.gap | default: 4 }}px; }", settings: { schema: [], values: {} } };
const late = { html: "", error: { kind: "limit" as const, message: "too slow", code: "time_limit" as const } };
const draw = vi.mocked(renderLiquid);

beforeEach(() => void draw.mockClear());

it("draws the stylesheet again when a busy server passed the time limit once", () => {
  draw.mockReturnValueOnce(late);
  expect(renderThemeCss(theme)).toBe(".a { gap: 4px; }");
  draw.mockReturnValueOnce(late);
  expect(checkThemeCss(theme)).toEqual([]);
});

it("gives up on one that is slow twice, and tries any other error once", () => {
  draw.mockReturnValueOnce(late).mockReturnValueOnce(late);
  expect(renderThemeCss(theme)).toBe("");
  expect(draw).toHaveBeenCalledTimes(2);
  draw.mockClear().mockReturnValueOnce({ html: "", error: { kind: "render", message: "no", code: "render_failed" as never } });
  expect(renderThemeCss(theme)).toBe("");
  expect(draw).toHaveBeenCalledTimes(1);
});
