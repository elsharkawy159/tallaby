# Liquid kit

Shared Liquid sections for niche themes (spec: `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`).

## Folder structure

```
templates/kit/
  compose.ts      KitSection, composeSection, kitSections
  styles/base.ts  BASE_CSS (reset, type scale, buttons, container)
  sections/       one file per kit section (hero, collections, products, ...)
  snippets/       shared markup and CSS strings that sections splice in
  index.ts        public API: KitSection, composeSection, kitSections, BASE_CSS
```

## The rule

A kit section takes **everything** through its schema settings. A template
changes a section with settings and tokens (`--sf-*`), never by forking it.
If a template needs something a section can't do, add a setting to the kit
section, with a test.

## Sharing is build-time only

The renderer blocks `include`, `render`, `section` and `sections`, and caps a
section file at 64 KB (`code/liquid.server.ts`). So a kit section is a
TypeScript object `{ markup, css, schema }`; `composeSection` joins it into
one file (markup, `{% stylesheet %}`, `{% schema %}`) and throws on a blocked
tag, a schema error, a file over 64 KB, or a stylesheet over 32 KB
(`MAX_CODE_CSS_BYTES` in `code/code-node.ts`). Shared CSS and markup are shared
by string composition (`BASE_CSS`, `snippets/`), not by Liquid tags.

The base styles are kept as `styles/base.ts` (a TS string), not `base.css` as the spec
says, because TS strings stay (see the spike below).

## Using it from a template

```
templates/<key>/
  index.ts     TemplateDefinition; builds pages with kitSections("<key>")
  theme.ts     tokens: colours, fonts, radius
  home.ts      the home composition: which kit sections, in what order, with what settings
  sections/    sections only this template has (rare)
  demo.ts      demo copy and photos
```

```ts
const section = kitSections("loaf");
section("hero", heroSection, { heading: "..." });  // instance id "loaf-hero"
```

## Spike: raw `.liquid` / `.css` imports (2026-12-13)

- vitest: `import x from "./a.liquid?raw"` works (checked).
- Next (dashboard, ecommerce): no raw loader or `turbopack.rules` is configured in either `next.config`; not tried.
- AI builder bundle: not tried.

Decision: **TS strings stay.** Switching to real files is a follow-up for the
owner, only if all three bundlers are shown to work.
