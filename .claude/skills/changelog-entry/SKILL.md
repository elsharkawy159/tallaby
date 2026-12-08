---
name: changelog-entry
description: Add a tallaby.com/changelog entry (Arabic + English Markdown, Codex illustration, brand card image for the WhatsApp channel) for a Tallaby feature or improvement that just went live. Use it whenever a task ships something a seller or visitor can see - a new feature, app, page, setting or a clear improvement - as the last step of that same change (CLAUDE.md rule 24), and whenever someone asks for a changelog entry, a "what's new" post, or an announcement image for the WhatsApp channel. Not for refactors, internal or admin-only work, fixes of our own regressions, or features that are not live yet.
---

# Changelog entry

Every live, seller- or visitor-visible change gets one entry, in the same change as the work (CLAUDE.md rule 24). Design: `docs/superpowers/specs/2026-12-08-changelog-design.md` (ROADMAP.md F-137).

## 1. Decide if it needs an entry

Yes: a new feature, app, page, integration, setting, limit raised, or a clear improvement a seller would notice.
No: refactors, tests, internal tools, Admin-only screens, fixes of bugs we introduced, anything not live (switch off, `coming_soon`, migration not applied on production). A feature that goes live later gets its entry the day it goes live.
Several small improvements on the same day can share one entry ("Improvements to the product form").
`apps/marketing/lib/changelog/changelog-roadmap.test.ts` fails while a ROADMAP.md feature whose Status reads `[Live] <date>` with a date on or after 2026-12-08 has no entry with `roadmap: F-xxx` (or one of its tasks, like `F-xxxa`). For a feature sellers and visitors can't see, write "no changelog" in its Status instead.

## 2. Write the two files

`apps/marketing/content/changelog/ar/<slug>.md` and `apps/marketing/content/changelog/en/<slug>.md`, same slug (kebab-case English, never renamed: it is the URL).

```md
---
title: إرسال رسائل الطلبات على واتساب تلقائيًا
summary: يصل لعميلك تأكيد الطلب على واتساب لحظة الطلب، بدون أي إعداد.
date: 2026-12-03
kind: new            # new | improved
roadmap: F-127       # optional
docs: /sell/whatsapp-messages   # optional: docs.tallaby.com page path
icon: message-circle # card fallback: one of CHANGELOG_ICONS
---

## ما الجديد

…two to four short sentences…

## كيف تستخدمها

…the steps, or "on by default"…
```

English file: same fields, `## What changed` / `## How to use it`.
`icon` must be in `CHANGELOG_ICONS` (`apps/marketing/lib/changelog/changelog.types.ts`); to add one, add it there and to the map in `components/marketing/changelog/changelog-parts.tsx`.
Copy: load the `content-writer` skill. Benefit first, short sentences, `summary` ≤ 160 characters, no invented numbers, nothing that isn't live (`docs/marketing-site-rules.md` § Facts). `date` is the day it went live (Cairo).

## 3. Make the illustration (Codex)

Fill `{FEATURE}` and `{OUT_PATH}` in [`art-prompt.md`](art-prompt.md) and run it through the Codex plugin (`/codex:rescue` with the prompt) or directly:

```bash
codex exec --skip-git-repo-check -s workspace-write -C "$CLAUDE_JOB_DIR/tmp" "<filled prompt, OUT_PATH=./<slug>.png>"
```

Look at the result. Redo it if it has text, people, logos, off-brand colours or a busy background. Then convert it to WebP (about 1024px, quality 85, under ~150 KB) at `apps/marketing/public/changelog/art/<slug>.webp`, for example with `sharp` from the repo's `node_modules` or `cwebp`.

## 4. Render the card

```bash
pnpm --filter marketing changelog:card <slug>
```

It writes `apps/marketing/public/changelog/<slug>.ar.webp`, `<slug>.en.webp` (site + OG) and `<slug>.ar.png` (the WhatsApp file). It needs Playwright and Chrome (see `PLAYWRIGHT_DIR` / `CHROME_PATH` in the script). Open the PNG and check the Arabic title, badge and illustration.

## 5. Check and hand over

- `pnpm --filter marketing test` (content tests check both languages and the images).
- Commit the two `.md` files and the images with the feature's change.
- In the final report, give the owner the WhatsApp file path (`apps/marketing/public/changelog/<slug>.ar.png`) and a ready caption: the Arabic title, the summary, and `https://tallaby.com/changelog/<slug>`.
