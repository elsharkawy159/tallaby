---
name: use-codex
description: Hand work to the Codex CLI safely in the Tallaby repo - small low-risk code tasks in 1-3 named files (simple UI fixes, tests, translations), UI images and illustrations with $imagegen, or a read-only second review of a risky diff. Use it when a task has a part that fits, when the owner says "use Codex", or when the dashboard needs a new picture. Never for money, auth, checkout, tenant isolation, migrations or secrets.
---

# Use Codex

Codex works from your brief only: it doesn't read `CLAUDE.md`. You own the result.

## What to send

| Send | Never send |
| --- | --- |
| A small, clear, low-risk change in 1-3 named files | Money, wallets, fees, plans, checkout |
| Tests for existing code | Auth, RLS, tenant isolation |
| Translations with the terms given | Migrations, schema, anything on production |
| UI images | Secrets, `.env` files, customer data |
| A second, read-only review of a risky diff (code only) | Unclear scope, or work that needs design decisions |

If writing the brief takes longer than the change, do it yourself.

## 1. Write the brief

Save it as `$CLAUDE_JOB_DIR/tmp/codex-brief.md` (or your scratchpad):

```
Goal: <one sentence>
You may edit ONLY: <exact paths>
Read for context: <exact paths>
Rules: <the CLAUDE.md rules that apply, written out; code style to follow>
Done when: <acceptance criteria>
Check: <one command it may run>
Do not commit, push, stash, reset or change branches. Do not create or edit any other file.
Do not read .env files or connect to a database. Do not install packages.
If something is unclear or needs another file, stop and say so.
Finish with: the files changed, the check result, and anything you are unsure of.
```

## 2. Run it, one writer at a time

While Codex writes, don't edit files and don't start another agent that writes.

```bash
node .claude/skills/use-codex/scripts/changes.mjs save "$CLAUDE_JOB_DIR/tmp/before.json"
codex exec -s workspace-write -C /c/dev/tallaby -o "$CLAUDE_JOB_DIR/tmp/codex-out.md" - < "$CLAUDE_JOB_DIR/tmp/codex-brief.md"
node .claude/skills/use-codex/scripts/changes.mjs compare "$CLAUDE_JOB_DIR/tmp/before.json" <allowed paths>
```

Use a timeout of up to 10 minutes, or run it in the background. Never use `--dangerously-bypass-approvals-and-sandbox`.

`compare` lists what changed since `save` and exits 1 on any file outside the allowed paths, or a new commit. Another session can cause that too, so look at the file and its author before deciding. Never revert a file you aren't sure Codex wrote: ask.

## 3. Check it yourself

Codex saying "done" proves nothing. Read the whole diff and each new file, compare them with the brief, then run lint, typecheck and tests yourself (`ship-task` steps 3 and 4). For tests, break the code in your head: would the test fail?

- Wrong the first time: send one correction with `codex exec resume <session id>` (printed at the start of the run; never `--last`, which can be another session's), naming the exact problem, or fix it yourself if that's quicker.
- **Fails twice, or a usage limit:** do the task yourself and tell the owner. **For an image: stop and ask the owner.**

## Second review

```bash
git diff -- <files> > "$CLAUDE_JOB_DIR/tmp/review.diff"
codex exec -s read-only -C /c/dev/tallaby "Review the diff on stdin for bugs, security, tenant isolation, race conditions and broken behaviour. List only real problems, each with file:line and how it fails. Don't edit anything." < "$CLAUDE_JOB_DIR/tmp/review.diff"
```

Its findings are claims: confirm each one in the code before acting. Only the owner can type `/codex:review` and `/codex:adversarial-review`.

## Images

Real UI (screens, buttons, charts, text) is built in code, never as an image.

1. **Reuse first.** Look in `apps/dashboard/public/illustrations/` and the icon set the page already uses. Make a new image only if nothing fits.
2. **Changelog images** follow the `changelog-entry` skill and its `art-prompt.md`, not this section.
3. **One image at a time.** Prompt = `$imagegen`, the style block from `docs/dashboard-photos.md` §2 (without its last "Reply ready" line), one sentence for the subject, and the output path. No text, letters, numbers, logos or people.

   ```bash
   mkdir -p "$CLAUDE_JOB_DIR/tmp/art"
   codex exec --skip-git-repo-check -s workspace-write -C "$CLAUDE_JOB_DIR/tmp/art" - < "$CLAUDE_JOB_DIR/tmp/image-prompt.md"
   ```

4. **Look at it** with Read. Redo it once if it has text, a logo, a person, wrong colours or a solid background.
5. **Check it on light and dark, and compress it:**

   ```bash
   node .claude/skills/use-codex/scripts/image.mjs <source.png> <final path> [size]
   ```

   It writes the compressed file and `<source>.preview.png`, the image on `#ffffff` beside `#142126`. Read the preview: every part must be visible on both sides.
6. Save it under the exact file name and folder the page or `docs/dashboard-photos.md` gives, and add its row to that doc.
