import { APPS } from "@workspace/apps";
import { APP_GLYPHS } from "@workspace/apps/glyphs";
import type { StoreAppKey } from "@workspace/lib/integrations";

/**
 * Brand mark and tile for every App Center app. Colours and the logo file
 * come from the app's manifest (`icon` in @workspace/apps, F-93); only the
 * SVG glyph lives here, since Simple Icons is a dashboard dependency. Marks
 * without a Simple Icons glyph use the company's own logo (`image`, from its
 * website or Wikimedia Commons); `icon` stays as the fallback shape.
 */
export type AppBrand = {
  icon: { path: string };
  bg: string;
  fg: string;
  dark?: boolean;
  /** The brand's own square logo in `public/app-logos`; shown instead of `icon` when set. */
  image?: string;
};

export const APP_BRANDS = Object.fromEntries(
  APPS.map((app) => [
    app.id,
    {
      icon: APP_GLYPHS[app.id],
      bg: app.icon.background,
      fg: app.icon.foreground,
      ...(app.icon.dark ? { dark: true } : {}),
      ...(app.icon.image ? { image: app.icon.image } : {}),
    } satisfies AppBrand,
  ]),
) as Record<StoreAppKey, AppBrand>;
