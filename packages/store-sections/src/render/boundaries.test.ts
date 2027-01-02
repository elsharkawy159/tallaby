import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

/** P4-02 acceptance: the storefront can render sections without pulling in app or editor code. */
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("package boundaries", () => {
  const sources = files(join(__dirname, "..")).map((path) => ({ path, code: readFileSync(path, "utf8") }));

  it("imports nothing from the apps, Next.js or the editor", () => {
    const offenders = sources.filter(({ code }) =>
      /from\s+["'](?:@\/|next\/|next["']|@workspace\/(?:db|lib|cache)|.*website-builder|.*apps\/)/.test(code),
    );
    expect(offenders.map((o) => o.path)).toEqual([]);
  });

  it("has client hooks only in *.client files: sections and the renderer draw on the server", () => {
    const offenders = sources.filter(({ path, code }) => /[\\/](sections|render|elements)[\\/]/.test(path) && !/\.client\.tsx?$/.test(path) && /\buse(State|Effect|Ref|Context|Reducer)\(|"use client"/.test(code));
    expect(offenders.map((o) => o.path)).toEqual([]);
  });

  it("never uses dangerouslySetInnerHTML except for the theme <style> and host-sanitised product content", () => {
    // The product content and details elements print `ProductDetail.contentHtml` and
    // `descriptionHtml`, which the host sanitises on the server when it builds the product
    // (core/types.ts); exactly one use of each field, and nothing else.
    const sanitisedProductContent = (path: string, code: string) =>
      /elements[\\/]product-elements\.tsx$/.test(path) &&
      code.split("dangerouslySetInnerHTML").length === 3 &&
      code.includes('const html = product.contentHtml?.trim() ?? "";') &&
      code.includes("dangerouslySetInnerHTML={{ __html: html }}") &&
      code.includes('const descriptionHtml = description ? (product.descriptionHtml?.trim() ?? "") : "";') &&
      code.includes("dangerouslySetInnerHTML={{ __html: descriptionHtml }}");
    // A code section (F-101) prints its Liquid output once, right after `cleanCodeOutput` cleaned it.
    const cleanedCodeOutput = (path: string, code: string) =>
      /code[\\/]render-code\.server\.tsx$/.test(path) &&
      code.split("dangerouslySetInnerHTML").length === 2 &&
      code.includes("const cleaned = cleanCodeOutput(result, node.id, ctx.optimizeImage, code, priority);") &&
      code.includes('<div data-node-id={node.id} className="code-node" dangerouslySetInnerHTML={{ __html: html }} />');
    // With store elements (F-121) it is a tree: each piece without one keeps its HTML, cut whole from the cleaned output.
    const cleanedCodePieces = (path: string, code: string) =>
      /code[\\/]draw-store-elements\.tsx$/.test(path) &&
      code.split("dangerouslySetInnerHTML").length === 2 &&
      code.includes("dangerouslySetInnerHTML: { __html: piece.html }") &&
      sources.some((s) => /code[\\/]code-output\.ts$/.test(s.path) && s.code.includes("const safe = sanitizeCodeHtml(input, { nodeId, resizePhoto: resize });") && s.code.includes("return photoPriority(videos ? bannerMedia(safe, videos) : safe, priority);") && s.code.includes("const html = clean(rendered.html);") && s.code.includes("html: html.slice(kid.from, kid.to)"));
    const offenders = sources.filter(
      ({ path, code }) =>
        code.includes("dangerouslySetInnerHTML") &&
        !/render[\\/]render\.tsx$/.test(path) &&
        !sanitisedProductContent(path, code) &&
        !cleanedCodeOutput(path, code) &&
        !cleanedCodePieces(path, code),
    );
    expect(offenders.map((o) => o.path)).toEqual([]);
  });

  it("keeps the html sanitizer out of the render entry (the editor's client bundle)", () => {
    const seen = new Set<string>();
    const visit = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      const code = readFileSync(file, "utf8");
      for (const [, spec] of code.matchAll(/(?:from|import)\s+["'](\.{1,2}\/[^"']+)["']/g)) {
        const base = join(dirname(file), spec!);
        const target = [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")].find((p) => existsSync(p) && statSync(p).isFile());
        if (target) visit(target);
      }
    };
    visit(join(__dirname, "index.ts"));
    expect(seen.size).toBeGreaterThan(20);
    expect([...seen].filter((path) => /config[\\/]sanitize\.ts$/.test(path))).toEqual([]);
    // Nor the Liquid engine (`node:crypto`), the CSS scoper (postcss) or the code renderer (F-101):
    // the storefront's server render injects `renderCodeNode` instead.
    expect([...seen].filter((path) => /code[\\/](liquid\.server|liquid-filters|render-code\.server|scope-css|sanitize-code|code-output)\.tsx?$/.test(path))).toEqual([]);
  });
});
