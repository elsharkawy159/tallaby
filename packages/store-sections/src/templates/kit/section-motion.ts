/**
 * Shared section motion (F-148a part B) for every kit body section, added once
 * by `composeSection` after the Section style group, like `./section-style.ts`.
 *
 * Two settings under a "Motion" header:
 * - `motion_entrance`: how the section's marked parts enter when they scroll
 *   into view (`MOTION_ENTRANCES`; `ENTRANCE_REVEALS` maps each to a reveal per
 *   role: heading, text, photo, item).
 * - `motion_scroll`: a scroll-linked effect, only on a section that declares
 *   it (`KitSection.motion.scroll`) and only the values it can draw.
 *
 * Both default to `none`, and at the defaults the section draws byte for byte
 * what it drew before (owner, 2026-12-16: motion levels are for new templates;
 * current templates and every stored section look exactly as today). Otherwise
 * the markup is wrapped in `<div data-tl-motion="2" class="mo">` (the code
 * motion v2 scope, `CODE_MOTION_ATTR`; `display: contents`, so the layout is
 * untouched) and the marks (`./snippets/motion-parts.ts`) print their
 * `data-reveal` / `data-sf-*` attributes. No JS: the platform's runtime and
 * `MOTION_CSS` act on them (`CLAUDE.md` rule 9), and reduced motion turns
 * every one off there.
 *
 * A section with no mark gets no Motion settings; the header, the footer and
 * popups set `motion: false`.
 */
import { CODE_MOTION_ATTR, CODE_MOTION_MARK } from "../../code/code-actions";
import { bi } from "./snippets/i18n";
import { markedRoles, markedWords, resolveMarks, resolveMotionCss, wordsPrefix } from "./snippets/motion-parts";

export const SECTION_MOTION_IDS = ["motion_entrance", "motion_scroll"] as const;

export const MOTION_ENTRANCES = ["none", "rise", "fade", "blur", "scale", "reveal", "words"] as const;
export type MotionEntrance = (typeof MOTION_ENTRANCES)[number];
export const MOTION_SCROLLS = ["none", "parallax", "zoom", "fade-exit"] as const;
export type MotionScroll = (typeof MOTION_SCROLLS)[number];
export type MotionScrollEffect = Exclude<MotionScroll, "none">;

/**
 * What a section can draw on scroll; `false`: no Motion settings at all (header, footer, popups).
 * `zoom` is declared only by a section whose photo spans the page (the full hero): a theme's
 * cinematic level reads it as "full-bleed".
 */
export type SectionMotionSpec = { scroll?: readonly MotionScrollEffect[] } | false;

type RevealRole = "head" | "text" | "media" | "item";
const REVEAL_ROLES: readonly RevealRole[] = ["head", "text", "media", "item"];

/**
 * The reveal each role gets per entrance (`data-reveal` values, `CODE_REVEALS`).
 * Headings follow the text except `words`; photos use the photo reveals
 * (`zoom-in`, `curtain`); items wipe up under `reveal`.
 */
export const ENTRANCE_REVEALS: Readonly<Record<Exclude<MotionEntrance, "none">, Readonly<Record<RevealRole, string>>>> = {
  rise: { head: "fade-up", text: "fade-up", media: "fade-up", item: "fade-up" },
  fade: { head: "fade", text: "fade", media: "fade", item: "fade" },
  blur: { head: "blur-in", text: "blur-in", media: "blur-in", item: "blur-in" },
  scale: { head: "scale-in", text: "scale-in", media: "zoom-in", item: "scale-in" },
  reveal: { head: "fade-up", text: "fade-up", media: "curtain", item: "wipe-up" },
  words: { head: "words", text: "fade-up", media: "fade-up", item: "fade-up" },
};

const LABELS: Readonly<Record<MotionEntrance | MotionScroll, readonly [string, string]>> = {
  none: ["بدون", "None"],
  rise: ["صعود", "Rise"],
  fade: ["تلاشي", "Fade"],
  blur: ["ضبابي", "Blur"],
  scale: ["تكبير", "Scale"],
  reveal: ["كشف", "Reveal"],
  words: ["كلمة كلمة", "Word by word"],
  parallax: ["عمق", "Parallax"],
  zoom: ["تقريب", "Zoom"],
  "fade-exit": ["اختفاء", "Fade out"],
};

