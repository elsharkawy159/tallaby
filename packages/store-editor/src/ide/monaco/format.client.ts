/** Format document (ROADMAP F-119j): Prettier with its Liquid plugin, loaded on the first use. It keeps the spaces that show. */
import type { SiteFile } from "@workspace/lib/store-sites/site-files";

export async function formatCode(text: string, kind: SiteFile["kind"]): Promise<string> {
  const [prettier, babel, estree, postcss, liquid] = await Promise.all([
    import("prettier/standalone"),
    import("prettier/plugins/babel"),
    import("prettier/plugins/estree"),
    import("prettier/plugins/postcss"),
    kind === "liquid" ? import("@shopify/prettier-plugin-liquid/standalone") : null,
  ]);
  // The plugin is a CommonJS bundle: what bundlers hand over is under `default`, or not.
  const plugin = liquid && ((liquid as { default?: unknown }).default ?? liquid);
  const plugins = [babel, estree, postcss, ...(plugin ? [plugin] : [])] as NonNullable<Parameters<typeof prettier.format>[1]>["plugins"];
  return prettier.format(text, { parser: kind === "liquid" ? "liquid-html" : "json", plugins, printWidth: 110 });
}
