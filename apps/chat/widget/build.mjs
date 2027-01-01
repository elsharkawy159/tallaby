import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";

const here = path.dirname(fileURLToPath(import.meta.url));

/** The one script other websites load. Plain enough for the phones shoppers still use. */
export const buildWidget = (write) =>
  build({
    entryPoints: [path.join(here, "widget.ts")],
    outfile: path.join(here, "../public/widget.js"),
    bundle: true,
    minify: true,
    format: "iife",
    target: ["chrome90", "safari15", "firefox98"],
    legalComments: "none",
    write,
  });

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await buildWidget(true);
