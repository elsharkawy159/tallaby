/**
 * Small constants the storefront's client components share with the renderer.
 * Its own entry (`@workspace/store-sections/chrome-constants`) with no other
 * code behind it: importing them from `./render` sent the whole section and
 * design library to every shopper.
 */
export { SITE_ROOT_CLASS } from "./site-root";

/** localStorage key of the visitor's light or dark choice. */
export const SITE_THEME_KEY = "sf-theme";

/** The burger button's look, shared by the host's sheet trigger, the editor and the fallback. */
export const MOBILE_MENU_BUTTON_CLASS =
  "inline-grid size-11 shrink-0 cursor-pointer list-none place-items-center rounded-full text-current hover:bg-current/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current [&::-webkit-details-marker]:hidden";
