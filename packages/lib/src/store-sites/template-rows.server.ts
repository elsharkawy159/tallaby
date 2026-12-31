/**
 * Storefront templates come from the codebase only (owner, 2026-10-27): the
 * code catalog (`CODE_TEMPLATES` in @workspace/store-sections/templates) is
 * the single source, so templates are edited and improved in code and ship
 * with a deploy. The `templates`, `template_versions` and `library_sections`
 * tables were dropped (0109). This module keeps the names the rest of the
 * app calls (the default template a new store starts from, a template's
 * meta, the public preview).
 *
 * Kept apart from templates.server.ts so the store scaffold
 * (stores/starter-site.server.ts) can use it without an import cycle;
 * templates.server.ts re-exports it. Server-only. Templates are global
 * platform data, so nothing here is scoped to a seller. The `q` parameters
 * stay for callers that pass a transaction; nothing here reads the database.
 */
import type { db } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { validateSiteConfig, type SiteConfig } from "@workspace/store-sections";
import {
  CLASSIC_KEY,
  CODE_TEMPLATES,
  classicConfigWithEdition,
  DEFAULT_TEMPLATE,
  editionOnLook,
  getEdition,
  getCodeTemplate,
  getStoredTemplate,
  templateMeta,
  templateWithEdition,
  themeFilesConfig,
  type TemplateDefinition,
  type TemplateMeta,
} from "@workspace/store-sections/templates";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

const TEMPLATE_KEY_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;

export type DbTemplate = { key: string; config: SiteConfig; meta: TemplateMeta };

/** Validated configs by key (null: the code template does not validate). Built once per server instance. */
const CONFIGS = new Map<string, SiteConfig | null>();

/**
 * The niche id of the edition a request may get on a template (niche
 * editions, ROADMAP F-90): the niche exists, the template is edition-ready
 * and the niche's pack is approved on it. Null for anything else, so a
 * made-up value from a client never reaches a cache key or a build.
 */
export function templateEditionId(key: string, editionId: unknown): string | null {
  return editionOnLook(key, editionId)?.niche ?? null;
}

/**
 * A code template's validated config, as a fresh copy (callers may change
 * it). Null for an unknown key or a config that does not validate: a broken
 * template is never offered and a new store never fails over one. With
 * `editionId` it is the look built with that niche's edition, and null when
 * the template does not offer the edition or the pack does not build on it
 * (a caller that falls back to the template's own content asks again
 * without it).
 */
export function codeTemplateConfig(key: string, editionId?: string | null): SiteConfig | null {
  if (typeof key !== "string" || !TEMPLATE_KEY_RE.test(key)) return null;
  const edition = editionId ? templateEditionId(key, editionId) : null;
  if (editionId && !edition) return null;
  // Only checked niche ids get here, so the map cannot grow past templates × editions.
  const id = edition ? `${key}@${edition}` : key;
  if (!CONFIGS.has(id)) {
    let parsed: ReturnType<typeof validateSiteConfig> | null = null;
    if (edition) {
      try {
        const built = templateWithEdition(key, edition);
        parsed = built ? validateSiteConfig(built.config()) : null;
      } catch {
        // A pack whose copy or links a look's sections do not hold throws when a page is built.
        parsed = null;
      }
    } else {
      const template = getCodeTemplate(key);
      parsed = template ? validateSiteConfig(template.config()) : null;
    }
    CONFIGS.set(id, parsed?.success ? parsed.data : null);
  }
  const config = CONFIGS.get(id);
  return config ? structuredClone(config) : null;
}

/**
 * The config of the theme a store already uses, by its saved key: also one
 * that left the gallery (`getStoredTemplate`). For reading what the store's own
 * parts came from, never for a gallery, a preview or an install.
 */
export function storedTemplateConfig(key: string): SiteConfig | null {
  const offered = codeTemplateConfig(key);
  if (offered) return offered;
  const template = getStoredTemplate(key);
  if (!template) return null;
  const id = `${key}@retired`;
  if (!CONFIGS.has(id)) {
    const parsed = validateSiteConfig(template.config());
    CONFIGS.set(id, parsed.success ? parsed.data : null);
  }
  const config = CONFIGS.get(id);
  return config ? structuredClone(config) : null;
}

/**
 * The template as a theme of files (F-148). Same rules as `codeTemplateConfig`. Only for the `theme_files`
 * switch: the caller reads it.
 */