const opt = (value: MotionEntrance | MotionScroll) => ({ value, label: bi(LABELS[value][0], LABELS[value][1]) });

/** The scroll effects a section offers: those it declares whose marks its markup has. */
function scrollsOf(spec: SectionMotionSpec | undefined, roles: Set<string>): MotionScrollEffect[] {
  if (!spec || !spec.scroll) return [];
  return spec.scroll.filter((effect) => (effect === "fade-exit" ? roles.has("copy") && roles.has("track") : roles.has("frame") && roles.has("scroll")));
}

/** Entrance only when the markup marks a part that can reveal (`words` only with a heading's words); nothing when neither. */
function settings(roles: Set<string>, scrolls: readonly MotionScrollEffect[]): unknown[] {
  const reveals = REVEAL_ROLES.some((role) => roles.has(role));
  if (!reveals && !scrolls.length) return [];
  const entrances = MOTION_ENTRANCES.filter((value) => value !== "words" || roles.has("words"));
  return [
    { type: "header", content: bi("الحركة", "Motion") },
    ...(reveals ? [{ id: "motion_entrance", type: "select", label: bi("الظهور", "Entrance"), default: "none", options: entrances.map(opt) }] : []),
    ...(scrolls.length ? [{ id: "motion_scroll", type: "select", label: bi("مع التمرير", "On scroll"), default: "none", options: (["none", ...scrolls] as const).map(opt) }] : []),
  ];
}

/** Liquid that sets the marks' values from the settings and opens the scope; prints nothing at the defaults. */
function prefix(words: Iterable<string>): string {
  const roles = ["head", "text", "media", "item"] as const;
  const cases = Object.entries(ENTRANCE_REVEALS)
    .map(([entrance, map]) => `{% when "${entrance}" %}${roles.map((role) => `{% assign mo_${role} = "${map[role]}" %}`).join("")}`)
    .join("");
  return [
    `{% assign mo_s = section.settings.motion_scroll %}`,
    roles.map((role) => `{% assign mo_${role} = "" %}`).join(""),
    `{% assign mo_img = "" %}{% assign mo_exit = false %}`,
    `{% case section.settings.motion_entrance %}${cases}{% endcase %}`,
    `{% if mo_s == "parallax" or mo_s == "zoom" %}{% assign mo_img = mo_s %}{% elsif mo_s == "fade-exit" %}{% assign mo_exit = true %}{% endif %}`,
    wordsPrefix(words),
    `{% assign mo_on = false %}{% if mo_head != blank or mo_img != blank or mo_exit %}{% assign mo_on = true %}{% endif %}`,
    `{% if mo_on %}<div ${CODE_MOTION_ATTR}="${CODE_MOTION_MARK}" class="mo">{% endif %}`,
  ].join("");
}

const SUFFIX = `{% if mo_on %}</div>{% endif %}`;

/** The scope is layout-neutral. */
export const MOTION_CSS_RULE = ".mo{display:contents}";

export type SectionMotionParts = { markup: string; css: string; settings: unknown[] };

/**
 * A section's markup and CSS with the motion marks resolved, and the settings
 * it gains. `on: false` (or a section with no mark, or `motion: false`)
 * removes every mark and motion-only rule and adds nothing.
 */
export function sectionMotionParts(spec: SectionMotionSpec | undefined, markup: string, css: string, on: boolean): SectionMotionParts {
  const roles = markedRoles(markup) as Set<string>;
  const added = on && spec !== false ? settings(roles, scrollsOf(spec, roles)) : [];
  if (!added.length) return { markup: resolveMarks(markup, false), css: resolveMotionCss(css, false), settings: [] };
  return {
    markup: `${prefix(markedWords(markup))}${resolveMarks(markup, true)}${SUFFIX}`,
    css: `${resolveMotionCss(css, true)}\n${MOTION_CSS_RULE}`,
    settings: added,
  };
}

