// Pictures of the flagship themes, made with Codex one at a time (references/flagship-themes.md, "Pictures").
//
//   SHARP_DIR=<folder of an installed sharp> node .claude/skills/store-templates/scripts/flagship-art.mjs <jobs.json> <work folder>
//
// jobs.json: [{ key, kind: "sheet", slugs: [4], items: [4 descriptions] },
//             { key, kind: "cut" | "scene", name, prompt, size? }]
// A raw picture that exists in the work folder is not made again, so a stopped queue goes on where it was.
// At the usage limit it waits 20 minutes and tries again. Results: .editions-inbox/18-flagship/<key>/.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const INBOX = path.join(ROOT, ".editions-inbox/18-flagship");
const [jobsFile, work] = process.argv.slice(2);
if (!jobsFile || !work) throw new Error("Usage: flagship-art.mjs <jobs.json> <work folder>");
// eslint-disable-next-line turbo/no-undeclared-env-vars -- local tool
const sharp = createRequire(import.meta.url)(process.env.SHARP_DIR || "sharp");

const NO = "No text, no letters, no numbers, no logos, no labels, no brand marks, no people, no hands, no human faces.";
const PROMPTS = {
  sheet: (j) => `$imagegen Generate exactly ONE image with the image generation tool, square, highest quality.
A product photo contact sheet: a precise 2x2 grid of four equal square cells, each cell a separate studio packshot, each product centred in its own cell with generous margin all round, nothing crossing or touching cell borders, no lines between cells, pure white seamless background (#ffffff) everywhere, soft even light from the top left, one soft contact shadow, same camera angle (three-quarter front, slightly above), same scale.
Top left: ${j.items[0]}. Top right: ${j.items[1]}. Bottom left: ${j.items[2]}. Bottom right: ${j.items[3]}.
Photorealistic premium e-commerce photography. Unbranded generic products with blank packaging. ${NO}
Save the result as raw.png in the current directory. Then reply with only the pixel size.`,
  cut: (j) => `$imagegen Generate exactly ONE image: a cut-out with a truly TRANSPARENT background (use the image skill's transparent-background workflow; the final file must be a PNG with a real alpha channel, clean edges, no halo, no leftover background colour).
Subject: ${j.prompt} The whole subject visible with a small margin, no floor, no cast shadow. ${NO}
Photorealistic premium advertising photography, high detail.
Save as raw.png in the current directory. Reply with only the pixel size and whether alpha exists.`,
  scene: (j) => `$imagegen Generate exactly ONE image, ${j.size ?? "landscape 16:9 (1664x936)"}. ${j.prompt} Photorealistic editorial advertising photography, natural believable detail. ${NO}
Save as raw.png in the current directory. Reply with only the pixel size.`,
};

/** A 2x2 sheet as four 900 px squares; the near-white paper becomes pure white. */
async function slice(raw, out, slugs) {
  const { width, height } = await sharp(raw).metadata();
  const w = Math.floor(width / 2);
  const h = Math.floor(height / 2);
  for (const [i, slug] of slugs.entries()) {
    await sharp(raw).extract({ left: (i % 2) * w, top: (i >> 1) * h, width: w, height: h }).flatten({ background: "#ffffff" }).linear(1.035, 0).resize(900, 900, { kernel: "lanczos3" }).png().toFile(path.join(out, `${slug}.png`));
  }
}

for (const job of JSON.parse(fs.readFileSync(jobsFile, "utf8"))) {
  const id = `${job.key}__${job.name ?? job.slugs[0]}`;
  const dir = path.resolve(work, id);
  const out = path.join(INBOX, job.key);
  const raw = path.join(dir, "raw.png");
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(out, { recursive: true });
  for (let tries = 0; tries < 3 && !fs.existsSync(raw); ) {
    const run = spawnSync("codex", ["exec", "--skip-git-repo-check", "-s", "workspace-write", "-C", dir, "-"], { input: PROMPTS[job.kind](job), encoding: "utf8", shell: true, timeout: 600_000 });
    if (fs.existsSync(raw)) break;
    const said = `${run.stdout ?? ""}${run.stderr ?? ""}`;
    const limit = /usage limit|rate limit|limit reached/i.test(said);
    console.log(new Date().toISOString(), limit ? "LIMIT, waiting" : "retry", id, said.slice(-200).replaceAll("\n", " "));
    if (limit) await new Promise((done) => setTimeout(done, 20 * 60_000));
    else tries++;
  }
  if (!fs.existsSync(raw)) {
    console.log("FAILED", id);
    continue;
  }
  if (job.kind === "sheet") await slice(raw, out, job.slugs);
  else fs.copyFileSync(raw, path.join(out, `${job.name}.png`));
  console.log(new Date().toISOString().slice(11, 19), "ok", id);
}
console.log("QUEUE DONE");
