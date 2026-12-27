import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { monitorEventLoopDelay } from "node:perf_hooks";
import { build } from "esbuild";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { convertHtmlPage } from "./convert.server";
import { convertHtmlInWorker } from "./worker-client.server";

/** What the thread runs: code of the test's own, or a file. Everything else is as the client starts it. */
const thread = vi.hoisted(() => ({ file: "", code: null as string | null }));
vi.mock("node:worker_threads", async (original) => {
  const real = await original<typeof import("node:worker_threads")>();
  return {
    ...real,
    Worker: class extends real.Worker {
      constructor(url: URL, options: import("node:worker_threads").WorkerOptions) {
        if (!url.pathname.endsWith("/code/import/worker.ts")) throw new Error("another file");
        if (thread.code === null) super(thread.file, options);
        else super(`const { parentPort, workerData } = require("node:worker_threads"); ${thread.code}`, { ...options, eval: true });
      }
    },
  };
});

/** The thread as an app's bundler makes it: one JavaScript file. */
const dir = mkdtempSync(join(tmpdir(), "tl-import-"));
const file = join(dir, "worker.cjs");

beforeAll(async () => {
  await build({ entryPoints: [join(__dirname, "worker.ts")], outfile: file, bundle: true, platform: "node", format: "cjs", logLevel: "error" });
}, 60_000);
beforeEach(() => void Object.assign(thread, { file, code: null }));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const fixture = (name: string) => readFileSync(join(__dirname, "__fixtures__", name), "utf8");
const TOO_COMPLEX = { ok: false, code: "too_complex" };

describe("a conversion in its own thread", () => {
  it("gives what the converter gives", async () => {
    const options = { productIds: ["p1", "p2"], buyProductId: "p1" };
    // What it gives, not how fast: starting a thread can pass the 4 s limit on a busy computer.
    for (const name of ["tailwind-landing.html", "shop-grid.html"]) {
      expect(await convertHtmlInWorker(fixture(name), options, 20_000)).toEqual(await convertHtmlPage(fixture(name), options));
    }
    expect(await convertHtmlInWorker("", {}, 20_000)).toEqual({ ok: false, code: "empty" });
  }, 60_000);

  it("ends a thread that never answers, while this one goes on", async () => {
    const delay = monitorEventLoopDelay({ resolution: 5 });
    delay.enable();
    const start = performance.now();
    thread.code = "for (;;) {}";
    const result = await convertHtmlInWorker("<p>x</p>", {}, 600);
    delay.disable();
    expect(result).toEqual(TOO_COMPLEX);
    expect(performance.now() - start).toBeLessThan(3000);
    expect(delay.max / 1e6).toBeLessThan(400);
  }, 10_000);

  it("refuses a page that fills the thread's memory, and lives on", async () => {
    thread.code = "const all = []; for (;;) all.push(new Array(10000).fill(0).map(Math.random));";
    expect(await convertHtmlInWorker("<p>x</p>", {}, 20_000)).toEqual(TOO_COMPLEX);
  }, 30_000);

  it("fails when the thread is missing, breaks or ends early; it never converts here", async () => {
    thread.file = join(dir, "gone.cjs");
    await expect(convertHtmlInWorker("<p>x</p>")).rejects.toThrow();
    thread.code = "throw new Error('broken')";
    await expect(convertHtmlInWorker("<p>x</p>")).rejects.toThrow("broken");
    thread.code = "process.exit(0)";
    await expect(convertHtmlInWorker("<p>x</p>")).rejects.toThrow("without an answer");
  }, 10_000);

  it("gives the thread the page and nothing of the server's environment", async () => {
    process.env.IMPORT_TEST_SECRET = "s3cret";
    thread.code = "parentPort.postMessage({ env: process.env.IMPORT_TEST_SECRET ?? null, data: workerData })";
    const result = await convertHtmlInWorker("<p>x</p>", { buyProductId: "p1" });
    delete process.env.IMPORT_TEST_SECRET;
    expect(result).toEqual({ env: null, data: { html: "<p>x</p>", options: { buyProductId: "p1" } } });
  }, 10_000);
});
