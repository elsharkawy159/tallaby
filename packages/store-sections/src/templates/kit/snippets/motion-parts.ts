/**
 * Motion marks in kit markup (F-148a, `../section-motion.ts`), as build-time
 * placeholders. A section writes `MO.head` inside a heading's tag, `moWords("s.heading")`
 * as the heading's text, `moCss(rule)` in its stylesheet, and so on;
 * `composeSection` turns each into Liquid that prints its attribute only when
 * the section's Motion settings ask for it, or removes it when the section
 * composes without motion (Tallaby Classic, `sectionMotion: false`), so that
 * build is byte for byte what it was. A section with no mark gets no Motion
 * settings.
 *
 * Roles:
 * - `head`: a heading; `text`: a line or paragraph; `media`: the box around a
 *   photo or video; `item`: a card, tile or list row (they enter in turn,
 *   the runtime staggers what enters together).
 * - `frame` + `scroll`: a photo box (`data-sf-frame`) and the `<img>` that
 *   drifts or zooms in it (`data-sf-scroll="parallax|zoom"`); the `<img>` must
 *   be the frame's direct child (the scroll engine's fallback reads its parent).
 * - `copy` + `track`: the copy that fades as its section leaves the screen
 *   (`data-sf-scroll="fade-exit"`) and the element whose pass it follows
 *   (`data-sf-track`, normally the section's own tag).
 */

/** Opens and closes an attribute mark (`\u0001head\u0001`) or a words mark (`\u0001w:s.heading\u0001`). */
export const MO_MARK = "\u0001";
/** Opens and closes a motion-only stylesheet rule. */
export const MO_CSS = "\u0002";

export const MOTION_ROLES = ["head", "text", "media", "item", "frame", "scroll", "copy", "track"] as const;
export type MotionRole = (typeof MOTION_ROLES)[number];

/** The attribute marks, written inside an opening tag right after its last attribute: `<h2 class="x"${MO.head}>`. */
export const MO: Readonly<Record<MotionRole, string>> = Object.fromEntries(MOTION_ROLES.map((role) => [role, `${MO_MARK}${role}${MO_MARK}`])) as Record<MotionRole, string>;

/**
 * A heading's text that rises word by word when the entrance is `words`: `s.<id>`, a section setting (the kit's
 * `s` is `section.settings`). The words are split once, in the motion prefix (`wordsPrefix`), so a heading
 * printed in several layouts costs one short mark each.
 */
export const moWords = (expr: string): string => {
  if (!/^s\.[a-z0-9_]+$/.test(expr)) throw new Error(`moWords: "${expr}" is not a section setting (s.<id>)`);
  return `${MO_MARK}w:${expr}${MO_MARK}`;
};

/** A stylesheet rule that ships only with motion (the load-time keyframes off inside `.mo`). Put its leading newline inside. */
export const moCss = (rule: string): string => `${MO_CSS}${rule}${MO_CSS}`;

/** At most this many words rise one by one (`MOTION_V2.words.maxWords`); a longer heading shows whole. */
export const MO_MAX_WORDS = 24;
/** The last stagger step of a word (`MOTION_V2.words.maxSteps - 1`, `wordStep`). */
export const MO_LAST_WORD_STEP = 11;

const REVEAL_ROLES = new Set<MotionRole>(["head", "text", "media", "item"]);

/** The Liquid an attribute mark becomes (it prints nothing while motion is off). */
export function expandRole(role: MotionRole): string {
  if (REVEAL_ROLES.has(role)) return `{% if mo_${role} != blank %} data-reveal="{{ mo_${role} }}"{% endif %}`;
  if (role === "frame") return `{% if mo_img != blank %} data-sf-frame{% endif %}`;
  if (role === "scroll") return `{% if mo_img != blank %} data-sf-scroll="{{ mo_img }}"{% endif %}`;
  if (role === "copy") return `{% if mo_exit %} data-sf-scroll="fade-exit"{% endif %}`;
  return `{% if mo_exit %} data-sf-track{% endif %}`;
}

const wordsVar = (expr: string) => `mo_w_${expr.slice(2)}`;

/**
 * Liquid for the motion prefix: each words-marked setting split once into `mo_w_<id>`, one `<span data-w>` per
 * word (on spaces only, never letters; each word escaped), only with the `words` entrance and at most
 * `MO_MAX_WORDS` words; else empty, and the mark prints the text as is.
 */
export function wordsPrefix(exprs: Iterable<string>): string {
  return [...exprs]
    .map((expr) => {
      const v = wordsVar(expr);
      return (
        `{% assign ${v} = "" %}{% if mo_head == "words" %}{% assign mo_ws = section.settings.${expr.slice(2)} | split: " " %}{% if mo_ws.size <= ${MO_MAX_WORDS} %}` +
        `{% capture ${v} %}{% for mo_w in mo_ws %}<span data-w style="--i:{{ forloop.index0 | at_most: ${MO_LAST_WORD_STEP} }}">{{ mo_w }}</span>{% unless forloop.last %} {% endunless %}{% endfor %}{% endcapture %}{% endif %}{% endif %}`
      );
    })
    .join("");
}

/** The Liquid a words mark becomes: the split words (already escaped) when there are any, else the text as is. */
export const expandWords = (expr: string): string => `{% if ${wordsVar(expr)} != "" %}{{ ${wordsVar(expr)} | raw }}{% else %}{{ ${expr} }}{% endif %}`;

const MARK_PATTERN = new RegExp(`${MO_MARK}(w:[a-z0-9_.]+|${MOTION_ROLES.join("|")})${MO_MARK}`, "g");
const CSS_PATTERN = new RegExp(`${MO_CSS}([^${MO_CSS}]*)${MO_CSS}`, "g");

/** The settings a markup marks for words (`s.heading`). */
export const markedWords = (markup: string): Set<string> => new Set([...markup.matchAll(MARK_PATTERN)].flatMap((m) => (m[1]!.startsWith("w:") ? [m[1]!.slice(2)] : [])));

/** The roles a markup marks (words count as `words`). */
export function markedRoles(markup: string): Set<MotionRole | "words"> {
  const roles = new Set<MotionRole | "words">();
  for (const m of markup.matchAll(MARK_PATTERN)) roles.add(m[1]!.startsWith("w:") ? "words" : (m[1] as MotionRole));
  return roles;
}

/** The markup with every mark turned into its Liquid (`on`) or removed (motion off: the build as it was). */
export function resolveMarks(markup: string, on: boolean): string {
  return markup.replace(MARK_PATTERN, (_all, mark: string) => {
    if (mark.startsWith("w:")) return on ? expandWords(mark.slice(2)) : `{{ ${mark.slice(2)} }}`;
    return on ? expandRole(mark as MotionRole) : "";
  });
}

/** The stylesheet with its motion-only rules kept (`on`) or removed. */
export const resolveMotionCss = (css: string, on: boolean): string => css.replace(CSS_PATTERN, (_all, rule: string) => (on ? rule : ""));

/** True while a string still holds a placeholder (a bug: every one must be resolved before a file is joined). */
export const hasMotionPlaceholder = (text: string): boolean => text.includes(MO_MARK) || text.includes(MO_CSS);
