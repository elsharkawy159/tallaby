/**
 * Public and editor renderer (PLAN.md P4-02, P5-01). No hooks and no editor
 * imports, so the storefront renders it as a server component.
 */
import type { PageContent, SectionInstance, SiteLocale } from "../config/schema";
import { flushHeaderOnMobile } from "../config/header";
import { resolveSectionForLocale } from "../core/locale";
import { languageOf } from "../core/language";
import { applyMigrations, resolveSectionProps, type SectionRegistry } from "../core/registry";
import { SITE_ROOT_CLASS, SITE_THEME_INIT_SCRIPT, designSystemToCss, siteDarkCss, type ThemeInput } from "../core/theme";
import { IMAGE_SIZES, imageLoading, imageSource, type RenderContext } from "../core/types";
import { MOTION_CSS } from "../elements/motion";
import { resolveAnimation } from "@workspace/motion/presets";
import { shellLayout } from "../elements/shell";
import { collectPageCss, escapeStyleBlock, normalizeSectionStyle, type StyleCssMode } from "../elements/style";

export function SectionRenderer({
  instance,
  registry,
  ctx,
  defaultLocale = "ar",
  aboveFold = false,
}: {
  instance: SectionInstance;
  registry: SectionRegistry;
  ctx: RenderContext;
  defaultLocale?: SiteLocale;
  /**
   * The page's first section (pass `index === 0` in the page's section
   * order): its images load eagerly with high priority and it never reveals,
   * so the first screen paints without waiting for script (LCP).
   */
  aboveFold?: boolean;
}) {
  const definition = registry.get(instance.sectionId);
  // Unknown or retired sections are skipped, never an error page.
  if (!definition) return null;
  const migrated = applyMigrations(instance, definition);
  const localizedInstance = resolveSectionForLocale(migrated, languageOf(ctx), defaultLocale);
  const props = resolveSectionProps(definition, localizedInstance.props);
  const Component = definition.Component;
  const shellStyle = normalizeSectionStyle(instance.style).shell;
  // The section's Animation (docs/section-rules.md §6.6): "none" turns its reveal off, Inherit takes
  // the site default, a preset is played by every reveal in the section.
  const preset = ctx.reveal ? resolveAnimation(shellStyle?.animation, { animationDefault: ctx.revealDefault }) : null;
  const revealCtx: RenderContext = !ctx.reveal ? ctx : preset ? { ...ctx, revealPreset: preset } : { ...ctx, reveal: false };
  // The first section never hides behind a reveal (opacity 0 until the motion script runs).
  const firstCtx: RenderContext = aboveFold
    ? { ...revealCtx, aboveFold: true, reveal: false }
    : revealCtx.aboveFold
      ? { ...revealCtx, aboveFold: false }
      : revealCtx;
  const shell = shellLayout(shellStyle, (src) => ctx.imageUrl(src));
  // Motion v2 Scroll effect (public pages only; fade-exit only on the page's first section): a
  // background photo takes parallax and zoom itself, else the tree's main photo does (scroll-plan.ts).
  // `horizontal` pins the section, which a background photo's wrapper (it clips) would stop: not drawn there.
  const scrollEffect =
    ctx.mode === "edit" || (shellStyle?.scrollEffect === "fade-exit" && !aboveFold) || (shellStyle?.scrollEffect === "horizontal" && shell?.bgImage)
      ? undefined
      : shellStyle?.scrollEffect;
  const backgroundScroll = shell?.bgImage && (scrollEffect === "parallax" || scrollEffect === "zoom") ? scrollEffect : undefined;
  const sectionCtx: RenderContext = scrollEffect && !backgroundScroll ? { ...firstCtx, sectionScroll: scrollEffect } : firstCtx;
  const content = <Component instance={localizedInstance} props={props} ctx={sectionCtx} />;
  // No shell: the wrapper renders exactly as before the shell existed (P4B-05).
  if (!shell) {
    return (
      <div data-section-id={instance.id} data-section-type={instance.sectionId}>
        {content}
      </div>
    );
  }
  return (
    <div data-section-id={instance.id} data-section-type={instance.sectionId} {...shell.outer} {...(backgroundScroll && { "data-sf-frame": "" })}>
      {shell.bgImage && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- shared by both apps; no next/image here */}
          <img {...imageSource(ctx, shell.bgImage, IMAGE_SIZES.full)} {...(backgroundScroll && { "data-sf-scroll": backgroundScroll })} alt="" aria-hidden className="pointer-events-none absolute inset-0 -z-10 size-full object-cover" {...imageLoading(aboveFold)} decoding="async" />
          {shell.overlay > 0 && <div aria-hidden className="absolute inset-0 -z-10" style={{ background: `rgb(0 0 0 / ${shell.overlay}%)` }} />}
        </>
      )}
      {shell.inner ? <div style={shell.inner}>{content}</div> : content}
    </div>
  );
}

