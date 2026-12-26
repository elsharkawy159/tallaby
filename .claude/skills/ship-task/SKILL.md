---
name: ship-task
description: The standard way to do a code task in the Tallaby repo, from request to commit - size it, brief it, build in small steps, run the checks, review the diff, update docs, commit by path on main. Use it for every feature, fix, refactor or UI change in apps/ or packages/, even a one-line fix. Not for questions, research, or copy, video and changelog work that has its own skill.
---

# Ship a task

## 1. Look, then size

1. `git status --short`. Other sessions share this checkout: note which files are already changed. They aren't yours.
2. Find the task: grep its ID (`F-123`, `P3-08`) in `ROADMAP.md` or `PLAN.md` and read only that section. Never read either file in full.
3. Read the code the task touches before trusting any doc (rule 1).

| Size | Signs | Do |
| --- | --- | --- |
| Small | 1-3 files, clear result, no new data or API | Do it directly, no brief |
| Medium | Several files in one app or package | Write the brief, then build |
| Large | Several apps, new data, or unclear scope | Write the brief, split it into steps that each pass the checks and get their own commit |

**Stop and get the owner's OK first**, whatever the size, when the task touches money, wallets, fees or plans; auth; tenant isolation or RLS; checkout; or a migration. Say what will change, the risk and how to undo it. An OK for one task doesn't cover the next.

**Brief** (medium and large): goal · files · out of scope · `CLAUDE.md` rules that apply · skill to load · acceptance criteria · checks to run. Keep it under a page.

Small, clear, low-risk parts, UI images and second reviews can go to Codex: load `use-codex`. Only one agent writes at a time; at most two read-only agents beside it (rule 21).

## 2. Build in small steps

- Follow the patterns in the files around you. Change only what the task needs.
- Before Next.js code, read the matching guide in `node_modules/next/dist/docs/`.
- Fix a bug by first writing a test that fails, when the code can be tested.
- Every string goes in both `ar.json` and `en.json` (rule 13).

## 3. Check

Run it for every package you changed, and for the apps that use a changed package:

```bash
pnpm --filter <package> lint
pnpm --filter <package> typecheck
pnpm --filter <package> test
```

Names: `dashboard`, `admin`, `ecommerce`, `marketing`, `shipping`, `@workspace/<name>`. The apps have a `lint` script (not `backend`); most `packages/*` don't: say so in the report. While building, run one test file with `pnpm --filter <package> exec vitest run <path>`.

A failure in a file you didn't touch may be another session's unfinished work: confirm that with `git status`, report it, don't fix it.

**UI changes, in the browser:** Arabic RTL, English, 360 px and 1440 px, light and dark mode (where the app has one), and the console. If you can't open the page, say it was not checked.

## 4. Review the whole diff (rule 21)

Read `git diff -- <your files>` and every new file line by line, against the request or brief:

- bugs, logic flaws, null and undefined, race conditions
- security: tenant isolation (rule 5), injection, leaked secrets
- N+1 queries and slower pages
- scope creep and unneeded files
- broken existing behaviour (rule 3)

List problems as CRITICAL or WARNING with `file:line`, fix them, run the checks again. For a risky diff, ask Codex for a second, read-only review.

## 5. Update docs only where a rule asks

| Change | Update |
| --- | --- |
| A task in `PLAN.md` | §22 checklist, §23 log (rule 2) |
| A seller feature | `ROADMAP.md` status, §6 checklist, §7 log (rule 19) |
| Something a seller can see | Its docs page in ar and en, then `docs:bundle` (rule 22) |
| Visible and live | `changelog-entry` skill (rule 24) |
| A migration | `docs/ops/migrations-log.md`, and the next number and pending list in rule 6 |

A refactor, a test or internal work needs none of these.

## 6. Commit

```bash
git add <new files>
git commit -m "<type>(<scope>): <what changed>" -- <your files>
git show --stat HEAD
```

Only your own files, by path, on `main`. If one of your files also holds another session's changes, stop and tell the owner. Never push or deploy.

## 7. Report

- What changed, for the owner, in plain words, and the commit.
- Each check with its result. Failed or skipped checks are named, with the reason.
- What Codex did, if anything.
- What is left, and anything the owner must decide.
- Two sentences on what the review verified, ending with ✅.
