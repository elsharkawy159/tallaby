import { z } from "zod";
import { db, eq, storeDesignSystems } from "@workspace/db";
import { saveStoreDesignSystem } from "@workspace/lib/store-sites/server";
import { designSystemSchema, MOTION_INTENSITIES, PRODUCT_STAGE_RATIOS } from "@workspace/store-sections/config";
import { ARABIC_STORE_FONTS, STORE_FONTS } from "@workspace/store-sections/fonts";
import { AA_TEXT_CONTRAST, contrastRatio, derivePaletteFromPrimary, isValidHex, type DesignSystemColors } from "@workspace/store-sections/palette";
import { requireOwnedStore } from "../guards.server";
import { sameJson } from "../json.lib";
import { AgentError, type AgentContext, type AgentTool, type ConfirmLine, type Skill } from "../types";

/**
 * Design skill (spec §14.4, F-142j): read the theme, set colours from one
 * primary colour (the palette is derived in code, AA-checked), set fonts from
 * the fonts the storefront loads, and change the rest of the design system
 * (palette, type scale, layout, motion). Changes go to the DRAFT design system;
 * Publish stays the seller's (rule 12). Sections, templates and photos come
 * with the editor's Design agent (F-83 step 2). No styles or HTML from the
 * model (rules 9, 17): only hex colours, numbers in the schema's ranges and
 * names from fixed lists.
 */

// Arabic-capable fonts only: these are the shared (Arabic) fonts, a Latin-only font has no Arabic letters.
const FONT_NAMES = ARABIC_STORE_FONTS.map((font) => font.name) as [string, ...string[]];
// The English storefront may use any loaded font, Latin-only ones included.
const ALL_FONT_NAMES = STORE_FONTS.map((font) => font.name) as [string, ...string[]];

/** The plain schema under optional / default / catch wrappers: ranges are read from `designSystemSchema`, never copied. */
function core(schema: unknown): z.ZodType {
  let current = schema as { def?: { innerType?: unknown } };
  while (current?.def?.innerType) current = current.def.innerType as typeof current;
  return current as unknown as z.ZodType;
}
const typographyShape = designSystemSchema.shape.typography.unwrap().shape;
const spacingShape = designSystemSchema.shape.spacing.unwrap().shape;
const stageShape = (core(spacingShape.productStage) as unknown as z.ZodObject<{ fit: z.ZodType; padding: z.ZodType }>).shape;
const motionShape = designSystemSchema.shape.motion.unwrap().shape;

const hex = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "hex colour like #1f6feb")
  .transform((value) => value.toLowerCase());
const COLOR_KEYS = ["primary", "secondary", "background", "foreground", "muted", "border", "accent"] as const;