// ---------------------------------------------------------------- theme levels

export const MOTION_LEVELS = ["calm", "refined", "cinematic"] as const;
export type MotionLevel = (typeof MOTION_LEVELS)[number];

/** What `defineTheme` needs to know of a placed section to give it a level's motion. */
export type MotionTarget = {
  /** The first body section of its page (the hero on the home). */
  first: boolean;
  /** It draws a photo or video (it has a `media` or `frame` mark). */
  media: boolean;
  /** The scroll effects it offers (its `motion_scroll` options). */
  scrolls: readonly MotionScrollEffect[];
  /** Its media spans the page (a full hero, a banner): `zoom` suits it. */
  fullBleed: boolean;
  /** A story or banner-like section with a photo: `parallax` suits it. */
  banner: boolean;
};

/**
 * A theme's motion level (`ThemeSpec.motionLevel`) as section settings:
 * - calm: everything rises, nothing moves on scroll;
 * - refined: photo sections reveal (curtain), others blur in; the first
 *   section enters with no reveal (it is on screen at load) and its photo
 *   drifts (parallax) when it can; banners and stories drift too;
 * - cinematic: refined, plus zoom on full-bleed photo sections and the hero's
 *   copy fading out as it leaves.
 * A value the section doesn't offer is left out (`none`).
 */
export const MOTION_LEVEL_RULES: Readonly<Record<MotionLevel, (target: MotionTarget) => { motion_entrance: MotionEntrance; motion_scroll: MotionScroll }>> = {
  calm: () => ({ motion_entrance: "rise", motion_scroll: "none" }),
  refined: (t) => ({
    motion_entrance: t.first ? "none" : t.media ? "reveal" : "blur",
    motion_scroll: (t.first || t.banner) && t.scrolls.includes("parallax") ? "parallax" : "none",
  }),
  cinematic: (t) => {
    const refined = MOTION_LEVEL_RULES.refined(t);
    if (t.first && t.scrolls.includes("fade-exit")) return { ...refined, motion_scroll: "fade-exit" };
    if (t.fullBleed && t.scrolls.includes("zoom")) return { ...refined, motion_scroll: "zoom" };
    return refined;
  },
};

/** A placed section's code as `defineTheme` sees it. */
type PlacedCode = { source: string; schema: { settings: readonly { id?: string; options?: readonly { value: string }[] }[] }; settings: Record<string, unknown> };

/** The scroll effects a composed section offers (its `motion_scroll` options). */
const offeredScrolls = (code: PlacedCode): MotionScrollEffect[] =>
  (code.schema.settings.find((def) => def.id === "motion_scroll")?.options ?? []).map((o) => o.value).filter((v): v is MotionScrollEffect => v !== "none");

/**
 * The level's settings for one placed body section (`first`: the first body
 * section of its page), or null when it takes none: it has no Motion settings,
 * or the theme wrote a motion setting itself (`home.ts` wins).
 */
export function levelSettings(level: MotionLevel, code: PlacedCode, first: boolean): { motion_entrance?: MotionEntrance; motion_scroll?: MotionScroll } | null {
  const ids = new Set(code.schema.settings.map((def) => def.id));
  if (!ids.has("motion_entrance") && !ids.has("motion_scroll")) return null;
  for (const id of SECTION_MOTION_IDS) if (code.settings[id] !== undefined && code.settings[id] !== "none") return null;
  const scrolls = offeredScrolls(code);
  const target: MotionTarget = {
    first,
    // A photo mark (not the prefix's assigns, which every motion section has).
    media: code.source.includes('data-reveal="{{ mo_media }}"') || code.source.includes(" data-sf-frame"),
    scrolls,
    fullBleed: scrolls.includes("zoom"),
    banner: !first && scrolls.includes("parallax"),
  };
  const rule = MOTION_LEVEL_RULES[level](target);
  return {
    ...(ids.has("motion_entrance") && { motion_entrance: rule.motion_entrance }),
    ...(ids.has("motion_scroll") && { motion_scroll: rule.motion_scroll }),
  };
}
