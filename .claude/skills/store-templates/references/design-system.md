# Design system: tokens, palettes, fonts, radius, stage, motion

A store's look is its **design system** (`designSystemSchema` in `packages/store-sections/src/config/schema.ts`, stored in `store_design_systems`). A template sets one; the seller restyles it from Website › Theme. Sections never hard-code colours or fonts: they use theme tokens, so a design system re-points everything at once (`docs/section-rules.md` §5.1, tree-sections rule 3).

## The schema

| Group | Keys | Notes |
|---|---|---|
| `colors` | `primary`, `secondary`, `background`, `foreground`, `muted`, `border`, `accent`, `destructive` | Hex only. `core/theme.ts` maps them to CSS variables: primary → `--sf-brand`, secondary → `--sf-shelf` (the soft surface), background → `--sf-paper`, foreground → `--sf-ink`, muted → `--sf-muted`, border → `--sf-line`, accent → `--sf-sun`. |
| `typography` | `headingFont`, `bodyFont` (also `arabicFont`, `headingFontEn`, `bodyFontEn`, `baseFontSize`, `scaleRatio`) | Only a font in `STORE_FONTS` (`core/fonts.ts`) renders; any other name is ignored. A `latinOnly` font is for the English fonts (`*En`) only, never `headingFont` / `bodyFont`. |
| `spacing` | `borderRadius` (0–64), `containerMaxWidth` (320–2560), `sectionPaddingY`, `productStage` | `productStage` lives under `spacing` because that is a stored column; a new top-level key is dropped on save until it gets a column (what happened to `motion`, 0162). |
| `motion` | `reveal`, `hoverZoom`, `default`, `speed`, `intensity` (`subtle`/`normal`/`expressive`) | Theme › Motion. Unset = on, automatic, normal. |

Classic's defaults (`CLASSIC_TOKENS` in `core/theme.ts`) apply when a value is unset, so a store with no design system looks like Tallaby Classic.

## How a template sets it

`libraryTemplate({...})` and `editionTemplate({...})` (`templates/library-template.ts`, `templates/editions/apply.ts`) take:

- `palette`: four swatches shown on the gallery card (not used for rendering).
- `colors`: the design system colours above.
- `fonts: { heading, body }`: two `STORE_FONTS` names.
- `radius`: one corner radius for the whole template; it is also the library designs' `corners` (`fromLibrary(..., { corners: spec.radius })`) and picks the product page surface (`0` → flat, else card).
- `containerMaxWidth` (default 1440), `productStage`, `style` (one or more of `luxe`, `bold`, `warm`, `minimal`, `playful`, `classic`: `TEMPLATE_STYLES` in `templates/traits.ts`, read by the AI builder), and `dark: true` for a dark page (a pack can then give `photos.dark`).

Tone (light or dark) and how many cards and tiles the home needs are computed, not hand-written (`templateTraits` in `traits.ts`).

Example (`templates/fashion-luxe/theme.ts`, Hareer, a Liquid theme since 2026-12-13): porcelain paper `#fdfbfa`, plum `#3b1f2e` as primary, aubergine ink `#26161f`, powder-rose shelf `#f2e8ea`, old-rose accent `#b98c78`, Noto Naskh Arabic over Alexandria, radius 0, container 1360, stage `4:5 cover`.

## Fonts and pairing

Every `STORE_FONTS` face covers **both Arabic and Latin**, so one pair serves both store languages. The 18 faces: Readex Pro (Classic, the storefront default), Cairo, Tajawal, Almarai, IBM Plex Sans Arabic, Noto Kufi Arabic, El Messiri, Amiri, Rubik, Noto Sans Arabic, Alexandria, Changa, Noto Naskh Arabic, Lalezar, Aref Ruqaa, Reem Kufi, Baloo Bhaijaan 2, Lemonada. A new face means loading it in `apps/ecommerce` (`storefront-font.ts`) and the dashboard preview first; don't name a font that isn't in the list.

- Pair a characterful heading (El Messiri, Amiri, Noto Naskh Arabic, Noto Kufi Arabic, Changa, Lalezar) with a calm, readable body (Noto Sans Arabic, IBM Plex Sans Arabic, Cairo, Tajawal, Almarai, Readex Pro). Display faces (Lalezar, Lemonada, Baloo Bhaijaan 2) are for headings only, never body text.

### Arabic fonts (owner, 2026-11-16)

Shoppers must read the Arabic at a glance, so templates use popular, well-made Arabic faces only.