const getInput = z.object({}).strict();
const colorsInput = z
  .object({ primary: z.string().trim().regex(/^#?[0-9a-fA-F]{6}$/, "hex colour like #1f6feb") })
  .strict();
const fontsInput = z
  .object({ headingFont: z.enum(FONT_NAMES), bodyFont: z.enum(FONT_NAMES) })
  .strict();
const paletteInput = z
  .object({
    primary: hex.optional(),
    secondary: hex.optional(),
    background: hex.optional(),
    foreground: hex.optional(),
    muted: hex.optional(),
    border: hex.optional(),
    accent: hex.optional(),
  })
  .strict();
const typographyInput = z
  .object({
    baseFontSize: core(typographyShape.baseFontSize).optional(),
    scaleRatio: core(typographyShape.scaleRatio).optional(),
    headingFontEn: z.enum(ALL_FONT_NAMES).optional(),
    bodyFontEn: z.enum(ALL_FONT_NAMES).optional(),
  })
  .strict();
const layoutInput = z
  .object({
    borderRadius: core(spacingShape.borderRadius).optional(),
    containerMaxWidth: core(spacingShape.containerMaxWidth).optional(),
    sectionPaddingY: core(spacingShape.sectionPaddingY).optional(),
    productStage: z
      .object({
        ratio: z.enum(PRODUCT_STAGE_RATIOS).optional(),
        fit: core(stageShape.fit).optional(),
        background: hex.optional(),
        padding: core(stageShape.padding).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
const motionInput = z
  .object({
    reveal: z.boolean().optional(),
    hoverZoom: z.boolean().optional(),
    speed: core(motionShape.speed).optional(),
    intensity: z.enum(MOTION_INTENSITIES).optional(),
  })
  .strict();

type ColorsInput = z.infer<typeof colorsInput>;
type FontsInput = z.infer<typeof fontsInput>;
type PaletteInput = z.infer<typeof paletteInput>;
type TypographyInput = z.infer<typeof typographyInput>;
type LayoutInput = z.infer<typeof layoutInput>;
type MotionInput = z.infer<typeof motionInput>;

type DesignRow = {
  colors: DesignSystemColors;
  typography: Record<string, unknown>;
  spacing: Record<string, unknown>;
  /** Theme motion settings (0162); null = defaults. Kept as is on every save. */
  motion: Record<string, unknown> | null;
  version: number;
};

async function loadDesign(ctx: AgentContext, forWrite: boolean): Promise<DesignRow> {
  await requireOwnedStore(ctx, { forWrite });
  const [row] = await db
    .select({
      colors: storeDesignSystems.colors,
      typography: storeDesignSystems.typography,
      spacing: storeDesignSystems.spacing,
      motion: storeDesignSystems.motion,
      version: storeDesignSystems.version,
    })
    .from(storeDesignSystems)
    .where(eq(storeDesignSystems.storeId, ctx.storeId))
    .limit(1);
  return {
    colors: (row?.colors ?? {}) as DesignSystemColors,
    typography: (row?.typography ?? {}) as Record<string, unknown>,
    spacing: (row?.spacing ?? {}) as Record<string, unknown>,
    motion: (row?.motion ?? null) as Record<string, unknown> | null,
    version: row?.version ?? 0,
  };
}

function palette(primary: string, base: DesignSystemColors) {
  const hexValue = primary.startsWith("#") ? primary : `#${primary}`;
  if (!isValidHex(hexValue)) throw new AgentError("invalid_input", "Not a colour.");
  return derivePaletteFromPrimary(hexValue, base);
}

type DesignPatch = Partial<Pick<DesignRow, "colors" | "typography" | "spacing" | "motion">>;

/** The whole design system with one part changed (saveStoreDesignSystem replaces every field). */
function merged(current: DesignRow, patch: DesignPatch) {
  const motion = patch.motion ?? current.motion;
  return {
    colors: patch.colors ?? current.colors,
    typography: patch.typography ?? current.typography,
    spacing: patch.spacing ?? current.spacing,
    ...(motion && Object.keys(motion).length > 0 && { motion }),
  };
}

/** Saves the merged design system; a stale version surfaces as `tool_failed` with reason `version_conflict`. */
async function save(ctx: AgentContext, current: DesignRow, patch: DesignPatch) {
  const next = merged(current, patch);
  // The stored schema drops unknown values silently; refuse them here instead.
  if (!designSystemSchema.safeParse(next).success) throw new AgentError("invalid_input", "The design values are not valid.");
  const result = await saveStoreDesignSystem(ctx.sellerId, ctx.storeId, next, current.version);
  if (!result.success) {
    if (result.error === "not_found") throw new AgentError("not_found");
    if (result.error === "store_read_only") throw new AgentError("store_read_only");
    throw new AgentError("tool_failed", `Design change refused: ${result.error}.`, { reason: result.error });
  }
  return result.data.version;
}

const DESIGN_GROUPS = ["colors", "typography", "spacing", "motion"] as const;
/** One changed value. A key left out of `before` or `after` was not set there. */
type SavedChange = { group: (typeof DESIGN_GROUPS)[number]; key: string; before?: unknown; after?: unknown };

/** Kept with the change: each value it changed, old and new. */
function undoOf(current: DesignRow, patch: DesignPatch): Record<string, unknown> {
  const changes: SavedChange[] = [];
  for (const group of DESIGN_GROUPS) {
    if (!patch[group]) continue;
    const before = (current[group] ?? {}) as Record<string, unknown>;
    const after = patch[group] as Record<string, unknown>;
    for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
      if (sameJson(before[key], after[key])) continue;
      changes.push({ group, key, ...(before[key] !== undefined && { before: before[key] }), ...(after[key] !== undefined && { after: after[key] }) });
    }
  }
  return { changes };
}

/**
 * Puts back only the values this change made, so two changes can be undone in
 * any order. One of them edited since: nothing is touched.
 */
async function undoDesign(ctx: AgentContext, saved: Record<string, unknown>) {
  const changes = (saved.changes ?? []) as SavedChange[];
  const current = await loadDesign(ctx, true);
  const patch: Partial<Record<SavedChange["group"], Record<string, unknown>>> = {};
  for (const { group, key, before, after } of changes) {
    const values = (patch[group] ??= { ...(current[group] as Record<string, unknown> | null) });
    if (!sameJson(values[key], after)) throw new AgentError("changed_since", "The design was changed after this.");
    if (before === undefined) delete values[key];
    else values[key] = before;
  }
  const version = await save(ctx, current, patch as DesignPatch);
  return { data: { version } };
}

const show = (value: unknown): string => (value === undefined || value === null ? "-" : String(value));

type Change = { group: string; field: string; before: unknown; after: unknown };

/** Only the keys that really change, so the card never lists a no-op. */
function diffLines(changes: Change[]): ConfirmLine[] {
  return changes
    .filter((c) => c.before !== c.after)
    .map((c) => ({ key: `agent.card.design.change.${c.group}.${c.field}`, params: { before: show(c.before), after: show(c.after) } }));
}

/** Applies the keys given in `input` to `base`; returns the new object and what changed. */
function applyKeys(group: string, base: Record<string, unknown>, input: Record<string, unknown>, changes: Change[]): Record<string, unknown> {
  const next = { ...base };
  for (const [field, value] of Object.entries(input)) {
    if (value === undefined) continue;
    changes.push({ group, field, before: base[field], after: value });
    next[field] = value;
  }
  return next;
}

function nonEmpty(input: Record<string, unknown>) {
  if (Object.values(input).every((value) => value === undefined)) throw new AgentError("invalid_input", "Nothing to change.");
}

type Plan = { patch: DesignPatch; changes: Change[] };

export function designSkill(): Skill {
  const getDesign: AgentTool<z.infer<typeof getInput>> = {
    name: "get_design_system",
    skill: "design",
    description: "The store's draft design system: colours, fonts and type scale, radius and layout, product stage, motion.",
    input: getInput,
    kind: "read",
    credits: 0,
    run: async (ctx) => {
      const d = await loadDesign(ctx, false);
      return {
        data: {
          colors: d.colors,
          typography: d.typography,
          spacing: d.spacing,
          productStage: d.spacing.productStage ?? null,
          motion: d.motion,
          borderRadius: d.spacing.borderRadius ?? null,
        },
      };
    },
  };

  /** One write tool per design part: previews before → after per changed key, saves the merge. */
  function patchTool<I extends Record<string, unknown>>(options: {
    name: string;
    description: string;
    input: z.ZodType<I>;
    title: string;
    plan: (current: DesignRow, input: I) => Plan;
    /** Extra card lines that make the card high risk (e.g. unreadable text). */
    warn?: (current: DesignRow, patch: DesignPatch) => ConfirmLine[];
  }): AgentTool<I> {
    return {
      name: options.name,
      skill: "design",
      description: options.description,
      input: options.input,
      kind: "write",
      credits: 1,
      // The draft only. Single colours can make text unreadable (`warn`): the seller sees the card first.
      autonomy: options.warn ? () => "ask" : () => "auto",
      undo: undoDesign,
      preview: async (ctx, input) => {
        nonEmpty(input);
        const current = await loadDesign(ctx, false);
        const { changes, patch } = options.plan(current, input);
        const warnings = options.warn?.(current, patch) ?? [];
        return {
          title: options.title,
          lines: [...warnings, ...diffLines(changes), { key: "agent.card.design.draftOnly" }],
          risk: warnings.length ? "high" : "low",
        };
      },
      run: async (ctx, input) => {
        nonEmpty(input);
        const current = await loadDesign(ctx, true);
        const { patch, changes } = options.plan(current, input);
        const version = await save(ctx, current, patch);
        return { data: { version }, undo: undoOf(current, patch), resultRef: { changed: changes.filter((c) => c.before !== c.after).map((c) => `${c.group}.${c.field}`) } };
      },
    };
  }

  const setPalette = patchTool<PaletteInput>({
    name: "set_palette",
    description: "Set single colours (hex): primary, secondary, background, foreground, muted, border, accent. Only the given ones change. Prefer set_brand_colors to make a matching palette from one colour.",
    input: paletteInput as z.ZodType<PaletteInput>,
    title: "agent.card.design.palette.title",
    warn: (current, patch) => {
      // Text on the page: the one pair the model can break (the ink on a button is picked in code).
      const colors = { ...current.colors, ...patch.colors } as Record<string, string | undefined>;
      const { foreground, background } = colors;
      if (!isValidHex(foreground) || !isValidHex(background)) return [];
      const ratio = contrastRatio(foreground, background);
      return ratio < AA_TEXT_CONTRAST
        ? [{ key: "agent.card.design.lowContrast", params: { foreground, background, ratio: ratio.toFixed(1), min: String(AA_TEXT_CONTRAST) } }]
        : [];
    },
    plan: (current, input) => {
      const changes: Change[] = [];
      const colors = applyKeys("colors", current.colors as Record<string, unknown>, input, changes) as DesignSystemColors;
      return { patch: { colors }, changes };
    },
  });

  const setTypography = patchTool<TypographyInput>({
    name: "set_typography",
    description: `Set the base font size (px), the heading scale ratio and the English storefront's fonts. Allowed fonts: ${ALL_FONT_NAMES.join(", ")}. Arabic fonts: set_store_fonts.`,
    input: typographyInput as z.ZodType<TypographyInput>,
    title: "agent.card.design.typography.title",
    plan: (current, input) => {
      const changes: Change[] = [];
      return { patch: { typography: applyKeys("typography", current.typography, input, changes) }, changes };
    },
  });

  const setLayout = patchTool<LayoutInput>({
    name: "set_layout",
    description: "Set the corner radius, page width, section spacing and the product photo frame (ratio, fit, background, padding).",
    input: layoutInput as z.ZodType<LayoutInput>,
    title: "agent.card.design.layout.title",
    plan: (current, input) => {
      const changes: Change[] = [];
      const { productStage, ...rest } = input;
      let spacing = applyKeys("layout", current.spacing, rest, changes);
      if (productStage) {
        const stage = applyKeys("productStage", (current.spacing.productStage ?? {}) as Record<string, unknown>, productStage, changes);
        spacing = { ...spacing, productStage: stage };
      }
      return { patch: { spacing }, changes };
    },
  });

  const setMotion = patchTool<MotionInput>({
    name: "set_motion",
    description: "Set the site's animations: reveal on scroll (on/off), hover zoom (on/off), speed and intensity (subtle, normal, expressive).",
    input: motionInput as z.ZodType<MotionInput>,
    title: "agent.card.design.motion.title",
    plan: (current, input) => {
      const changes: Change[] = [];
      const motion = applyKeys("motion", current.motion ?? {}, input, changes);
      // The editor stores nothing for "normal".
      if (motion.intensity === "normal") delete motion.intensity;
      return { patch: { motion }, changes };
    },
  });

  const setColors: AgentTool<ColorsInput> = {
    name: "set_brand_colors",
    skill: "design",
    description: "Set the store's main colour (hex). The other colours are made from it in code and checked for contrast.",
    input: colorsInput,
    kind: "write",
    credits: 1,
    autonomy: () => "auto",
    undo: undoDesign,
    preview: async (ctx, input) => {
      const current = await loadDesign(ctx, false);
      const derived = palette(input.primary, current.colors);
      return {
        title: "agent.card.design.colors.title",
        params: { primary: derived.colors.primary ?? input.primary },
        lines: [
          { key: "agent.card.design.colors.palette", params: { secondary: derived.colors.secondary ?? "", accent: derived.colors.accent ?? "" } },
          ...derived.notes.map((note) => ({ key: `agent.card.design.colors.note.${note}` })),
          { key: "agent.card.design.draftOnly" },
        ],
        risk: "low",
      };
    },
    run: async (ctx, input) => {
      const current = await loadDesign(ctx, true);
      const derived = palette(input.primary, current.colors);
      const version = await save(ctx, current, { colors: derived.colors });
      return { data: { colors: derived.colors, version }, undo: undoOf(current, { colors: derived.colors }), resultRef: { primary: derived.colors.primary, previous: current.colors.primary ?? null } };
    },
  };

  const setFonts: AgentTool<FontsInput> = {
    name: "set_store_fonts",
    skill: "design",
    description: `Set heading and body fonts. Allowed: ${FONT_NAMES.join(", ")}.`,
    input: fontsInput,
    kind: "write",
    credits: 1,
    autonomy: () => "auto",
    undo: undoDesign,
    preview: async (_ctx, input) => ({
      title: "agent.card.design.fonts.title",
      params: { heading: input.headingFont, body: input.bodyFont },
      lines: [{ key: "agent.card.design.draftOnly" }],
      risk: "low",
    }),
    run: async (ctx, input) => {
      const current = await loadDesign(ctx, true);
      const patch: DesignPatch = { typography: { ...current.typography, headingFont: input.headingFont, bodyFont: input.bodyFont } };
      const version = await save(ctx, current, patch);
      return { data: { version }, undo: undoOf(current, patch), resultRef: { headingFont: input.headingFont, bodyFont: input.bodyFont } };
    },
  };

  return {
    id: "design",
    summary: "The look of the website: colours, fonts, spacing, corners, product photo frame, animations.",
    pages: ["/stores/[storeId]/editor", "/stores/[storeId]/website/design", "/stores/[storeId]/templates"],
    rules: DESIGN_RULES,
    tools: [getDesign, setColors, setFonts, setPalette, setTypography, setLayout, setMotion],
  };
}

const DESIGN_RULES = `Skill: design. You change the look of one store's website.
- Colours: pass one main colour as a hex code; the code builds the rest of the palette.
- set_palette: single colours as hex, only when the seller names them; a text colour too close to the background is warned on the card.
- Fonts: only the allowed font names. set_store_fonts is for Arabic and shared fonts.
- set_typography: base font size, scale ratio and the English fonts.
- set_layout: radius, page width, section spacing and the product photo frame.
- set_motion: reveal on scroll, hover zoom, speed and intensity.
- Read get_design_system first when the seller asks for "a bit more" or "less" of something.
- Changes go to the draft; the seller publishes when ready.
- Writes are proposals: the seller sees a card and confirms.`;
