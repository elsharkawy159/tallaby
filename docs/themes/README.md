# Themes studio

Everything for making, improving and retiring store themes starts here (owner, 2026-12-30). Goal: **fewer themes, each one worth paying for, and none that looks like another.**

| File | Answers |
|---|---|
| [plan.md](plan.md) | What we do next, in which order |
| [roster.md](roster.md) | Every theme: kept, waiting, retired, and why |
| [directions.md](directions.md) | The five ways a theme can feel, and which are missing |
| [briefs/_template.md](briefs/_template.md) | The brief to fill before any design or code: copy it to `briefs/<key>.md` |
| [identity-gate.md](identity-gate.md) | The test a theme passes before it is built further, and again before release |
| [release-checklist.md](release-checklist.md) | What must be true on the day a theme enters or leaves the gallery |
| [file-structure.md](file-structure.md) | The folders of a theme, as a seller sees them in the Code Editor |
| [premium-plan-check.md](premium-plan-check.md) | The owner's premium UI plan, checked against the code |

The how-to for building stays in the `store-templates` skill: `references/flagship-themes.md` (design and code), `references/theme-files.md` (theme files), `references/photos.md`, and `template-copywriter` for words.

## From idea to gallery

1. **Brief.** Copy `briefs/_template.md`. No empty lines, no line that fits another theme.
2. **Identity gate, on the brief.** Compare it with its neighbours. Fails: change the brief, not the colours.
3. **Pictures.** `flagship-art.mjs`; look at every one.
4. **Build.** One theme at a time (`niche-template-builder`), on `templates/<key>/`.
5. **Identity gate, on the pictures** (`theme-identity.mjs`), then a second pair of eyes (`niche-template-qa`).
6. **Theme files.** Every theme converts by itself; check its look with `compare-code.mjs --theme-pages <key>`.
7. **Release.** `release-checklist.md`. Update `roster.md` in the same change.

## Where things live

```
docs/themes/                                   the studio: plan, roster, briefs, gates
.claude/skills/store-templates/                how to build: references/ and scripts/
.editions-inbox/18-flagship/<key>/             pictures as made (git-ignored)
packages/store-sections/src/templates/
  catalog.ts                                   the gallery: CODE_TEMPLATES
  flagship.ts                                  built, waiting for release: FLAGSHIP_THEMES
  <key>/  index.ts  sections.ts  demo.ts       one theme: tokens and order, its own Liquid, demo shop
  classic/theme/                               Tallaby Classic as theme files, the model for all
  flagship-files/                              turns any flagship into the same files
  retired/                                     left the gallery, kept only for stores that use them
  kit/                                         shared Liquid sections of the older themes and the section library
```

## What is shared and what is not

- **Shared, never redrawn per theme:** cart, checkout, product options, stock, filters, search, sign-in. One behaviour, tested once.
- **Never shared:** a hero, a section layout, a product card, a header and footer set. Sharing those is how the older themes became alike.
