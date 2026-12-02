import { afterEach, describe, expect, it, vi } from "vitest";
import { metaPixelSnippet, snapPixelSnippet, tiktokPixelSnippet } from "./store-pixel-snippets.lib";

const META = ["123456789012345", "1234567890123456"];
const TIKTOK = ["C4A1B2C3D4E5F6G7H8I9", "D4A1B2C3D4E5F6G7H8I9"];
const SNAP = ["0f6c4c5a-1b2c-4d3e-8f90-123456789abc", "1f6c4c5a-1b2c-4d3e-8f90-123456789abc"];

/** Runs a snippet with just enough DOM, and returns its window and the scripts it added. */
function run(code: string) {
  const scripts: Array<{ src?: string }> = [];
  const anchor = { parentNode: { insertBefore: (el: { src?: string }) => scripts.push(el) } };
  const win: Record<string, any> = {};
  const doc = { createElement: () => ({}), getElementsByTagName: () => [anchor] };
  new Function("window", "document", `with (window) { ${code} }`)(new Proxy(win, { has: (_t, key) => typeof key === "string" && ["fbq", "snaptr", "ttq"].includes(key) }), doc);
  return { win, scripts };
}

describe("store pixel snippets (F-120)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("loads each library and starts every pixel before the page view", () => {
    const meta = run(metaPixelSnippet(META)!);
    expect(meta.scripts.map((s) => s.src)).toEqual(["https://connect.facebook.net/en_US/fbevents.js"]);
    expect(meta.win.fbq.queue.map((args: unknown[]) => [...args])).toEqual([["init", META[0]], ["init", META[1]], ["track", "PageView"]]);

    const snap = run(snapPixelSnippet(SNAP)!);
    expect(snap.scripts.map((s) => s.src)).toEqual(["https://sc-static.net/scevent.min.js"]);
    expect(snap.win.snaptr.queue.map((args: unknown[]) => [...args])).toEqual([["init", SNAP[0], {}], ["init", SNAP[1], {}], ["track", "PAGE_VIEW"]]);

    const tiktok = run(tiktokPixelSnippet(TIKTOK)!);
    expect(tiktok.scripts.map((s) => new URL(s.src!).searchParams.get("sdkid"))).toEqual(TIKTOK);
    expect([...tiktok.win.ttq]).toEqual([["page"]]);
  });

  it("never writes an invalid id into a script", () => {
    const bad = "1');alert(1);//";
    expect(metaPixelSnippet([bad])).toBeNull();
    expect(tiktokPixelSnippet([])).toBeNull();
    expect(snapPixelSnippet([bad])).toBeNull();
    expect(metaPixelSnippet([bad, META[0]!])).not.toContain("alert");
  });
});
