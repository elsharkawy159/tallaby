/**
 * Slides for kit sections, with no script (`CLAUDE.md` rule 9): the markup
 * follows the carousel contract (`CODE_CAROUSEL_ATTRS` in
 * `code/code-actions.ts`), which the storefront's carousel runtime runs. The
 * track scrolls and snaps on its own, so without the runtime the slides are
 * swiped; the controls show only once the runtime marks the root
 * `data-carousel-ready`.
 *
 * `pre` is the BEM block of the section (`hs` for the hero slideshow), so the
 * testimonials and promotions sections can reuse it.
 */
import { CODE_SLIDE_ATTR } from "../../../code/code-actions";

const svg = (inner: string, cls: string) =>
  `<svg class="${cls}" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const PAUSE = `<path d="M9 5v14"/><path d="M15 5v14"/>`;
const PLAY = `<path d="M7 5l12 7-12 7z" fill="currentColor"/>`;
/** Drawn for a left-to-right page; CSS mirrors both arrows on a right-to-left one. */
const BACK = `<path d="M15 6l-6 6 6 6"/>`;
const NEXT = `<path d="M9 6l6 6-6 6"/>`;

/** `data-tl-slide`: what of a slide moves when it plays (`CODE_SLIDE_PARTS`). */
export const slidePart = (part: "image" | "heading" | "paragraph" | "text" | "button"): string => `${CODE_SLIDE_ATTR}="${part}"`;

/**
 * The carousel root and its track. `interval` and `autoplay` are Liquid
 * expressions (seconds, and a boolean); `slides` is the markup of the slides,
 * each one a direct child of the track; `count` a Liquid number of slides:
 * the controls are drawn only for two or more.
 */
export const slidesRoot = (pre: string, o: { interval: string; autoplay: string; slides: string; count: string }): string => `<div class="${pre}__show" data-carousel data-interval="{{ ${o.interval} | times: 1000 }}" data-autoplay="{% if ${o.autoplay} %}1{% else %}0{% endif %}" style="--sf-slide: {{ ${o.interval} | plus: 1 }}s" role="region" aria-roledescription="carousel" aria-label="{{ 'slides' | t }}">
<div class="${pre}__track" data-carousel-track>
${o.slides}
</div>
{%- if ${o.count} > 1 -%}
<div class="${pre}__bar" data-carousel-bar>
<div class="${pre}__dots">{%- for k in (1..${o.count}) -%}<button class="${pre}__dot" data-carousel-dot="{{ forloop.index0 }}" aria-current="{{ forloop.first }}" aria-label="{{ 'slide' | t }} {{ k }}"><span class="${pre}__dot-line"><span class="${pre}__dot-fill"></span></span></button>{%- endfor -%}</div>
<button class="${pre}__ctl ${pre}__play" data-carousel-play aria-pressed="false" aria-label="{{ 'pause_slides' | t }}">${svg(PAUSE, `${pre}__icon-pause`)}${svg(PLAY, `${pre}__icon-play`)}</button>
<button class="${pre}__ctl ${pre}__prev" data-carousel-go="-1" aria-label="{{ 'previous' | t }}">${svg(BACK, `${pre}__arrow`)}</button>
<button class="${pre}__ctl ${pre}__next" data-carousel-go="1" aria-label="{{ 'next' | t }}">${svg(NEXT, `${pre}__arrow`)}</button>
</div>
{%- endif -%}
</div>`;

/** The slide wrapper: a direct child of the track. */
export const slideOpen = (pre: string, extraClass = ""): string => `<div class="${pre}__slide${extraClass}" data-carousel-slide aria-roledescription="slide">`;

/**
 * The track, slides and both control layouts: `bar` (dots, pause and arrows
 * along the foot, on glass for a dark slide) and `sides` (arrows at the two
 * edges, dots and pause centred at the foot, on light glass). `light` is a
 * selector (inside the section) that turns the bar's glass light too.
 */
export const slidesCss = (pre: string, light: string): string => `
.${pre}__show { position: relative; }
.${pre}__track { display: flex; overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x mandatory; scrollbar-width: none; }
.${pre}__track::-webkit-scrollbar { display: none; }
.${pre}__slide { position: relative; flex: 0 0 100%; min-inline-size: 0; overflow: hidden; scroll-snap-align: start; }
.${pre}__bar { position: absolute; z-index: 3; inset-inline: 0; inset-block-end: 20px; display: none; align-items: center; gap: 8px; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: clamp(16px, 4vw, 64px); pointer-events: none; }
.${pre}__show[data-carousel-ready] .${pre}__bar { display: flex; }
.${pre}__dots { display: flex; align-items: center; gap: 4px; margin-inline-end: auto; padding-inline: 8px; border-radius: 999px; background: rgb(0 0 0 / 0.25); backdrop-filter: blur(8px); pointer-events: auto; }
.${pre}__dot { display: grid; place-items: center; inline-size: 26px; block-size: 28px; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; transition: inline-size 0.3s ease; }
.${pre}__dot[aria-current="true"] { inline-size: 48px; }
.${pre}__dot-line { position: relative; display: block; inline-size: 100%; block-size: 3px; overflow: hidden; border-radius: 999px; background: rgb(255 255 255 / 0.4); }
.${pre}__dot-fill { position: absolute; inset-block: 0; inset-inline-start: 0; inline-size: calc(var(--p, 0) * 100%); background: #fff; }
.${pre}__dot[aria-current="true"] .${pre}__dot-line { background: rgb(255 255 255 / 0.55); }
.${pre}__ctl { display: inline-grid; place-items: center; inline-size: 44px; block-size: 44px; padding: 0; border: 1px solid rgb(255 255 255 / 0.5); border-radius: 999px; background: rgb(0 0 0 / 0.25); backdrop-filter: blur(8px); color: #fff; cursor: pointer; pointer-events: auto; transition: background-color 0.2s ease; }
.${pre}__ctl:hover { background: rgb(255 255 255 / 0.2); }
.${pre}__dot:focus-visible, .${pre}__ctl:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
.${pre}__icon-play { display: none; }
.${pre}__play[aria-pressed="true"] .${pre}__icon-pause { display: none; }
.${pre}__play[aria-pressed="true"] .${pre}__icon-play { display: block; }
.${pre}[dir="rtl"] .${pre}__arrow { scale: -1 1; }
@media (max-width: 639px) { .${pre}__ctl[data-carousel-go] { display: none; } }
.${pre}--c-sides .${pre}__bar { inset: 0; max-inline-size: none; padding: 0 0 16px; align-items: flex-end; justify-content: center; }
.${pre}--c-sides .${pre}__dots { margin-inline-end: 0; }
.${pre}--c-sides .${pre}__ctl[data-carousel-go] { position: absolute; inset-block-start: 50%; translate: 0 -50%; }
.${pre}--c-sides .${pre}__prev { inset-inline-start: clamp(12px, 2vw, 24px); }
.${pre}--c-sides .${pre}__next { inset-inline-end: clamp(12px, 2vw, 24px); }
:is(.${pre}--c-sides, ${light}) .${pre}__dots, :is(.${pre}--c-sides, ${light}) .${pre}__ctl { border-color: transparent; background: color-mix(in srgb, var(--sf-paper, #fff) 82%, transparent); color: var(--sf-ink); box-shadow: 0 2px 10px rgb(0 0 0 / 0.1); }
:is(.${pre}--c-sides, ${light}) .${pre}__ctl:hover { background: var(--sf-paper, #fff); }
:is(.${pre}--c-sides, ${light}) .${pre}__dot-line { background: color-mix(in srgb, var(--sf-ink) 22%, transparent); }
:is(.${pre}--c-sides, ${light}) .${pre}__dot-fill { background: var(--sf-brand); }
:is(.${pre}--c-sides, ${light}) .${pre}__dot:focus-visible, :is(.${pre}--c-sides, ${light}) .${pre}__ctl:focus-visible { outline-color: var(--sf-ink); }
@media (prefers-reduced-motion: reduce) { .${pre}__dot, .${pre}__ctl { transition: none; } }`;
