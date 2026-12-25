import { cp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as esbuild from 'esbuild'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const outDir = path.join(root, 'dist')

// Self-hosted Node build (apps/backend/Dockerfile): one file per process,
// dist/server.mjs from src/server.ts and dist/worker.mjs from src/worker.ts.
// Same esbuild options as the Vercel build (scripts/build.mjs), which stays the
// `build` script. No type check here either: run `pnpm --filter backend typecheck`.

await rm(outDir, { recursive: true, force: true })

// Bundle each app and every dependency, so the runtime images need no node_modules.
await esbuild.build({
  absWorkingDir: root,
  entryPoints: { server: path.join(root, 'src', 'server.ts'), worker: path.join(root, 'src', 'worker.ts') },
  outdir: outDir,
  outExtension: { '.js': '.mjs' },
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  jsx: 'automatic',
  logLevel: 'info',
  sourcemap: false,
  packages: 'bundle',
  // BullMQ's optional Postgres backend and msgpackr's native half: neither is used, both are only tried.
  external: ['pg', 'pg-native', 'msgpackr-extract'],
  banner: {
    // Some CJS-only deps still use require(); provide a shim in ESM.
    js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
  },
})

// The job screen's page and scripts, which the worker reads from disk.
const boardUi = path.dirname(createRequire(import.meta.url).resolve('@bull-board/ui/package.json'))
await cp(path.join(boardUi, 'dist'), path.join(outDir, 'bull-board', 'dist'), { recursive: true })

console.log('Backend Node build ready: dist/server.mjs, dist/worker.mjs')
