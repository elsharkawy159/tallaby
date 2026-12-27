// Setup file for packages whose test files share what they load (`isolate: false` in their
// vitest.config.ts). Loading the theme catalogue again for each file took several times as long as
// the tests themselves.
import { readFileSync } from "node:fs";
import { afterEach, expect, vi } from "vitest";

// Runs at the start of every test file. Cleaning up at the end isn't enough: hooks don't run in a
// file whose tests are all skipped.
const worker = globalThis as { __env?: NodeJS.ProcessEnv; __swapped?: boolean };

// A file that swaps a module for a fake one starts with fresh modules, and so does the file after it.
const swaps = /\bvi\.(mock|doMock)\(/.test(readFileSync(expect.getState().testPath!, "utf8"));
if (swaps || worker.__swapped) vi.resetModules();
worker.__swapped = swaps;

// The environment as it was before the first file.
worker.__env ??= { ...process.env };
for (const name of Object.keys(process.env)) if (!(name in worker.__env)) delete process.env[name];
Object.assign(process.env, worker.__env);

// Hundreds of long checks in a row leave a worker no moment to answer vitest, which then reports a
// time-out although every test passed.
const nextTurn = setImmediate;
afterEach(() => new Promise<void>((resolve) => void nextTurn(resolve)));
