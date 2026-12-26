// Run: node --test .claude/hooks/guard.test.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { check, isReadOnlySql } from "./guard.mjs";

const bash = (command) => check("Bash", { command });
const ps = (command) => check("PowerShell", { command });

const STOP_BASH = [
  "git push", "git push --dry-run", "git -C /c/dev/tallaby push origin main", "cd x && git push", "FOO=1 git push",
  "true; git push --force", "bash -c 'git push'", 'echo "$(git push)"', "echo `git push`", "/usr/bin/git push", "git.exe push",
  "bash <<'EOF'\ngit push\nEOF", "timeout 5 git push", "if true; then git push; fi", "(git push)", "eval 'git push'",
  "git -c alias.p=push p", "git \\\n push",
  "git reset --hard", "git reset --hard HEAD~1", "git reset -q --hard",
  "git stash", "git stash push -m x", "git stash pop", "git stash drop",
  "git add -A", "git add --all", "git add .", "git add -Av", "git add -u", "git add -- .", "git commit -am 'x'", "git commit -a -m x", "git commit --all -m x",
  "cat .env", "cat apps/dashboard/.env", "head -3 packages/db/src/.env.staging", "source .env", ". ./.env", "cat apps/*/.env", "cat .en*",
  "grep DATABASE apps/admin/.env", "node --env-file=.env x.mjs", "node -e \"require('fs').readFileSync('packages/db/.env')\"",
  "node <<'EOF'\nfs.readFileSync('.env')\nEOF", "cp .env /tmp/x", "wc -l < .env", "find . -name '.env*' -exec cat {} +", "sed -n 1p 'apps/admin/.env'",
  "psql $DATABASE_URL -c 'select 1'", "npx drizzle-kit migrate", "pnpm --filter @workspace/db db:migrate", "pnpm drizzle-kit push",
  "npx tsx packages/db/scripts/charge-fee-backlog.ts --apply", "node packages/db/scripts/delete-seller-documents-files.mjs --apply",
  "supabase db push", "curl -X POST https://api.supabase.com/v1/projects/x/database/query -d '{}'", "pnpm backfill:product-pages",
];
const PASS_BASH = [
  "git status", "git diff", "git stash list", "git stash show -p", "git reset HEAD file.ts", "git add apps/x/a.ts packages/b.ts", "git add .claude/hooks/guard.mjs",
  "git commit -m 'never git push here' -- a.ts", "git commit --amend --no-edit", "git log --all", "git commit -m \"$(cat <<'EOF'\nstop git push, git stash and .env reads\nEOF\n)\"",
  "grep -rn 'git push' docs", "grep -n '.env' README.md", "echo git push", "cat .env.example", "ls -la .env", "find . -name '.env*'", "git check-ignore .env",
  "node -e 'console.log(process.env.PATH)'", "cat > notes.md <<'EOF'\ngit push\ncat .env\nEOF", "codex exec -s workspace-write \"don't read .env and never git push\"",
  "pnpm --filter dashboard test", "pnpm --filter @workspace/db test", "node packages/db/scripts/create-test-database.mjs", "cat packages/db/scripts/charge-fee-backlog.ts",
  "psql postgres://postgres@localhost:5432/test -c 'select 1'", "curl https://tallaby.com", "cat apps/dashboard/lib/env.ts", "pnpm lint", "git show HEAD:x.ts", "ls packages/db/migrations",
];

test("stops risky shell commands", () => {
  for (const c of STOP_BASH) assert.ok(bash(c), `should stop: ${c}`);
});
test("lets normal shell commands through", () => {
  for (const c of PASS_BASH) assert.equal(bash(c), null, `should pass: ${c}`);
});
test("PowerShell", () => {
  for (const c of ["git push", "cd C:\\dev; git stash", "Get-Content apps\\admin\\.env", 'gc "C:\\dev\\tallaby\\packages\\db\\.env"', "git add -A; if ($?) { git commit -m x }", 'powershell -Command "git push"', "if ($?) { git push }"])
    assert.ok(ps(c), `should stop: ${c}`);
  for (const c of ["git status", "Get-ChildItem .env", "$env:PATH", "Get-Content .env.example", "git commit -m @'\ngit push\ncat .env\n'@", "$env:NODE_ENV = 'test'; pnpm test"])
    assert.equal(ps(c), null, `should pass: ${c}`);
});
test("file tools", () => {
  assert.ok(check("Read", { file_path: "C:\\dev\\tallaby\\apps\\admin\\.env" }));
  assert.ok(check("Read", { file_path: "/x/packages/db/src/.env.staging" }));
  assert.ok(check("Grep", { pattern: "KEY", path: "apps/admin/.env" }));
  assert.ok(check("Grep", { pattern: "KEY", glob: "**/.env*" }));
  assert.equal(check("Read", { file_path: "apps/admin/.env.example" }), null);
  assert.equal(check("Read", { file_path: "apps/admin/lib/env.ts" }), null);
  assert.equal(check("Grep", { pattern: "\\.env", glob: "**/*.ts" }), null);
});
test("Supabase", () => {
  const sql = (query) => check("mcp__claude_ai_Supabase__execute_sql", { query });
  for (const q of ["update sellers set plan='pro'", "select 1; delete from orders", "with x as (delete from a returning *) select * from x", "select billing_switch_to_egp(53.9)",
    "select setval('s', 1)", "begin; alter table a add b int; rollback", "select * into b from a", "create table a()", "do $$ begin end $$", "/* select */ drop table a", "", "select public.\"fn\"()"])
    assert.ok(sql(q), `should stop: ${q}`);
  for (const q of ["select count(*) from orders", "select 'drop table x; delete' as t", "with a as (select 1) select * from a where id in (1, 2)", "select created_at, updated_at from stores order by 1 limit 5",
    "select pg_get_constraintdef(oid) from pg_constraint", "-- update\nselect 1", "explain select 1"])
    assert.equal(sql(q), null, `should pass: ${q}`);
  assert.ok(check("mcp__claude_ai_Supabase__apply_migration", {}));
  assert.ok(check("mcp__claude_ai_Supabase__reset_branch", {}));
  assert.equal(check("mcp__claude_ai_Supabase__list_tables", {}), null);
  assert.equal(isReadOnlySql("select 1"), true);
});
test("the hook process answers ask, and asks when it can't read the call", () => {
  const run = (input) => spawnSync(process.execPath, [fileURLToPath(new URL("guard.mjs", import.meta.url))], { input, encoding: "utf8" });
  const answer = (input) => JSON.parse(run(input).stdout).hookSpecificOutput.permissionDecision;
  assert.equal(answer(JSON.stringify({ tool_name: "Bash", tool_input: { command: "git push" } })), "ask");
  assert.equal(answer("not json"), "ask");
  assert.equal(run(JSON.stringify({ tool_name: "Bash", tool_input: { command: "git status" } })).stdout, "");
});