- **Approved** (any role): Cairo, Tajawal, Almarai, IBM Plex Sans Arabic, Noto Kufi Arabic, Noto Sans Arabic, Readex Pro, Alexandria. **Approved for headings**: El Messiri (soft and elegant: luxe, feminine, traditional), Noto Naskh Arabic and Amiri (book hands: workshop, craft, editorial; Amiri has only 400 and 700), Changa (bold, sporty). Playful display faces (Lalezar, Lemonada, Baloo Bhaijaan 2) stay for headings on bold, food and kids looks.
- **Avoid in templates: Reem Kufi and Aref Ruqaa.** The owner found their Arabic odd to read. They were replaced on 2026-11-16 in `zahra`, `atara`, `fashion-luxe`, `jewelry-warm`, `saat`, `sufra`, `fokhar`, `gifts-warm` and `grocery-warm`. They stay in `STORE_FONTS` because sellers may still choose them and existing stores keep them.
- The seller's quick pairings are `FONT_PAIRINGS` in `core/fonts.ts`; a template may use any two faces.
- No uppercase and no letter-spacing on Arabic (it breaks the joined letters); English eyebrows may be spaced, Arabic stays plain (`docs/section-rules.md` §5.2).
- Within one industry, no two niche templates share the same palette and type pair (`docs/systems/one-template-per-niche.md` §3). Avoid the defaults the owner called out: warm-cream-and-terracotta, acid-lime-on-black, all-caps eyebrows over every heading.

## Contrast rules

- Text needs **4.5:1** against its background (3:1 for large headings), `docs/section-rules.md` §8. No test checks template colours, so check by hand with `contrastRatio(a, b)` from `core/palette.ts` (or `colorContrastRatio` in `templates/traits.ts`).
- **`primary` is also a text colour.** Designs use it for links, prices, eyebrows and headings on the background, and the schema has no separate "primary text" key. So a light brand colour (yellow, pastel, light gold) **cannot** be `primary`: put it in `accent` or `secondary` and keep a dark `primary`, or darken it until it passes 4.5:1 on `background`. The AI builder does the same automatically (`derivePaletteFromPrimary` nudges primary's lightness and notes `primary_darkened_for_text`).
- Text on the brand colour (buttons, the announcement bar) is chosen for you: `designSystemToTokens` sets `--sf-brand-ink` to Classic's dark ink on a light primary and white on a dark one (`isLightHex`). Don't fight it with hard-coded white text.
- `muted` text must also pass 4.5:1 on both `background` and `secondary` (it sits on shelf bands).
- White text is allowed only on a photo, with the design's own scrim.
- Dark pages: keep `foreground`/`muted` light enough on the dark `background`, and never two `dark` section schemes in a row.

## Product stage

`spacing.productStage = { ratio: "1:1" | "4:5" | "3:4", fit: "contain" | "cover", background, padding }` gives every product photo in product lists one frame (`docs/systems/plan.md` §4.5). Packs set it per niche (`Edition.productStage`): white packshots usually `1:1 contain` on `#ffffff` so each piece shows whole; clothing flat lays may use `4:5`. One ratio per photo slot across a template.

## Radius and layout

- One radius per template (0 for editorial and luxury looks, larger for soft or playful ones), applied through tokens and `corners`; no per-section radius overrides unless the design is decoration.
- Only the full-width hero is edge to edge; every other section stays in the container (`designs/container-width.test.ts`, owner 2026-10-28).
- Spacing comes from the section padding token and parent `gap`, never child margins (`docs/section-rules.md` §5.2–5.3).

## Motion

On by default, the same platform runtime everywhere (`docs/section-rules.md` §6). The numbers live in code (`packages/motion/src/tokens.ts` for v2, `elements/motion.ts` for the frozen v1); don't copy them into a template.

**Levels (owner, 2026-12-16).** Every template that exists today stays exactly as it is and counts as **Calm**. A **new** template sets `motionLevel` in its `theme.ts`:

| Level | What may move |
|---|---|
| `calm` | Fades and rises, photo zoom-in, card hover, at most one hero moment (for example a hero photo that drifts on scroll, `kasr`) |
| `refined` | Calm + blur, scale, mask and curtain reveals, word by word on big headings, wipes, second-photo hover, parallax and zoom on photo bands, hero copy fading out on exit, marquee, count-up |
| `cinematic` | Refined + sticky steps, highlighted text, multi-layer parallax and the section's own scroll effects on `--sf-progress` |

The level caps what sections may use; it never forces an effect. A kit section moves through its **Motion** settings (`motion_entrance`, `motion_scroll`, default None); a template picks them per section within its level.

Always:

- The hero and the first screen are visible at first paint: heading, line, button and first photo are never hidden. The photo may use a transform-only zoom or a scroll effect after paint.
- Reveals play once. Only `opacity`, `transform` and `clip-path` move (plus `blur-in`'s short `filter`).
- Never on the header, footer, announcement bar, buy box, cart, checkout, forms or popups.
- With reduced motion, or Theme › Motion off, nothing moves and all content stays visible (`--sf-progress` rests at 1).
- Never add animation CSS, keyframes, a script or a library (GSAP and Lenis are blocked by ESLint; no seller JS, `CLAUDE.md` rule 9). Tree sections stay on "Same as site" unless one must not move.
- Plans: `docs/motion-v2-plan.md` (engine) and `docs/superpowers/specs/2026-12-16-premium-themes-and-motion-plan.md` §3 (levels, Liquid contract). Public code reference: docs.tallaby.com `code/motion`.