export function PageRenderer({
  content,
  header,
  footer,
  registry,
  ctx,
  defaultLocale = "ar",
}: {
  content: PageContent;
  header?: SectionInstance | null;
  footer?: SectionInstance | null;
  registry: SectionRegistry;
  ctx: RenderContext;
  defaultLocale?: SiteLocale;
}) {
  // The header and footer never reveal (docs/section-rules.md §6.4).
  const chromeCtx = ctx.reveal ? { ...ctx, reveal: false } : ctx;
  return (
    <>
      {header && <SectionRenderer instance={flushHeaderOnMobile(header)} registry={registry} ctx={chromeCtx} defaultLocale={defaultLocale} />}
      <main className="flex-1">
        {content.sections.map((instance, index) => (
          <SectionRenderer key={instance.id} instance={instance} registry={registry} ctx={ctx} defaultLocale={defaultLocale} aboveFold={index === 0} />
        ))}
      </main>
      {footer && <SectionRenderer instance={footer} registry={registry} ctx={chromeCtx} defaultLocale={defaultLocale} />}
    </>
  );
}

/**
 * Scoped theme tokens for a site root carrying `SITE_ROOT_CLASS`, plus the
 * fixed motion CSS (`elements/motion.ts`). `dark`: the site offers the theme
 * toggle, so the dark tokens and the script that restores a visitor's choice
 * come too (render it as a direct child of the root).
 */
export function SiteTheme({
  designSystem,
  dark = false,
  locale,
}: {
  designSystem: ThemeInput | null | undefined;
  dark?: boolean;
  /** The page's language: "en" uses the English fonts when set. */
  locale?: string;
}) {
  const css = [designSystemToCss(designSystem, undefined, { locale }), dark ? siteDarkCss() : "", MOTION_CSS].filter(Boolean).join("\n");
  return (
    <>
      <style data-site-theme dangerouslySetInnerHTML={{ __html: css.replace(/</g, "\\3c ") }} />
      {dark && <script dangerouslySetInnerHTML={{ __html: SITE_THEME_INIT_SCRIPT }} />}
    </>
  );
}

/**
 * Section, part and element styles of one page (P4B-01), as one scoped block.
 * Render it inside the site root, after `SiteTheme`, with the header and
 * footer included.
 */
export function PageStyles({
  sections,
  mode = "public",
  extraCss,
}: {
  sections: readonly (SectionInstance | null | undefined)[];
  mode?: StyleCssMode;
  /** Already-scoped seller CSS (F-101, `codePageCss` from `@workspace/store-sections/code-render`), after the page's own. */
  extraCss?: string;
}) {
  const css = collectPageCss(sections, mode) + (extraCss ?? "");
  if (!css) return null;
  return <style data-page-styles dangerouslySetInnerHTML={{ __html: escapeStyleBlock(css) }} />;
}

export { SITE_ROOT_CLASS };