export function themeTemplateConfig(key: string, editionId?: string | null): SiteConfig | null {
  const base = codeTemplateConfig(key, editionId);
  return base && asThemeFiles(key, base);
}

/** A template's site (with a niche's content or without) as a theme of files; null when it can't be one, or doesn't validate: the caller then uses the site as it is. */
export function asThemeFiles(key: string, base: SiteConfig): SiteConfig | null {
  let config: SiteConfig;
  try {
    config = themeFilesConfig(key, base);
  } catch (error) {
    logServerError("publish", "a template can't be theme files", { key, issue: error instanceof Error ? error.message : String(error) });
    return null;
  }
  const parsed = validateSiteConfig(config);
  if (!parsed.success) logServerError("publish", "theme files do not validate", { key, issue: parsed.issues[0]?.message });
  return parsed.success ? parsed.data : null;
}

/** Every offered template: the default first, then by `sortOrder`. */
export function offeredTemplates(): TemplateDefinition[] {
  return [...CODE_TEMPLATES].sort((a, b) => Number(!!b.isDefault) - Number(!!a.isDefault) || a.sortOrder - b.sortOrder);
}

/**
 * The default template (`DEFAULT_TEMPLATE`, Tallaby Classic) with its config and meta. Null when its config does not validate.
 *
 * With `nicheId` (the store's niche, read by the server from the store row,
 * never from a client) and a pack for that niche, Classic gets the pack's
 * hero, photos and trade lines (ROADMAP F-139, `classicConfigWithEdition`);
 * its design stays Classic's. No pack, an unknown niche, or a pack that does
 * not fit or validate gives plain Classic.
 */
export async function loadDefaultTemplate(_q?: Queryable, nicheId?: string | null): Promise<DbTemplate | null> {
  const config = codeTemplateConfig(DEFAULT_TEMPLATE.key);
  if (!config) return null;
  const result = { key: DEFAULT_TEMPLATE.key, config, meta: templateMeta(DEFAULT_TEMPLATE) };
  const edition = DEFAULT_TEMPLATE.key === CLASSIC_KEY ? getEdition(nicheId) : undefined;
  if (!edition) return result;
  try {
    const parsed = validateSiteConfig(classicConfigWithEdition(config, edition));
    if (parsed.success) return { ...result, config: parsed.data };
    logServerError("publish", "default template with niche content is invalid", { niche: edition.niche });
  } catch (error) {
    // A Classic change that moved one of the pack's slots: plain Classic, never a failed store.
    logServerError("publish", "default template with niche content failed", { niche: edition.niche }, error);
  }
  return result;
}

/**
 * A template's meta (page names, demo catalog, swatches). Null for an unknown
 * key. With an edition the template offers, the demo catalog is the
 * edition's; any other `editionId` gives the template's own.
 */
export async function getTemplateMeta(key: string, _q?: Queryable, editionId?: string | null): Promise<TemplateMeta | null> {
  if (typeof key !== "string" || !TEMPLATE_KEY_RE.test(key)) return null;
  // The edition's demo only with a config that builds, so the catalog always matches the pages shown.
  const built = editionId && codeTemplateConfig(key, editionId) ? templateWithEdition(key, editionId) : undefined;
  const template = built ?? getCodeTemplate(key);
  return template ? templateMeta(template) : null;
}

/**
 * A template's config and meta with no store involved (the tallaby.com
 * gallery preview). Null for an unknown key or a broken config. With
 * `editionId` it is the look with that niche's edition (`edition` names
 * it); an edition the template does not offer, or one that does not build,
 * gives the template's own content (`edition: null`).
 */
export async function getPublicTemplate(
  key: string,
  _q?: Queryable,
  editionId?: string | null,
): Promise<{ config: SiteConfig; meta: TemplateMeta; edition: string | null } | null> {
  const edition = templateEditionId(key, editionId);
  const withEdition = edition ? codeTemplateConfig(key, edition) : null;
  const built = withEdition ? templateWithEdition(key, edition) : undefined;
  if (withEdition && built) return { config: withEdition, meta: templateMeta(built), edition };
  const config = codeTemplateConfig(key);
  const template = config ? getCodeTemplate(key) : undefined;
  return config && template ? { config, meta: templateMeta(template), edition: null } : null;
}
